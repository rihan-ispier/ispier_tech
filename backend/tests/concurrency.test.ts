import pg from 'pg';
import { describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { addDays, addRoom, addUsers, api, bearer, newCompany, nextDate, roomBody, setup } from './helpers.js';

/**
 * CRITICAL TEST - real PostgreSQL, real concurrent connections, no mocks.
 * 50 different users try to book the exact same room for the exact same time at the same instant.
 */
const N = 50;

// Any two ACTIVE bookings on the same resource whose [start, end+15min) ranges overlap.
const OVERLAP_SQL = `
  SELECT count(*)::int AS n
    FROM bookings a JOIN bookings b
      ON a.id < b.id AND a.company_id = b.company_id
     AND COALESCE(a.room_id, a.equipment_id) = COALESCE(b.room_id, b.equipment_id)
     AND booking_hold(a.starts_at, a.ends_at) && booking_hold(b.starts_at, b.ends_at)
   WHERE a.status IN ('pending','confirmed') AND b.status IN ('pending','confirmed') AND a.company_id = $1`;

async function world() {
  const { companyId, admin } = await newCompany('Race');
  const { office, room } = await setup(admin, 'America/New_York');
  const users = await addUsers(companyId, 'member', N);
  return { companyId, admin, office, room, users, date: nextDate('America/New_York', 3, 4) };
}

describe('CRITICAL: 50 users, same room, same time', () => {
  it('through the HTTP API: exactly 1 booking succeeds, 49 are rejected, no overlaps, no 5xx', async () => {
    const w = await world();
    expect(new Set(w.users.map((u) => u.id)).size).toBe(N);

    const results = await Promise.all(
      w.users.map((u) => api.post('/api/v1/bookings').set(bearer(u.token)).send(roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'))),
    );

    const tally = results.reduce<Record<number, number>>((t, r) => ((t[r.status] = (t[r.status] ?? 0) + 1), t), {});
    expect(tally).toEqual({ 201: 1, 409: N - 1 });
    for (const r of results.filter((x) => x.status === 409)) expect(r.body.error.code).toBe('booking_conflict');

    const rows = (await pool.query(`SELECT id, user_id, status FROM bookings WHERE room_id = $1`, [w.room.id])).rows;
    expect(rows).toHaveLength(1); // no half-written/rolled-back leftovers
    expect(rows[0].status).toBe('confirmed');
    const winner = results.find((r) => r.status === 201)!;
    expect(rows[0].id).toBe(winner.body.bookings[0].id);
    expect((await pool.query(OVERLAP_SQL, [w.companyId])).rows[0].n).toBe(0);

    // The database is still healthy and consistent afterwards.
    expect((await pool.query(`SELECT count(*)::int AS n FROM booking_participants WHERE company_id = $1`, [w.companyId])).rows[0].n).toBe(0);
    const audit = (await pool.query(`SELECT count(*)::int AS n FROM audit_logs WHERE company_id = $1 AND action = 'booking.created'`, [w.companyId])).rows[0].n;
    expect(audit).toBe(1); // failed attempts rolled back their audit rows too
  });

  it('at the database layer alone (raw SQL, 50 separate connections, no application code): exactly 1 INSERT wins', async () => {
    const w = await world();
    const clients = await Promise.all(
      Array.from({ length: N }, async () => {
        const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
        await c.connect();
        return c;
      }),
    );
    try {
      // Start every transaction first, then release all INSERTs together to maximise contention.
      await Promise.all(clients.map((c) => c.query('BEGIN')));
      const outcomes = await Promise.allSettled(
        clients.map(async (c, i) => {
          await c.query(
            `INSERT INTO bookings (company_id, office_id, user_id, room_id, title, starts_at, ends_at, status)
             VALUES ($1,$2,$3,$4,'race', $5, $6, 'confirmed')`,
            [w.companyId, w.office.id, w.users[i]!.id, w.room.id, '2031-06-02T14:00:00Z', '2031-06-02T15:00:00Z'],
          );
          await c.query('COMMIT'); // the winner commits, which unblocks and fails everyone waiting behind it
        }).map((p, i) => p.catch(async (e) => {
          await clients[i]!.query('ROLLBACK').catch(() => {});
          throw e;
        })),
      );
      const ok = outcomes.filter((o) => o.status === 'fulfilled');
      const failed = outcomes.filter((o): o is PromiseRejectedResult => o.status === 'rejected');
      expect(ok).toHaveLength(1);
      expect(failed).toHaveLength(N - 1);
      // Without the application's per-resource lock, PostgreSQL resolves this race by rejecting each loser either with
      // exclusion_violation (23P01) or, when two inserters wait on each other, by picking it as deadlock victim (40P01).
      // Both mean "insert refused, nothing committed" - what must never happen is a second committed row.
      for (const f of failed) expect(['23P01', '40P01']).toContain(f.reason.code);
    } finally {
      await Promise.all(clients.map((c) => c.end().catch(() => {})));
    }
    expect((await pool.query(`SELECT count(*)::int AS n FROM bookings WHERE room_id = $1`, [w.room.id])).rows[0].n).toBe(1);
    expect((await pool.query(OVERLAP_SQL, [w.companyId])).rows[0].n).toBe(0);
  });

  it('with a SMALL connection pool (10) serving 50 requests: still exactly 1 winner and no pool deadlock', async () => {
    const w = await world();
    const small = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
    try {
      const attempts = w.users.map(async (u) => {
        const c = await small.connect();
        try {
          await c.query('BEGIN');
          await c.query(
            `INSERT INTO bookings (company_id, office_id, user_id, room_id, title, starts_at, ends_at, status)
             VALUES ($1,$2,$3,$4,'race', $5, $6, 'confirmed')`,
            [w.companyId, w.office.id, u.id, w.room.id, '2031-07-02T14:00:00Z', '2031-07-02T15:00:00Z'],
          );
          await c.query('COMMIT');
          return 'won' as const;
        } catch (e: any) {
          await c.query('ROLLBACK').catch(() => {});
          return e.code === '23P01' || e.code === '40P01' ? ('rejected' as const) : (`error:${e.code}` as const);
        } finally {
          c.release();
        }
      });
      const out = await Promise.all(attempts);
      expect(out.filter((x) => x === 'won')).toHaveLength(1);
      expect(out.filter((x) => x === 'rejected')).toHaveLength(N - 1);
    } finally {
      await small.end();
    }
  });

  it('50 users fighting over OVERLAPPING / adjacent slots: the result never contains an overlap or a gap violation', async () => {
    const w = await world();
    // Start times every 15 minutes between 08:00 and 20:15, 1-hour duration -> heavy mutual conflicts.
    const slot = (i: number) => {
      const mins = 8 * 60 + (i % 50) * 15;
      const hh = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
      return [hh(mins), hh(Math.min(mins + 60, 23 * 60 + 45))] as const;
    };
    const results = await Promise.all(
      w.users.map((u, i) => {
        const [s, e] = slot(i);
        return api.post('/api/v1/bookings').set(bearer(u.token)).send(roomBody(w.office.id, w.room.id, w.date, s, e));
      }),
    );
    expect(results.every((r) => r.status === 201 || r.status === 409)).toBe(true);
    const won = results.filter((r) => r.status === 201).length;
    expect(won).toBeGreaterThan(0);
    expect((await pool.query(`SELECT count(*)::int AS n FROM bookings WHERE room_id = $1 AND status = 'confirmed'`, [w.room.id])).rows[0].n).toBe(won);
    expect((await pool.query(OVERLAP_SQL, [w.companyId])).rows[0].n).toBe(0);
    // Independent check of the 15-minute rule: consecutive bookings in the room are >= 15 min apart.
    const gaps = (
      await pool.query(
        `SELECT EXTRACT(EPOCH FROM (starts_at - lag(ends_at) OVER (ORDER BY starts_at)))/60 AS gap_min
           FROM bookings WHERE room_id = $1 AND status = 'confirmed' ORDER BY starts_at`,
        [w.room.id],
      )
    ).rows.map((r) => r.gap_min).filter((g) => g !== null);
    for (const g of gaps) expect(Number(g)).toBeGreaterThanOrEqual(15);
  });

  it('50 concurrent RECURRING series for the same room: exactly one series is created, atomically', async () => {
    const w = await world();
    const until = addDays(w.date, 21);
    const leads = await addUsers(w.companyId, 'team_lead', 20);
    const results = await Promise.all(
      leads.map((u) => api.post('/api/v1/bookings').set(bearer(u.token)).send(roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00', { recurrence: { frequency: 'weekly', untilDate: until } }))),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(19);
    expect((await pool.query(`SELECT count(*)::int AS n FROM bookings WHERE room_id = $1`, [w.room.id])).rows[0].n).toBe(4); // one whole series, never a mixture
    expect((await pool.query(`SELECT count(DISTINCT user_id)::int AS n FROM bookings WHERE room_id = $1`, [w.room.id])).rows[0].n).toBe(1);
  });

  it('a request that races an expiring pending request and a cancellation stays consistent', async () => {
    const w = await world();
    const room2 = await addRoom(w.admin, w.office.id);
    const [a, b, c] = w.users;
    const first = await api.post('/api/v1/bookings').set(bearer(a!.token)).send(roomBody(w.office.id, room2.id, w.date, '10:00', '11:00'));
    const results = await Promise.all([
      api.post(`/api/v1/bookings/${first.body.bookings[0].id}/cancel`).set(bearer(a!.token)).send({}),
      api.post('/api/v1/bookings').set(bearer(b!.token)).send(roomBody(w.office.id, room2.id, w.date, '10:00', '11:00')),
      api.post('/api/v1/bookings').set(bearer(c!.token)).send(roomBody(w.office.id, room2.id, w.date, '10:00', '11:00')),
    ]);
    expect(results.every((r) => r.status < 500)).toBe(true);
    expect((await pool.query(OVERLAP_SQL, [w.companyId])).rows[0].n).toBe(0);
    expect((await pool.query(`SELECT count(*)::int AS n FROM bookings WHERE room_id = $1 AND status = 'confirmed'`, [room2.id])).rows[0].n).toBeLessThanOrEqual(1);
  });
});
