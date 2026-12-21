import { describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { expirePending } from '../src/services/bookings.service.js';
import { addDays, addEquipment, addUser, api, bearer, book, newCompany, nextDate, setup } from './helpers.js';

async function world() {
  const { companyId, admin } = await newCompany();
  const { office } = await setup(admin);
  const printer = await addEquipment(admin, office.id, '3d_printer');
  const clean = await addEquipment(admin, office.id, 'cleanroom');
  const mgr = await addUser(companyId, 'site_manager');
  const member = await addUser(companyId, 'member');
  const member2 = await addUser(companyId, 'member');
  await api.put(`/api/v1/offices/${office.id}/managers`).set(bearer(admin.token)).send({ userIds: [mgr.id] });
  const date = nextDate('Europe/London', 2, 4);
  const req = (token: string, eqId: string, s = '10:00', e = '11:00', extra = {}) =>
    book(token, { officeId: office.id, equipmentId: eqId, title: 'job', date, startTime: s, endTime: e, ...extra });
  const decide = (token: string, id: string, body: object) => api.post(`/api/v1/approvals/${id}/decision`).set(bearer(token)).send(body);
  return { companyId, admin, office, printer, clean, mgr, member, member2, date, req, decide };
}

describe('5. Equipment approval workflow', () => {
  it('3D printers and cleanrooms always require approval; the rule cannot be turned off (API or SQL)', async () => {
    const w = await world();
    for (const eq of [w.printer, w.clean]) {
      expect(eq.requiresApproval).toBe(true);
      const r = await w.req(w.member.token, eq.id);
      expect(r.status).toBe(201);
      expect(r.body.bookings[0].status).toBe('pending');
    }
    const off = await api.patch(`/api/v1/equipment/${w.printer.id}`).set(bearer(w.admin.token)).send({ requiresApproval: false });
    expect(off.status).toBe(422);
    const create = await api.post('/api/v1/equipment').set(bearer(w.admin.token)).send({ officeId: w.office.id, name: 'P2', type: 'cleanroom', requiresApproval: false });
    expect(create.status).toBe(422);
    await expect(pool.query(`UPDATE equipment SET requires_approval = false WHERE id = $1`, [w.printer.id])).rejects.toMatchObject({ code: '23514' });
    // re-typing ordinary equipment as restricted forces the flag on
    const projector = await addEquipment(w.admin, w.office.id, 'projector');
    expect(projector.requiresApproval).toBe(false);
    const retyped = await api.patch(`/api/v1/equipment/${projector.id}`).set(bearer(w.admin.token)).send({ type: '3d_printer' });
    expect(retyped.body.requiresApproval).toBe(true);
  });

  it('a pending request expires 24 hours after creation', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    const hrs = (new Date(b.expiresAt).getTime() - new Date(b.createdAt).getTime()) / 3_600_000;
    expect(hrs).toBeGreaterThan(23.99);
    expect(hrs).toBeLessThan(24.01);
  });

  it('a pending request RESERVES its slot (and its cleanup gap) against everyone else', async () => {
    const w = await world();
    await w.req(w.member.token, w.printer.id, '10:00', '11:00');
    expect((await w.req(w.member2.token, w.printer.id, '10:00', '11:00')).status).toBe(409);
    expect((await w.req(w.member2.token, w.printer.id, '11:00', '12:00')).status).toBe(409);
    expect((await w.req(w.member2.token, w.printer.id, '11:15', '12:00')).status).toBe(201);
    const av = await api.get('/api/v1/availability').query({ officeId: w.office.id, from: w.date, days: 1, type: 'equipment' }).set(bearer(w.member2.token));
    const busy = av.body.resources.find((r: any) => r.id === w.printer.id).busy;
    expect(busy.map((x: any) => x.status)).toEqual(['pending', 'pending']);
  });

  it('approve confirms the booking and records who decided, when, and why', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    const r = await w.decide(w.mgr.token, b.id, { decision: 'approved', reason: 'Safety induction done' });
    expect(r.status).toBe(200);
    expect(r.body.bookings[0].status).toBe('confirmed');
    expect(r.body.bookings[0].expiresAt).toBeNull();
    const rows = (await pool.query(`SELECT decided_by, decision, reason, decided_at FROM booking_approvals WHERE booking_id = $1`, [b.id])).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ decided_by: w.mgr.id, decision: 'approved', reason: 'Safety induction done' });
    expect(rows[0].decided_at).toBeInstanceOf(Date);
    const log = (await api.get('/api/v1/audit-logs').query({ action: 'booking.approved' }).set(bearer(w.admin.token))).body.items;
    expect(log[0].actor.id).toBe(w.mgr.id);
  });

  it('reject needs a reason, frees the slot, and is recorded', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.clean.id)).body.bookings[0];
    expect((await w.decide(w.mgr.token, b.id, { decision: 'rejected' })).status).toBe(400);
    const r = await w.decide(w.admin.token, b.id, { decision: 'rejected', reason: 'Cleanroom under maintenance' });
    expect(r.status).toBe(200);
    expect(r.body.bookings[0].status).toBe('rejected');
    expect((await w.req(w.member2.token, w.clean.id)).status).toBe(201); // slot is free again
    const rows = (await pool.query(`SELECT decision, decided_by FROM booking_approvals WHERE booking_id = $1`, [b.id])).rows;
    expect(rows).toEqual([{ decision: 'rejected', decided_by: w.admin.id }]);
  });

  it('a request can only be decided once', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    expect((await w.decide(w.mgr.token, b.id, { decision: 'approved' })).status).toBe(200);
    const again = await w.decide(w.mgr.token, b.id, { decision: 'rejected', reason: 'changed my mind' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('not_pending');
  });

  it('two managers deciding the same request concurrently: exactly one wins', async () => {
    const w = await world();
    const mgr2 = await addUser(w.companyId, 'site_manager');
    await api.put(`/api/v1/offices/${w.office.id}/managers`).set(bearer(w.admin.token)).send({ userIds: [w.mgr.id, mgr2.id] });
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    const res = await Promise.all([
      w.decide(w.mgr.token, b.id, { decision: 'approved' }),
      w.decide(mgr2.token, b.id, { decision: 'rejected', reason: 'no thanks' }),
      w.decide(w.admin.token, b.id, { decision: 'approved' }),
    ]);
    expect(res.filter((r) => r.status === 200)).toHaveLength(1);
    expect(res.filter((r) => r.status === 409)).toHaveLength(2);
    expect((await pool.query(`SELECT count(*)::int AS n FROM booking_approvals WHERE booking_id = $1`, [b.id])).rows[0].n).toBe(1);
  });

  it('applyToSeries decides every pending occurrence and records each decision', async () => {
    const w = await world();
    const lead = await addUser(w.companyId, 'team_lead');
    const r = await w.req(lead.token, w.printer.id, '10:00', '11:00', { recurrence: { frequency: 'weekly', untilDate: addDays(w.date, 14) } });
    expect(r.body.bookings).toHaveLength(3);
    const d = await w.decide(w.mgr.token, r.body.bookings[0].id, { decision: 'approved', applyToSeries: true });
    expect(d.body.bookings).toHaveLength(3);
    expect(d.body.bookings.every((b: any) => b.status === 'confirmed')).toBe(true);
    expect((await pool.query(`SELECT count(*)::int AS n FROM booking_approvals WHERE booking_id = ANY($1::uuid[])`, [r.body.bookings.map((b: any) => b.id)])).rows[0].n).toBe(3);
  });

  it('non-restricted bookings have no approval step', async () => {
    const w = await world();
    const projector = await addEquipment(w.admin, w.office.id, 'projector');
    const b = (await w.req(w.member.token, projector.id)).body.bookings[0];
    expect(b.status).toBe('confirmed');
    const d = await w.decide(w.mgr.token, b.id, { decision: 'approved' });
    expect(d.status).toBe(409);
  });
});

