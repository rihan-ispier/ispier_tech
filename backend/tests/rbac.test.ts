import { describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { addEquipment, addUser, api, bearer, book, newCompany, nextDate, roomBody, setup, PW, uniq } from './helpers.js';

async function world() {
  const { companyId, admin } = await newCompany();
  const { office, room } = await setup(admin);
  const eq = await addEquipment(admin, office.id, '3d_printer');
  const users = {
    member: await addUser(companyId, 'member'),
    lead: await addUser(companyId, 'team_lead'),
    mgr: await addUser(companyId, 'site_manager'),
    otherMgr: await addUser(companyId, 'site_manager'),
    auditor: await addUser(companyId, 'auditor'),
  };
  await api.put(`/api/v1/offices/${office.id}/managers`).set(bearer(admin.token)).send({ userIds: [users.mgr.id] });
  return { companyId, admin, office, room, eq, ...users, date: nextDate('Europe/London', 2, 4) };
}

describe('1/3. Role-based access control (server-side)', () => {
  it('permission matrix for management endpoints', async () => {
    const w = await world();
    const attempt = async (u: { token: string }, method: 'post' | 'get', path: string, body?: object) => (await api[method](path).set(bearer(u.token)).send(body)).status;
    const officeBody = () => ({ name: uniq('O'), city: 'C', timezone: 'Europe/London' });
    const roomPayload = () => ({ officeId: w.office.id, name: uniq('R'), capacity: 4 });

    // offices: admin only
    expect(await attempt(w.admin, 'post', '/api/v1/offices', officeBody())).toBe(201);
    for (const u of [w.member, w.lead, w.mgr, w.auditor]) expect(await attempt(u, 'post', '/api/v1/offices', officeBody())).toBe(403);

    // rooms: admin + site manager assigned to that office
    expect(await attempt(w.admin, 'post', '/api/v1/rooms', roomPayload())).toBe(201);
    expect(await attempt(w.mgr, 'post', '/api/v1/rooms', roomPayload())).toBe(201);
    expect(await attempt(w.otherMgr, 'post', '/api/v1/rooms', roomPayload())).toBe(403); // site manager of a different/no office
    for (const u of [w.member, w.lead, w.auditor]) expect(await attempt(u, 'post', '/api/v1/rooms', roomPayload())).toBe(403);

    // user admin + audit logs
    for (const u of [w.member, w.lead, w.mgr]) {
      expect(await attempt(u, 'get', '/api/v1/users')).toBe(403);
      expect(await attempt(u, 'get', '/api/v1/audit-logs')).toBe(403);
    }
    for (const u of [w.admin, w.auditor]) {
      expect(await attempt(u, 'get', '/api/v1/users')).toBe(200);
      expect(await attempt(u, 'get', '/api/v1/audit-logs')).toBe(200);
    }
    // listing every booking is for admin/auditor/site manager only
    expect((await api.get('/api/v1/bookings').query({ scope: 'all' }).set(bearer(w.member.token))).status).toBe(403);
    expect((await api.get('/api/v1/bookings').query({ scope: 'all' }).set(bearer(w.lead.token))).status).toBe(403);
    for (const u of [w.admin, w.auditor, w.mgr]) expect((await api.get('/api/v1/bookings').query({ scope: 'all' }).set(bearer(u.token))).status).toBe(200);
  });

  it('site managers only see/manage requests for the offices they are assigned to', async () => {
    const w = await world();
    const req = (await book(w.member.token, { officeId: w.office.id, equipmentId: w.eq.id, title: 'print', date: w.date, startTime: '10:00', endTime: '11:00' })).body.bookings[0];
    const mine = await api.get('/api/v1/approvals').set(bearer(w.mgr.token));
    expect(mine.body.items.map((b: any) => b.id)).toContain(req.id);
    const theirs = await api.get('/api/v1/approvals').set(bearer(w.otherMgr.token));
    expect(theirs.status).toBe(200);
    expect(theirs.body.items).toEqual([]);
    expect((await api.get('/api/v1/approvals').set(bearer(w.member.token))).status).toBe(403);
  });

  it('Auditor is strictly read-only: every write is 403, every read works', async () => {
    const w = await world();
    const a = bearer(w.auditor.token);
    const writes: [string, string, object?][] = [
      ['post', '/api/v1/bookings', roomBody(w.office.id, w.room.id, w.date, '10:00', '11:00')],
      ['post', '/api/v1/offices', { name: 'x', city: 'y', timezone: 'Europe/London' }],
      ['patch', `/api/v1/offices/${w.office.id}`, { name: 'z' }],
      ['delete', `/api/v1/offices/${w.office.id}`],
      ['post', '/api/v1/rooms', { officeId: w.office.id, name: 'r', capacity: 2 }],
      ['patch', `/api/v1/rooms/${w.room.id}`, { name: 'r2' }],
      ['delete', `/api/v1/rooms/${w.room.id}`],
      ['post', '/api/v1/equipment', { officeId: w.office.id, name: 'e', type: 'general' }],
      ['post', '/api/v1/users', { email: 'a@b.co', name: 'n', password: PW, role: 'member' }],
      ['patch', `/api/v1/users/${w.member.id}`, { role: 'admin' }],
      ['put', `/api/v1/offices/${w.office.id}/managers`, { userIds: [] }],
      ['post', `/api/v1/approvals/${w.room.id}/decision`, { decision: 'approved' }],
    ];
    for (const [m, p, body] of writes) {
      const res = await (api as any)[m](p).set(a).send(body);
      expect(res.status, `${m.toUpperCase()} ${p}`).toBe(403);
    }
    for (const p of ['/api/v1/offices', '/api/v1/rooms', '/api/v1/equipment', '/api/v1/users', '/api/v1/audit-logs', '/api/v1/approvals', '/api/v1/me']) {
      expect((await api.get(p).set(a)).status, p).toBe(200);
    }
    expect((await api.get('/api/v1/bookings').query({ scope: 'all' }).set(a)).status).toBe(200);
  });

  it('team leads and members can book but cannot administer anything', async () => {
    const w = await world();
    for (const u of [w.member, w.lead]) {
      expect((await book(u.token, roomBody(w.office.id, w.room.id, w.date, u === w.member ? '09:00' : '13:00', u === w.member ? '10:00' : '14:00'))).status).toBe(201);
      expect((await api.patch(`/api/v1/rooms/${w.room.id}`).set(bearer(u.token)).send({ name: 'hax' })).status).toBe(403);
      expect((await api.patch(`/api/v1/users/${u.id}`).set(bearer(u.token)).send({ role: 'admin' })).status).toBe(403); // no self-promotion
    }
  });
});

describe('3. Role changes take effect immediately (no re-login)', () => {
  it('promote member -> admin: the SAME access token gains admin access on the very next request', async () => {
    const w = await world();
    expect((await api.get('/api/v1/users').set(bearer(w.member.token))).status).toBe(403);
    const r = await api.patch(`/api/v1/users/${w.member.id}`).set(bearer(w.admin.token)).send({ role: 'admin' });
    expect(r.status).toBe(200);
    expect((await api.get('/api/v1/users').set(bearer(w.member.token))).status).toBe(200);
  });

  it('demote admin -> member: the SAME token loses admin access immediately', async () => {
    const w = await world();
    const second = await addUser(w.companyId, 'admin');
    expect((await api.get('/api/v1/audit-logs').set(bearer(second.token))).status).toBe(200);
    await api.patch(`/api/v1/users/${second.id}`).set(bearer(w.admin.token)).send({ role: 'member' });
    expect((await api.get('/api/v1/audit-logs').set(bearer(second.token))).status).toBe(403);
    expect((await api.post('/api/v1/offices').set(bearer(second.token)).send({ name: 'x', city: 'y', timezone: 'Europe/London' })).status).toBe(403);
  });

  it('site manager demoted mid-session can no longer approve, and loses office assignments (even if re-promoted)', async () => {
    const w = await world();
    const req = (await book(w.member.token, { officeId: w.office.id, equipmentId: w.eq.id, title: 'print', date: w.date, startTime: '10:00', endTime: '11:00' })).body.bookings[0];
    expect((await api.get('/api/v1/approvals').set(bearer(w.mgr.token))).body.items).toHaveLength(1);
    await api.patch(`/api/v1/users/${w.mgr.id}`).set(bearer(w.admin.token)).send({ role: 'member' });
    const denied = await api.post(`/api/v1/approvals/${req.id}/decision`).set(bearer(w.mgr.token)).send({ decision: 'approved' });
    expect(denied.status).toBe(403);
    expect((await api.get('/api/v1/approvals').set(bearer(w.mgr.token))).status).toBe(403);
    expect((await pool.query(`SELECT count(*)::int AS n FROM office_managers WHERE user_id = $1`, [w.mgr.id])).rows[0].n).toBe(0);
    await api.patch(`/api/v1/users/${w.mgr.id}`).set(bearer(w.admin.token)).send({ role: 'site_manager' });
    expect((await api.post(`/api/v1/approvals/${req.id}/decision`).set(bearer(w.mgr.token)).send({ decision: 'approved' })).status).toBe(403); // stale assignment did not come back
  });

  it('member promoted to auditor immediately becomes read-only', async () => {
    const w = await world();
    expect((await book(w.member.token, roomBody(w.office.id, w.room.id, w.date, '09:00', '10:00'))).status).toBe(201);
    await api.patch(`/api/v1/users/${w.member.id}`).set(bearer(w.admin.token)).send({ role: 'auditor' });
    expect((await book(w.member.token, roomBody(w.office.id, w.room.id, w.date, '11:00', '12:00'))).status).toBe(403);
  });

  it('role changes are audit-logged with before/after', async () => {
    const w = await world();
    await api.patch(`/api/v1/users/${w.member.id}`).set(bearer(w.admin.token)).send({ role: 'team_lead' });
    const logs = (await api.get('/api/v1/audit-logs').query({ action: 'user.role_changed' }).set(bearer(w.auditor.token))).body.items;
    expect(logs[0].metadata).toEqual({ from: 'member', to: 'team_lead' });
    expect(logs[0].entityId).toBe(w.member.id);
    expect(logs[0].actor.id).toBe(w.admin.id);
  });
});

describe('9. Unauthorized approval attempts', () => {
  it('rejects every non-authorised actor and leaves the request pending', async () => {
    const w = await world();
    const stranger = await newCompany();
    const req = (await book(w.member.token, { officeId: w.office.id, equipmentId: w.eq.id, title: 'print', date: w.date, startTime: '10:00', endTime: '11:00' })).body.bookings[0];
    const url = `/api/v1/approvals/${req.id}/decision`;
    const d = { decision: 'approved' };

    expect((await api.post(url).send(d)).status).toBe(401); // anonymous
    expect((await api.post(url).set(bearer(w.member.token)).send(d)).status).toBe(403); // the requester themselves (a member)
    expect((await api.post(url).set(bearer(w.lead.token)).send(d)).status).toBe(403); // team lead
    expect((await api.post(url).set(bearer(w.auditor.token)).send(d)).status).toBe(403); // auditor
    const other = await api.post(url).set(bearer(w.otherMgr.token)).send(d);
    expect(other.status).toBe(403); // site manager NOT assigned to this office
    expect(other.body.error.code).toBe('forbidden');
    expect((await api.post(url).set(bearer(stranger.admin.token)).send(d)).status).toBe(404); // other company's admin
    expect((await pool.query(`SELECT status FROM bookings WHERE id = $1`, [req.id])).rows[0].status).toBe('pending');
    expect((await pool.query(`SELECT count(*)::int AS n FROM booking_approvals WHERE booking_id = $1`, [req.id])).rows[0].n).toBe(0);

    const ok = await api.post(url).set(bearer(w.mgr.token)).send(d);
    expect(ok.status).toBe(200);
    expect(ok.body.bookings[0].status).toBe('confirmed');
  });

  it('nobody can approve their own request, not even an admin or an assigned site manager', async () => {
    const w = await world();
    const mk = (u: { token: string }, h: string) => book(u.token, { officeId: w.office.id, equipmentId: w.eq.id, title: 'mine', date: w.date, startTime: h, endTime: `${Number(h.slice(0, 2)) + 1}:00`.padStart(5, '0') });
    for (const [u, h] of [[w.admin, '09:00'], [w.mgr, '11:00']] as const) {
      const req = (await mk(u, h)).body.bookings[0];
      const res = await api.post(`/api/v1/approvals/${req.id}/decision`).set(bearer(u.token)).send({ decision: 'approved' });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('self_approval_forbidden');
    }
  });
});
