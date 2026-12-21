import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { addDays, addEquipment, addRoom, addUser, api, bearer, book, newCompany, nextDate, nextDstTransition, roomBody, setup, uniq } from './helpers.js';

async function world(tz = 'Europe/London') {
  const { companyId, admin } = await newCompany();
  const { office, room } = await setup(admin, tz);
  const m1 = await addUser(companyId, 'member', 'm1');
  const m2 = await addUser(companyId, 'member', 'm2');
  return { companyId, admin, office, room, m1, m2, date: nextDate(tz, 2, 3) };
}

describe('4. Booking conflicts', () => {
  it('creates a confirmed room booking with correct UTC instants for the office timezone', async () => {
    const w = await world('Asia/Kolkata');
    const res = await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'));
    expect(res.status).toBe(201);
    const b = res.body.bookings[0];
    expect(b.status).toBe('confirmed');
    expect(b.timezone).toBe('Asia/Kolkata');
    expect(DateTime.fromISO(b.startsAt, { zone: 'Asia/Kolkata' }).toFormat('yyyy-MM-dd HH:mm')).toBe(`${w.date} 10:00`);
    expect(DateTime.fromISO(b.startsAt).toUTC().toFormat('HH:mm')).toBe('04:30'); // IST = UTC+5:30
  });

  it('rejects an exact double booking with 409 booking_conflict', async () => {
    const w = await world();
    expect((await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'))).status).toBe(201);
    const dup = await book(w.m2.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'));
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('booking_conflict');
  });

  it('rejects partial overlaps (start inside, end inside, fully containing, contained)', async () => {
    const w = await world();
    await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '12:00'));
    for (const [s, e] of [['09:00', '10:15'], ['11:45', '13:00'], ['09:00', '13:00'], ['10:30', '11:00']]) {
      const r = await book(w.m2.token, roomBody(w.office.id, w.room.id, w.date, s!, e!));
      expect(r.status, `${s}-${e}`).toBe(409);
    }
  });

  it('allows the same time in a different room and a different office', async () => {
    const w = await world();
    const room2 = await addRoom(w.admin, w.office.id);
    const other = await setup(w.admin);
    await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'));
    expect((await book(w.m2.token, roomBody(w.office.id, room2.id, w.date, '10:00', '11:00'))).status).toBe(201);
    expect((await book(w.m2.token, roomBody(other.office.id, other.room.id, w.date, '10:00', '11:00'))).status).toBe(201);
  });

  it('a cancelled booking frees its slot', async () => {
    const w = await world();
    const first = await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'));
    expect((await book(w.m2.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'))).status).toBe(409);
    expect((await api.post(`/api/v1/bookings/${first.body.bookings[0].id}/cancel`).set(bearer(w.m1.token)).send({})).status).toBe(200);
    expect((await book(w.m2.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'))).status).toBe(201);
  });
});

describe('5. Fifteen-minute cleanup gap', () => {
  it('API: a booking starting exactly at the previous end is rejected; 15 minutes later is accepted', async () => {
    const w = await world();
    await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'));
    const back2back = await book(w.m2.token, roomBody(w.office.id, w.room.id, w.date, '11:00', '12:00'));
    expect(back2back.status).toBe(409);
    expect(back2back.body.error.details[0].message).toMatch(/cleanup gap/i);
    expect((await book(w.m2.token, roomBody(w.office.id, w.room.id, w.date, '11:15', '12:00'))).status).toBe(201);
  });

  it('API: the gap applies BEFORE a booking too (a booking may not end within 15 min of the next start)', async () => {
    const w = await world();
    await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'));
    expect((await book(w.m2.token, roomBody(w.office.id, w.room.id, w.date, '09:00', '10:00'))).status).toBe(409);
    expect((await book(w.m2.token, roomBody(w.office.id, w.room.id, w.date, '09:00', '09:45'))).status).toBe(201);
  });

  it('API: gap also protects equipment', async () => {
    const w = await world();
    const eq = await addEquipment(w.admin, w.office.id, 'projector', false);
    const b = (s: string, e: string) => book(w.m1.token, { officeId: w.office.id, equipmentId: eq.id, title: 't', date: w.date, startTime: s, endTime: e });
    expect((await b('10:00', '11:00')).status).toBe(201);
    expect((await b('11:00', '11:30')).status).toBe(409);
    expect((await b('11:15', '11:30')).status).toBe(201);
  });

  it('DATABASE: the exclusion constraint itself enforces minute-exact gaps (bypassing the API)', async () => {
    const w = await world();
    const ins = (s: string, e: string) =>
      pool.query(
        `INSERT INTO bookings (company_id, office_id, user_id, room_id, title, starts_at, ends_at, status) VALUES ($1,$2,$3,$4,'raw',$5,$6,'confirmed')`,
        [w.companyId, w.office.id, w.m1.id, w.room.id, s, e],
      );
    await ins('2031-03-04T10:00:00Z', '2031-03-04T11:00:00Z');
    await expect(ins('2031-03-04T11:00:00Z', '2031-03-04T12:00:00Z')).rejects.toMatchObject({ code: '23P01' }); // 0 min gap
    await expect(ins('2031-03-04T11:14:00Z', '2031-03-04T12:00:00Z')).rejects.toMatchObject({ code: '23P01' }); // 14 min gap
    await expect(ins('2031-03-04T11:15:00Z', '2031-03-04T12:00:00Z')).resolves.toBeTruthy(); // exactly 15 min
    await expect(ins('2031-03-04T09:00:00Z', '2031-03-04T09:46:00Z')).rejects.toMatchObject({ code: '23P01' }); // ends 14 min before
    await expect(ins('2031-03-04T09:00:00Z', '2031-03-04T09:45:00Z')).resolves.toBeTruthy(); // ends exactly 15 min before
  });

  it('DATABASE: cancelled bookings do not hold a slot or a gap', async () => {
    const w = await world();
    const ins = (status: string, s: string, e: string) =>
      pool.query(
        `INSERT INTO bookings (company_id, office_id, user_id, room_id, title, starts_at, ends_at, status) VALUES ($1,$2,$3,$4,'raw',$5,$6,$7)`,
        [w.companyId, w.office.id, w.m1.id, w.room.id, s, e, status],
      );
    await ins('cancelled', '2031-03-05T10:00:00Z', '2031-03-05T11:00:00Z');
    await expect(ins('confirmed', '2031-03-05T10:00:00Z', '2031-03-05T11:00:00Z')).resolves.toBeTruthy();
  });
});

describe('Input validation & business rules', () => {
  it('rejects bookings in the past, over 8h, and ones that name both/neither resource', async () => {
    const w = await world();
    const past = DateTime.now().setZone('Europe/London').minus({ days: 2 }).toISODate()!;
    const r1 = await book(w.m1.token, roomBody(w.office.id, w.room.id, past, '10:00', '11:00'));
    expect(r1.status).toBe(422);
    expect(r1.body.error.details[0].reason).toBe('in_the_past');
    expect((await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '08:00', '17:00'))).status).toBe(422);
    expect((await book(w.m1.token, { ...roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'), equipmentId: w.room.id })).status).toBe(400);
    const { roomId: _r, ...none } = roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00');
    expect((await book(w.m1.token, none)).status).toBe(400);
    expect((await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '11:00', '10:00'))).status).toBe(400);
    expect((await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:07', '11:00'))).status).toBe(400);
    expect((await book(w.m1.token, { ...roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'), title: '' })).status).toBe(400);
  });

  it('enforces room capacity including participants, and participants must be colleagues', async () => {
    const w = await world();
    const small = await addRoom(w.admin, w.office.id, 2);
    const ok = await book(w.m1.token, roomBody(w.office.id, small.id, w.date, '10:00', '11:00', { participantIds: [w.m2.id] }));
    expect(ok.status).toBe(201);
    expect(ok.body.bookings[0].participants.map((p: any) => p.id)).toEqual([w.m2.id]);
    const third = await addUser(w.companyId, 'member');
    const over = await book(w.m1.token, roomBody(w.office.id, small.id, w.date, '12:00', '13:00', { participantIds: [w.m2.id, third.id] }));
    expect(over.status).toBe(422);
    expect(over.body.error.code).toBe('over_capacity');
    const stranger = (await newCompany()).admin;
    const bad = await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '14:00', '15:00', { participantIds: [stranger.id] }));
    expect(bad.status).toBe(422);
    expect(bad.body.error.code).toBe('invalid_participants');
  });

  it('inactive rooms cannot be booked', async () => {
    const w = await world();
    await api.patch(`/api/v1/rooms/${w.room.id}`).set(bearer(w.admin.token)).send({ isActive: false });
    expect((await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'))).status).toBe(422);
  });

  it('non-restricted equipment is confirmed immediately', async () => {
    const w = await world();
    const eq = await addEquipment(w.admin, w.office.id, 'projector');
    const r = await book(w.m1.token, { officeId: w.office.id, equipmentId: eq.id, title: 'demo', date: w.date, startTime: '10:00', endTime: '11:00' });
    expect(r.status).toBe(201);
    expect(r.body.bookings[0].status).toBe('confirmed');
  });
});

describe('6. Recurring bookings', () => {
  it('creates weekly occurrences sharing one seriesId', async () => {
    const w = await world();
    const until = addDays(w.date, 21);
    const r = await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00', { recurrence: { frequency: 'weekly', untilDate: until } }));
    expect(r.status).toBe(201);
    expect(r.body.bookings).toHaveLength(4);
    expect(new Set(r.body.bookings.map((b: any) => b.seriesId)).size).toBe(1);
    expect(r.body.seriesId).toBeTruthy();
  });

  it('creates daily occurrences and honours weekdaysOnly', async () => {
    const w = await world();
    const mon = nextDate('Europe/London', 1, 3);
    const admin = await addUser(w.companyId, 'team_lead');
    const r = await book(admin.token, roomBody(w.office.id, w.room.id, mon, '10:00', '11:00', { recurrence: { frequency: 'daily', untilDate: addDays(mon, 13), weekdaysOnly: true } }));
    expect(r.status).toBe(201);
    expect(r.body.bookings).toHaveLength(10);
    for (const b of r.body.bookings) expect(DateTime.fromISO(b.startsAt, { zone: 'Europe/London' }).weekday).toBeLessThanOrEqual(5);
  });

  it('limits recurrence to 12 weeks: 12 weekly occurrences ok, a 13th is refused', async () => {
    const w = await world();
    const lead = await addUser(w.companyId, 'team_lead');
    const ok = await book(lead.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00', { recurrence: { frequency: 'weekly', untilDate: addDays(w.date, 77) } }));
    expect(ok.status).toBe(201);
    expect(ok.body.bookings).toHaveLength(12);
    const room2 = await addRoom(w.admin, w.office.id);
    const tooLong = await book(lead.token, roomBody(w.office.id, room2.id, w.date, '10:00', '11:00', { recurrence: { frequency: 'weekly', untilDate: addDays(w.date, 84) } }));
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.error.code).toBe('recurrence_too_long');
    expect((await pool.query(`SELECT count(*)::int AS n FROM bookings WHERE room_id = $1`, [room2.id])).rows[0].n).toBe(0);
  });

  it('is all-or-nothing: one conflicting occurrence rejects the whole series and reports which date', async () => {
    const w = await world();
    const third = addDays(w.date, 14);
    await book(w.m2.token, roomBody(w.office.id, w.room.id, third, '10:00', '11:00'));
    const r = await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00', { recurrence: { frequency: 'weekly', untilDate: addDays(w.date, 28) } }));
    expect(r.status).toBe(409);
    expect(r.body.error.details.map((d: any) => d.date)).toEqual([third]);
    expect((await pool.query(`SELECT count(*)::int AS n FROM bookings WHERE user_id = $1`, [w.m1.id])).rows[0].n).toBe(0);
  });

  it.each(['Europe/London', 'America/New_York'])('keeps office-local wall-clock time across the %s daylight-saving change', async (zone) => {
    const w = await world(zone);
    const lead = await addUser(w.companyId, 'team_lead');
    const t = nextDstTransition(zone, 10);
    const first = addDays(t.date, -14);
    const res = await book(lead.token, roomBody(w.office.id, w.room.id, first, '09:00', '10:00', { recurrence: { frequency: 'weekly', untilDate: addDays(first, 35) } }));
    expect(res.status).toBe(201);
    const locals = res.body.bookings.map((b: any) => DateTime.fromISO(b.startsAt, { zone }).toFormat('HH:mm'));
    expect(new Set(locals)).toEqual(new Set(['09:00']));
    const utcHours = res.body.bookings.map((b: any) => DateTime.fromISO(b.startsAt).toUTC().hour);
    expect(new Set(utcHours).size).toBe(2); // UTC instant moved by the DST shift
    const before = res.body.bookings.filter((b: any) => b.startsAt < DateTime.fromISO(t.date, { zone }).toUTC().toISO()!);
    const after = res.body.bookings.filter((b: any) => b.startsAt >= DateTime.fromISO(t.date, { zone }).toUTC().toISO()!);
    expect(before.length).toBeGreaterThan(0);
    expect(after.length).toBeGreaterThan(0);
    const shiftMin = DateTime.fromISO(after[0].startsAt).toUTC().hour * 60 - DateTime.fromISO(before[0].startsAt).toUTC().hour * 60;
    expect(Math.abs(shiftMin)).toBe(60);
  });

  it('rejects a series occurrence that falls in the spring-forward gap, naming the date', async () => {
    const w = await world('America/New_York');
    const lead = await addUser(w.companyId, 'team_lead');
    const t = nextDstTransition('America/New_York', 10, true); // always a spring-forward day, never skipped
    const r = await book(lead.token, roomBody(w.office.id, w.room.id, addDays(t.date, -1), '02:30', '03:30', { recurrence: { frequency: 'daily', untilDate: addDays(t.date, 1) } }));
    expect(r.status).toBe(422);
    expect(r.body.error.details.map((d: any) => d.date)).toEqual([t.date]);
  });

  it('cancels one occurrence or the whole remaining series', async () => {
    const w = await world();
    const r = await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00', { recurrence: { frequency: 'weekly', untilDate: addDays(w.date, 21) } }));
    const [b0, b1] = r.body.bookings;
    const one = await api.post(`/api/v1/bookings/${b0.id}/cancel`).set(bearer(w.m1.token)).send({ scope: 'single' });
    expect(one.body.bookings).toHaveLength(1);
    const rest = await api.post(`/api/v1/bookings/${b1.id}/cancel`).set(bearer(w.m1.token)).send({ scope: 'series' });
    expect(rest.status).toBe(200);
    expect(rest.body.bookings).toHaveLength(3);
    const states = (await pool.query(`SELECT status FROM bookings WHERE series_id = $1`, [r.body.seriesId])).rows.map((x) => x.status);
    expect(states.every((s) => s === 'cancelled')).toBe(true);
  });
});

describe('Cancellation, history and availability', () => {
  it('only the owner, a managing site manager or an admin can cancel; others see 404', async () => {
    const w = await world();
    const b = (await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'))).body.bookings[0];
    expect((await api.post(`/api/v1/bookings/${b.id}/cancel`).set(bearer(w.m2.token)).send({})).status).toBe(404);
    expect((await api.post(`/api/v1/bookings/${b.id}/cancel`).set(bearer(w.admin.token)).send({})).status).toBe(200);
    const again = await api.post(`/api/v1/bookings/${b.id}/cancel`).set(bearer(w.m1.token)).send({});
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('not_cancellable');
  });

  it('history lists own bookings (incl. cancelled), filterable and paginated; others cannot see them', async () => {
    const w = await world();
    for (const h of ['09:00', '11:00', '13:00']) await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, h, `${String(Number(h.slice(0, 2)) + 1).padStart(2, '0')}:00`));
    const first = (await api.get('/api/v1/bookings').query({ scope: 'mine', pageSize: 2, order: 'asc' }).set(bearer(w.m1.token))).body;
    expect(first.total).toBe(3);
    expect(first.items).toHaveLength(2);
    await api.post(`/api/v1/bookings/${first.items[0].id}/cancel`).set(bearer(w.m1.token)).send({});
    const cancelled = (await api.get('/api/v1/bookings').query({ status: 'cancelled' }).set(bearer(w.m1.token))).body;
    expect(cancelled.total).toBe(1);
    expect((await api.get('/api/v1/bookings').set(bearer(w.m2.token))).body.total).toBe(0);
    const detail = await api.get(`/api/v1/bookings/${first.items[1].id}`).set(bearer(w.m2.token));
    expect(detail.status).toBe(404);
  });

  it('availability shows busy blocks with the cleanup gap, and hides other people’s details', async () => {
    const w = await world();
    await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00', { title: 'Secret board meeting' }));
    const res = await api.get('/api/v1/availability').query({ officeId: w.office.id, from: w.date, days: 1, type: 'room' }).set(bearer(w.m2.token));
    expect(res.status).toBe(200);
    const busy = res.body.resources.find((r: any) => r.id === w.room.id).busy;
    expect(busy).toHaveLength(1);
    expect(busy[0].title).toBeNull();
    expect(busy[0].id).toBeNull();
    expect(busy[0].mine).toBe(false);
    expect(new Date(busy[0].holdEndsAt).getTime() - new Date(busy[0].endsAt).getTime()).toBe(15 * 60_000);
    const mine = await api.get('/api/v1/availability').query({ officeId: w.office.id, from: w.date, days: 1, type: 'room' }).set(bearer(w.m1.token));
    expect(mine.body.resources.find((r: any) => r.id === w.room.id).busy[0].title).toBe('Secret board meeting');
  });

  it('availability/check reports free vs. blocked slots', async () => {
    const w = await world();
    await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'));
    const q = (s: string, e: string) => api.get('/api/v1/availability/check').query({ officeId: w.office.id, type: 'room', resourceId: w.room.id, date: w.date, startTime: s, endTime: e }).set(bearer(w.m2.token));
    expect((await q('11:00', '12:00')).body.available).toBe(false);
    expect((await q('11:15', '12:00')).body.available).toBe(true);
  });

  it('every create and cancel is audit-logged with actor and IP', async () => {
    const w = await world();
    const b = (await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'))).body.bookings[0];
    await api.post(`/api/v1/bookings/${b.id}/cancel`).set(bearer(w.m1.token)).send({});
    const logs = (await api.get('/api/v1/audit-logs').query({ entityType: 'booking' }).set(bearer(w.admin.token))).body.items;
    const actions = logs.map((l: any) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['booking.created', 'booking.cancelled']));
    expect(logs[0].actor.id).toBe(w.m1.id);
  });

  it('audit log rows cannot be modified or deleted, even by the application database user', async () => {
    const w = await world();
    await book(w.m1.token, roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00'));
    await expect(pool.query(`UPDATE audit_logs SET action = 'tampered' WHERE company_id = $1`, [w.companyId])).rejects.toThrow(/append-only/);
    await expect(pool.query(`DELETE FROM audit_logs WHERE company_id = $1`, [w.companyId])).rejects.toThrow(/append-only/);
  });
});
void uniq;