describe('7. Approval expiration', () => {
  const expireNow = (id: string) => pool.query(`UPDATE bookings SET expires_at = now() - interval '1 minute' WHERE id = $1`, [id]);

  it('a request not decided within 24h becomes "expired", with a system decision + audit row, and frees the slot', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    await expireNow(b.id);
    const swept = await expirePending(pool, { companyId: w.companyId });
    expect(swept).toBe(1);
    expect((await pool.query(`SELECT status FROM bookings WHERE id = $1`, [b.id])).rows[0].status).toBe('expired');
    const rec = (await pool.query(`SELECT decision, decided_by, reason FROM booking_approvals WHERE booking_id = $1`, [b.id])).rows;
    expect(rec).toEqual([{ decision: 'expired', decided_by: null, reason: 'Not decided within 24 hours' }]);
    const log = (await api.get('/api/v1/audit-logs').query({ action: 'booking.expired' }).set(bearer(w.admin.token))).body.items;
    expect(log).toHaveLength(1);
    expect(log[0].actor).toBeNull();
    expect((await w.req(w.member2.token, w.printer.id)).status).toBe(201);
    expect(await expirePending(pool, { companyId: w.companyId })).toBe(0); // idempotent
  });

  it('expiry is enforced lazily too: an expired-but-unswept request never blocks a new booking', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    await expireNow(b.id); // no sweeper has run
    const r = await w.req(w.member2.token, w.printer.id);
    expect(r.status).toBe(201);
    expect((await pool.query(`SELECT status FROM bookings WHERE id = $1`, [b.id])).rows[0].status).toBe('expired');
  });

  it('approving an expired request is refused (409 request_expired) and the expiry is persisted', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    await expireNow(b.id);
    const r = await w.decide(w.mgr.token, b.id, { decision: 'approved' });
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe('request_expired');
    expect((await pool.query(`SELECT status FROM bookings WHERE id = $1`, [b.id])).rows[0].status).toBe('expired');
    const decisions = (await pool.query(`SELECT decision FROM booking_approvals WHERE booking_id = $1`, [b.id])).rows.map((x) => x.decision);
    expect(decisions).toEqual(['expired']); // no 'approved' row sneaked in
  });

  it('listing the approval queue hides expired requests from "pending" and shows them under "expired"', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    await expireNow(b.id);
    expect((await api.get('/api/v1/approvals').set(bearer(w.mgr.token))).body.items).toEqual([]);
    const ex = await api.get('/api/v1/approvals').query({ status: 'expired' }).set(bearer(w.mgr.token));
    expect(ex.body.items.map((x: any) => x.id)).toEqual([b.id]);
    expect(ex.body.items[0].lastDecision.decision).toBe('expired');
  });

  it('confirmed bookings never expire', async () => {
    const w = await world();
    const b = (await w.req(w.member.token, w.printer.id)).body.bookings[0];
    await w.decide(w.mgr.token, b.id, { decision: 'approved' });
    expect(await expirePending(pool, { companyId: w.companyId })).toBe(0);
  });
});
