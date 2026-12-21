import { describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { addDays, addEquipment, addRoom, addUser, api, bearer, book, newCompany, nextDate, roomBody, setup } from './helpers.js';

async function world(tz = 'Europe/London') {
  const { companyId, admin } = await newCompany();
  const { office, room } = await setup(admin, tz);
  const member = await addUser(companyId, 'member');
  return { companyId, admin, office, room, member, monday: nextDate(tz, 1, 3) };
}

describe('8. Weekly booking limit (10h per member per office)', () => {
  it('allows exactly 10 hours and rejects anything beyond, with a clear 422', async () => {
    const w = await world();
    const b = (date: string, s: string, e: string) => book(w.member.token, roomBody(w.office.id, w.room.id, date, s, e));
    expect((await b(w.monday, '09:00', '12:00')).status).toBe(201); // 3h
    expect((await b(addDays(w.monday, 1), '09:00', '12:00')).status).toBe(201); // 6h
    expect((await b(addDays(w.monday, 2), '09:00', '12:00')).status).toBe(201); // 9h
    expect((await b(addDays(w.monday, 3), '09:00', '10:00')).status).toBe(201); // 10h exactly
    const over = await b(addDays(w.monday, 4), '09:00', '09:15');
    expect(over.status).toBe(422);
    expect(over.body.error.code).toBe('weekly_limit_exceeded');
    expect(over.body.error.details[0].message).toMatch(/10h|10 h|limit/i);
  });

  it('is per office and per week; cancelling frees quota; pending requests count; expired ones do not', async () => {
    const w = await world();
    const office2 = (await api.post('/api/v1/offices').set(bearer(w.admin.token)).send({ name: 'Second', city: 'NYC', timezone: 'America/New_York' })).body;
    const room2 = await addRoom(w.admin, office2.id);
    const first = await book(w.member.token, roomBody(w.office.id, w.room.id, w.monday, '08:00', '16:00')); // 8h
    expect(first.status).toBe(201);
    expect((await book(w.member.token, roomBody(w.office.id, w.room.id, addDays(w.monday, 1), '08:00', '11:00'))).status).toBe(422); // 11h
    expect((await book(w.member.token, roomBody(office2.id, room2.id, nextDate('America/New_York', 1, 3), '08:00', '16:00'))).status).toBe(201); // other office
    expect((await book(w.member.token, roomBody(w.office.id, w.room.id, addDays(w.monday, 7), '08:00', '16:00'))).status).toBe(201); // next week

    await api.post(`/api/v1/bookings/${first.body.bookings[0].id}/cancel`).set(bearer(w.member.token)).send({});
    expect((await book(w.member.token, roomBody(w.office.id, w.room.id, addDays(w.monday, 1), '08:00', '16:00'))).status).toBe(201);

    // pending equipment request counts toward the quota
    const printer = await addEquipment(w.admin, w.office.id, '3d_printer');
    const pending = await book(w.member.token, { officeId: w.office.id, equipmentId: printer.id, title: 'p', date: addDays(w.monday, 2), startTime: '08:00', endTime: '10:00' });
    expect(pending.status).toBe(201);
    expect((await book(w.member.token, roomBody(w.office.id, w.room.id, addDays(w.monday, 2), '11:00', '12:00'))).status).toBe(422); // 8+2=10 -> +1h over
    // ...until that pending request expires
    await pool.query(`UPDATE bookings SET expires_at = now() - interval '1 minute' WHERE id = $1`, [pending.body.bookings[0].id]);
    expect((await book(w.member.token, roomBody(w.office.id, w.room.id, addDays(w.monday, 2), '11:00', '12:00'))).status).toBe(201);
  });

  it('applies to Members only (team leads, site managers and admins are exempt)', async () => {
    const w = await world();
    const lead = await addUser(w.companyId, 'team_lead');
    for (let d = 0; d < 3; d++) {
      expect((await book(lead.token, roomBody(w.office.id, w.room.id, addDays(w.monday, d), '08:00', '16:00'))).status).toBe(201); // 24h in a week
    }
  });

  it('recurring series are checked week by week and rejected atomically', async () => {
    const w = await world();
    // 3h x 5 weekdays = 15h in the first week -> series refused, nothing saved
    const bad = await book(w.member.token, roomBody(w.office.id, w.room.id, w.monday, '09:00', '12:00', { recurrence: { frequency: 'daily', untilDate: addDays(w.monday, 4) } }));
    expect(bad.status).toBe(422);
    expect(bad.body.error.code).toBe('weekly_limit_exceeded');
    expect(bad.body.error.details.map((d: any) => d.date)).toEqual([addDays(w.monday, 3), addDays(w.monday, 4)]); // 4th and 5th day exceed
    expect((await pool.query(`SELECT count(*)::int AS n FROM bookings WHERE user_id = $1`, [w.member.id])).rows[0].n).toBe(0);
    // 2h x 5 = 10h per week is fine, for 12 weeks
    const ok = await book(w.member.token, roomBody(w.office.id, w.room.id, w.monday, '09:00', '11:00', { recurrence: { frequency: 'daily', untilDate: addDays(w.monday, 4), weekdaysOnly: true } }));
    expect(ok.status).toBe(201);
    expect(ok.body.bookings).toHaveLength(5);
  });

  it('usage endpoint reports used seconds for the week', async () => {
    const w = await world();
    await book(w.member.token, roomBody(w.office.id, w.room.id, w.monday, '09:00', '11:30'));
    const u = await api.get('/api/v1/bookings/usage').query({ officeId: w.office.id, date: addDays(w.monday, 2) }).set(bearer(w.member.token));
    expect(u.body.usedSeconds).toBe(9000);
    expect(u.body.limitSeconds).toBe(36000);
  });

  it('CONCURRENCY: 8 simultaneous 2h bookings by one member in 8 different rooms -> exactly 5 succeed (10h), 3 rejected', async () => {
    const w = await world();
    const rooms = [w.room, ...(await Promise.all(Array.from({ length: 7 }, () => addRoom(w.admin, w.office.id))))];
    const results = await Promise.all(rooms.map((r) => book(w.member.token, roomBody(w.office.id, r.id, w.monday, '09:00', '11:00'))));
    const ok = results.filter((r) => r.status === 201).length;
    const rejected = results.filter((r) => r.status === 422 && r.body.error.code === 'weekly_limit_exceeded').length;
    expect(ok).toBe(5);
    expect(rejected).toBe(3);
    const secs = (await pool.query(`SELECT COALESCE(SUM(EXTRACT(EPOCH FROM ends_at - starts_at)),0)::int AS s FROM bookings WHERE user_id = $1 AND status = 'confirmed'`, [w.member.id])).rows[0].s;
    expect(secs).toBe(36000);
  });

  it('CONCURRENCY: parallel recurring series from one member cannot jointly exceed the limit', async () => {
    const w = await world();
    const rooms = [w.room, ...(await Promise.all(Array.from({ length: 3 }, () => addRoom(w.admin, w.office.id))))];
    // each series = 4h on each of 2 days (8h/week alone fits; two together do not)
    const results = await Promise.all(rooms.map((r) => book(w.member.token, roomBody(w.office.id, r.id, w.monday, '08:00', '12:00', { recurrence: { frequency: 'daily', untilDate: addDays(w.monday, 1) } }))));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 422)).toHaveLength(3);
  });
});
