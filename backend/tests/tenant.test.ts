import { describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { addEquipment, addUser, api, bearer, book, newCompany, nextDate, roomBody, setup } from './helpers.js';

async function tenant() {
  const { companyId, admin } = await newCompany();
  const { office, room } = await setup(admin);
  const eq = await addEquipment(admin, office.id, '3d_printer');
  const member = await addUser(companyId, 'member');
  const date = nextDate('Europe/London', 3, 4);
  const b = (await book(member.token, roomBody(office.id, room.id, date, '10:00', '11:00'))).body.bookings[0];
  const pending = (await book(member.token, { officeId: office.id, equipmentId: eq.id, title: 'print', date, startTime: '12:00', endTime: '13:00' })).body.bookings[0];
  return { companyId, admin, office, room, eq, member, booking: b, pending, date };
}

describe('2. Cross-company data isolation', () => {
  it('company A can never read, change or delete company B’s resources (404, indistinguishable from "does not exist")', async () => {
    const A = await tenant();
    const B = await tenant();
    const a = bearer(A.admin.token);

    expect((await api.get(`/api/v1/offices/${B.office.id}`).set(a)).status).toBe(404);
    expect((await api.patch(`/api/v1/offices/${B.office.id}`).set(a).send({ name: 'pwned' })).status).toBe(404);
    expect((await api.delete(`/api/v1/offices/${B.office.id}`).set(a)).status).toBe(404);
    expect((await api.put(`/api/v1/offices/${B.office.id}/managers`).set(a).send({ userIds: [] })).status).toBe(404);
    expect((await api.patch(`/api/v1/rooms/${B.room.id}`).set(a).send({ name: 'pwned' })).status).toBe(404);
    expect((await api.delete(`/api/v1/rooms/${B.room.id}`).set(a)).status).toBe(404);
    expect((await api.patch(`/api/v1/equipment/${B.eq.id}`).set(a).send({ name: 'pwned' })).status).toBe(404);
    expect((await api.delete(`/api/v1/equipment/${B.eq.id}`).set(a)).status).toBe(404);
    expect((await api.patch(`/api/v1/users/${B.member.id}`).set(a).send({ role: 'admin' })).status).toBe(404);
    expect((await api.post(`/api/v1/users/${B.member.id}/password`).set(a).send({ password: 'Hacked12345!' })).status).toBe(404);

    // untouched
    const still = await pool.query(`SELECT name FROM rooms WHERE id = $1`, [B.room.id]);
    expect(still.rows[0].name).toBe(B.room.name);
    expect((await pool.query(`SELECT role FROM users WHERE id = $1`, [B.member.id])).rows[0].role).toBe('member');
  });

  it('bookings: IDOR on read, cancel and approve returns 404 for another tenant’s ids', async () => {
    const A = await tenant();
    const B = await tenant();
    const a = bearer(A.admin.token);
    expect((await api.get(`/api/v1/bookings/${B.booking.id}`).set(a)).status).toBe(404);
    expect((await api.post(`/api/v1/bookings/${B.booking.id}/cancel`).set(a).send({})).status).toBe(404);
    expect((await api.post(`/api/v1/approvals/${B.pending.id}/decision`).set(a).send({ decision: 'approved' })).status).toBe(404);
    expect((await pool.query(`SELECT status FROM bookings WHERE id = $1`, [B.pending.id])).rows[0].status).toBe('pending');
  });

  it('cannot book another company’s room/equipment, nor mix company A’s office with B’s room', async () => {
    const A = await tenant();
    const B = await tenant();
    const a = A.admin.token;
    const d = A.date;
    expect((await book(a, roomBody(B.office.id, B.room.id, d, '15:00', '16:00'))).status).toBe(404);
    expect((await book(a, roomBody(A.office.id, B.room.id, d, '15:00', '16:00'))).status).toBe(404);
    expect((await book(a, { officeId: A.office.id, equipmentId: B.eq.id, title: 'x', date: d, startTime: '15:00', endTime: '16:00' })).status).toBe(404);
    expect((await pool.query(`SELECT count(*)::int AS n FROM bookings WHERE room_id = $1`, [B.room.id])).rows[0].n).toBe(1); // only B's own booking
  });

  it('list endpoints only ever return the caller’s own company data', async () => {
    const A = await tenant();
    const B = await tenant();
    const a = bearer(A.admin.token);
    const ids = (r: any, key = 'items') => (r.body[key] ?? r.body).map((x: any) => x.id);
    expect(ids(await api.get('/api/v1/offices').set(a))).toEqual([A.office.id]);
    expect(ids(await api.get('/api/v1/rooms').set(a))).toEqual([A.room.id]);
    expect(ids(await api.get('/api/v1/equipment').set(a))).toEqual([A.eq.id]);
    const users = ids(await api.get('/api/v1/users').set(a));
    expect(users).toContain(A.member.id);
    expect(users).not.toContain(B.member.id);
    expect(ids(await api.get('/api/v1/users/directory').set(a))).not.toContain(B.member.id);
    const all = await api.get('/api/v1/bookings').query({ scope: 'all', pageSize: 100 }).set(a);
    expect(ids(all)).toEqual(expect.arrayContaining([A.booking.id]));
    expect(ids(all)).not.toContain(B.booking.id);
    expect(ids(await api.get('/api/v1/approvals').query({ status: 'all' }).set(a))).not.toContain(B.pending.id);
    // querying with B's ids as filters yields nothing rather than B's data
    expect((await api.get('/api/v1/rooms').query({ officeId: B.office.id }).set(a)).body.items).toEqual([]);
    expect((await api.get('/api/v1/bookings').query({ scope: 'all', officeId: B.office.id }).set(a)).body.total).toBe(0);
    expect((await api.get('/api/v1/availability').query({ officeId: B.office.id, from: A.date, days: 1 }).set(a)).status).toBe(404);
    const logs = await api.get('/api/v1/audit-logs').query({ pageSize: 100 }).set(a);
    expect(logs.body.items.every((l: any) => l.actor === null || [A.admin.id, A.member.id].includes(l.actor.id))).toBe(true);
    expect(JSON.stringify(logs.body)).not.toContain(B.booking.id);
  });

  it('managers/participants from another company are rejected', async () => {
    const A = await tenant();
    const B = await tenant();
    const bMgr = await addUser(B.companyId, 'site_manager');
    const r = await api.put(`/api/v1/offices/${A.office.id}/managers`).set(bearer(A.admin.token)).send({ userIds: [bMgr.id] });
    expect(r.status).toBe(422);
    const p = await book(A.member.token, roomBody(A.office.id, A.room.id, A.date, '16:00', '17:00', { participantIds: [B.member.id] }));
    expect(p.status).toBe(422);
  });

  it('a user created in company A with the same email as one in B is impossible (global unique email) and cannot hijack B', async () => {
    const A = await tenant();
    const B = await tenant();
    const dup = await api.post('/api/v1/users').set(bearer(A.admin.token)).send({ email: B.admin.email, name: 'x', password: 'Passw0rd!!long', role: 'member' });
    expect(dup.status).toBe(409);
  });

  describe('database-level backstop: composite foreign keys refuse cross-tenant references even for raw SQL', () => {
    it('booking in company A referencing company B’s room is rejected by the database', async () => {
      const A = await tenant();
      const B = await tenant();
      await expect(
        pool.query(
          `INSERT INTO bookings (company_id, office_id, user_id, room_id, title, starts_at, ends_at, status) VALUES ($1,$2,$3,$4,'x', now()+interval '40 days', now()+interval '40 days 1 hour','confirmed')`,
          [A.companyId, A.office.id, A.member.id, B.room.id],
        ),
      ).rejects.toMatchObject({ code: '23503' });
    });
    it('booking in company A owned by a company B user is rejected', async () => {
      const A = await tenant();
      const B = await tenant();
      await expect(
        pool.query(
          `INSERT INTO bookings (company_id, office_id, user_id, room_id, title, starts_at, ends_at, status) VALUES ($1,$2,$3,$4,'x', now()+interval '41 days', now()+interval '41 days 1 hour','confirmed')`,
          [A.companyId, A.office.id, B.member.id, A.room.id],
        ),
      ).rejects.toMatchObject({ code: '23503' });
    });
    it('a room cannot be attached to an office of a different company, nor a booking to a different office than its room', async () => {
      const A = await tenant();
      const B = await tenant();
      await expect(pool.query(`INSERT INTO rooms (company_id, office_id, name, capacity) VALUES ($1,$2,'r',3)`, [A.companyId, B.office.id])).rejects.toMatchObject({ code: '23503' });
      const office2 = (await api.post('/api/v1/offices').set(bearer(A.admin.token)).send({ name: 'Second', city: 'X', timezone: 'Asia/Kolkata' })).body;
      await expect(
        pool.query(
          `INSERT INTO bookings (company_id, office_id, user_id, room_id, title, starts_at, ends_at, status) VALUES ($1,$2,$3,$4,'x', now()+interval '42 days', now()+interval '42 days 1 hour','confirmed')`,
          [A.companyId, office2.id, A.member.id, A.room.id],
        ),
      ).rejects.toMatchObject({ code: '23503' });
    });
    it('approval records cannot point at another company’s booking', async () => {
      const A = await tenant();
      const B = await tenant();
      await expect(
        pool.query(`INSERT INTO booking_approvals (company_id, booking_id, decided_by, decision) VALUES ($1,$2,$3,'approved')`, [A.companyId, B.pending.id, A.admin.id]),
      ).rejects.toMatchObject({ code: '23503' });
    });
  });
});
