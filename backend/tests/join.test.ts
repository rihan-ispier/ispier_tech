import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { query } from '../src/db/pool.js';
import { newCompany, bearer } from './helpers.js';

const app = createApp();
const PW = 'StrongPass123!';

describe('Company join codes & self-service signup', () => {
  it('allows joining with member and team_lead immediately, and refuses admin', async () => {
    const { admin, companyId } = await newCompany('JoinCo');
    const codeRes = await request(app).get('/api/v1/company/join-code').set(bearer(admin.token));
    expect(codeRes.status).toBe(200);
    const joinCode = codeRes.body.joinCode as string;
    expect(joinCode.length).toBeGreaterThanOrEqual(10);

    // Admin role is rejected by Zod (400)
    const badRole = await request(app).post('/api/v1/auth/join').send({
      name: 'Evil',
      email: 'evil@joinco.test',
      password: PW,
      joinCode,
      role: 'admin',
    });
    expect(badRole.status).toBe(400);

    // Member joins immediately
    const mRes = await request(app).post('/api/v1/auth/join').send({
      name: 'Mem User',
      email: 'mem@joinco.test',
      password: PW,
      joinCode,
      role: 'member',
    });
    expect(mRes.status).toBe(201);
    expect(mRes.body.user.role).toBe('member');
    expect(mRes.body.user.companyId).toBe(companyId);

    // Team Lead joins immediately
    const tlRes = await request(app).post('/api/v1/auth/join').send({
      name: 'TL User',
      email: 'tl@joinco.test',
      password: PW,
      joinCode,
      role: 'team_lead',
    });
    expect(tlRes.status).toBe(201);
    expect(tlRes.body.user.role).toBe('team_lead');
  });

  it('keeps site_manager and auditor as member until admin approves or declines', async () => {
    const { admin, companyId } = await newCompany('PrivCo');
    const { body: { joinCode } } = await request(app).get('/api/v1/company/join-code').set(bearer(admin.token));

    const smRes = await request(app).post('/api/v1/auth/join').send({
      name: 'SM Req',
      email: 'smreq@privco.test',
      password: PW,
      joinCode,
      role: 'site_manager',
    });
    expect(smRes.status).toBe(201);
    expect(smRes.body.user.role).toBe('member');
    expect(smRes.body.user.requestedRole).toBe('site_manager');

    // Admin approves
    const appRes = await request(app)
      .post(`/api/v1/users/${smRes.body.user.id}/role-request`)
      .set(bearer(admin.token))
      .send({ decision: 'approve' });
    expect(appRes.status).toBe(200);
    expect(appRes.body.role).toBe('site_manager');
    expect(appRes.body.requestedRole).toBeNull();

    // Auditor request declined
    const audRes = await request(app).post('/api/v1/auth/join').send({
      name: 'Aud Req',
      email: 'audreq@privco.test',
      password: PW,
      joinCode,
      role: 'auditor',
    });
    expect(audRes.status).toBe(201);
    expect(audRes.body.user.role).toBe('member');

    const decRes = await request(app)
      .post(`/api/v1/users/${audRes.body.user.id}/role-request`)
      .set(bearer(admin.token))
      .send({ decision: 'decline' });
    expect(decRes.status).toBe(200);
    expect(decRes.body.role).toBe('member');
    expect(decRes.body.requestedRole).toBeNull();

    const audits = await query(`SELECT action FROM audit_logs WHERE company_id = $1 AND action IN ('user.role_request_approved', 'user.role_request_declined')`, [companyId]);
    expect(audits.rowCount).toBe(2);
  });

  it('rejects wrong or disabled join codes generically and enforces tenant isolation', async () => {
    const tA = await newCompany('CoA');
    const tB = await newCompany('CoB');
    const { body: { joinCode: codeA } } = await request(app).get('/api/v1/company/join-code').set(bearer(tA.admin.token));

    const wrong = await request(app).post('/api/v1/auth/join').send({
      name: 'X',
      email: 'x@test.local',
      password: PW,
      joinCode: 'WRONGCODE123',
      role: 'member',
    });
    expect(wrong.status).toBe(401);

    // Disable codeA
    await request(app).delete('/api/v1/company/join-code').set(bearer(tA.admin.token));
    const disabled = await request(app).post('/api/v1/auth/join').send({
      name: 'Y',
      email: 'y@test.local',
      password: PW,
      joinCode: codeA,
      role: 'member',
    });
    expect(disabled.status).toBe(401);

    // CoB's code only joins CoB
    const { body: { joinCode: codeB } } = await request(app).get('/api/v1/company/join-code').set(bearer(tB.admin.token));
    const joinedB = await request(app).post('/api/v1/auth/join').send({
      name: 'B User',
      email: 'b@test.local',
      password: PW,
      joinCode: codeB,
      role: 'member',
    });
    expect(joinedB.status).toBe(201);
    expect(joinedB.body.user.companyId).toBe(tB.companyId);
  });
});
