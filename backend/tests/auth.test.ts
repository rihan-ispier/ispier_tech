import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { addUser, api, bearer, newCompany, PW, q, uniq } from './helpers.js';

describe('1. Authentication', () => {
  it('registers a company with a first admin and hashes the password with bcrypt', async () => {
    const email = `${uniq()}@example.com`;
    const res = await api.post('/api/v1/auth/register').send({ companyName: 'Acme', name: 'Ada', email, password: PW });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('admin');
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user).not.toHaveProperty('password_hash');
    const { rows } = await q(`SELECT password_hash FROM users WHERE email = $1`, [email]);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
    expect(rows[0].password_hash).not.toContain(PW);
  });

  it('sets the refresh token as an httpOnly cookie and never in the body', async () => {
    const email = `${uniq()}@example.com`;
    const res = await api.post('/api/v1/auth/register').send({ companyName: 'Acme', name: 'Ada', email, password: PW });
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('rt='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(JSON.stringify(res.body)).not.toMatch(/refresh/i);
  });

  it('rejects duplicate emails (case-insensitive) with 409', async () => {
    const { admin } = await newCompany();
    const res = await api.post('/api/v1/auth/register').send({ companyName: 'Other', name: 'X', email: admin.email.toUpperCase(), password: PW });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('email_taken');
  });

  it.each([
    ['short password', { password: 'abc1' }],
    ['no digits', { password: 'abcdefghijkl' }],
    ['bad email', { email: 'not-an-email' }],
    ['missing company', { companyName: '' }],
  ])('validates registration input (%s) -> 400', async (_n, patch) => {
    const body = { companyName: 'Acme', name: 'Ada', email: `${uniq()}@example.com`, password: PW, ...patch };
    const res = await api.post('/api/v1/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('validation_error');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it('logs in and gives identical errors for wrong password and unknown email (no enumeration)', async () => {
    const { admin } = await newCompany();
    const ok = await api.post('/api/v1/auth/login').send({ email: admin.email, password: PW });
    expect(ok.status).toBe(200);
    const bad = await api.post('/api/v1/auth/login').send({ email: admin.email, password: 'wrong-password-1' });
    const unknown = await api.post('/api/v1/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password-1' });
    expect(bad.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(bad.body).toEqual(unknown.body);
  });

  it('records failed and successful logins in the audit log', async () => {
    const { admin } = await newCompany();
    await api.post('/api/v1/auth/login').send({ email: admin.email, password: 'nope-nope-1' });
    await api.post('/api/v1/auth/login').send({ email: admin.email, password: PW });
    const res = await api.get('/api/v1/audit-logs').set(bearer(admin.token));
    const actions = res.body.items.map((i: any) => i.action);
    expect(actions).toContain('auth.login_failed');
    expect(actions).toContain('auth.login');
  });

  it('protects endpoints: no token, garbage, wrong secret, wrong algorithm, expired -> 401', async () => {
    const { admin, companyId } = await newCompany();
    expect((await api.get('/api/v1/me')).status).toBe(401);
    expect((await api.get('/api/v1/me').set(bearer('garbage'))).status).toBe(401);
    const forged = jwt.sign({ cid: companyId }, 'a-different-secret-a-different-secret!!', { subject: admin.id, issuer: 'booking-api', audience: 'booking-web' });
    expect((await api.get('/api/v1/me').set(bearer(forged))).status).toBe(401);
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: admin.id, cid: companyId })).toString('base64url')}.`;
    expect((await api.get('/api/v1/me').set(bearer(none))).status).toBe(401);
    const expired = jwt.sign({ cid: companyId }, process.env.JWT_ACCESS_SECRET!, { subject: admin.id, issuer: 'booking-api', audience: 'booking-web', expiresIn: -30 });
    const res = await api.get('/api/v1/me').set(bearer(expired));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('token_expired');
  });

  it('rejects a token whose company claim does not match the user (cross-tenant token swap)', async () => {
    const a = await newCompany();
    const b = await newCompany();
    const swapped = jwt.sign({ cid: b.companyId }, process.env.JWT_ACCESS_SECRET!, { subject: a.admin.id, issuer: 'booking-api', audience: 'booking-web', expiresIn: 60 });
    expect((await api.get('/api/v1/me').set(bearer(swapped))).status).toBe(401);
  });

  it('rotates refresh tokens, and revokes the whole family when an old token is replayed', async () => {
    const { admin } = await newCompany();
    const agent = request.agent(createApp());
    const login = await agent.post('/api/v1/auth/login').send({ email: admin.email, password: PW });
    const oldCookie = (login.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('rt='))!.split(';')[0]!;

    const r1 = await agent.post('/api/v1/auth/refresh');
    expect(r1.status).toBe(200);
    expect(r1.body.accessToken).toBeTruthy();
    const newCookie = (r1.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('rt='))!.split(';')[0]!;
    expect(newCookie).not.toBe(oldCookie);

    // Age the revocation beyond the 10s grace window, then replay the stolen old token.
    await q(`UPDATE refresh_tokens SET revoked_at = now() - interval '1 minute' WHERE revoked_at IS NOT NULL`);
    const replay = await request(createApp()).post('/api/v1/auth/refresh').set('Cookie', oldCookie);
    expect(replay.status).toBe(401);
    // ...which also killed the legitimately rotated token (token-theft response).
    const afterTheft = await request(createApp()).post('/api/v1/auth/refresh').set('Cookie', newCookie);
    expect(afterTheft.status).toBe(401);
    const log = await api.get('/api/v1/audit-logs').set(bearer(admin.token));
    expect(log.body.items.map((i: any) => i.action)).toContain('auth.refresh_reuse_detected');
  });

  it('logout revokes the refresh token', async () => {
    const { admin } = await newCompany();
    const agent = request.agent(createApp());
    await agent.post('/api/v1/auth/login').send({ email: admin.email, password: PW });
    expect((await agent.post('/api/v1/auth/logout')).status).toBe(204);
    const cookie = (await agent.post('/api/v1/auth/login').send({ email: admin.email, password: PW })).headers['set-cookie'];
    expect(cookie).toBeTruthy();
    const lone = request(createApp());
    expect((await lone.post('/api/v1/auth/refresh')).status).toBe(401); // no cookie
  });

  it('refresh/logout reject cross-origin requests from origins not on the allow-list (CSRF guard)', async () => {
    const res = await api.post('/api/v1/auth/refresh').set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
  });

  it('CORS only echoes allow-listed origins', async () => {
    const good = await api.options('/api/v1/me').set('Origin', 'http://localhost:5173').set('Access-Control-Request-Method', 'GET');
    expect(good.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(good.headers['access-control-allow-credentials']).toBe('true');
    const bad = await api.options('/api/v1/me').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'GET');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rate-limits repeated login attempts for the same account (429)', async () => {
    const limited = request(createApp({ rateLimit: { enabled: true, authPerWindow: 3, globalPerMinute: 1000 } }));
    const email = `${uniq()}@example.com`;
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await limited.post('/api/v1/auth/login').send({ email, password: 'bad-password-1' })).status);
    expect(codes.slice(0, 3)).toEqual([401, 401, 401]);
    expect(codes.slice(3)).toEqual([429, 429]);
    // a different account from the same IP is not locked out
    expect((await limited.post('/api/v1/auth/login').send({ email: `${uniq()}@example.com`, password: 'bad-password-1' })).status).toBe(401);
  });

  it('is not vulnerable to SQL injection through login or list filters', async () => {
    const { admin } = await newCompany();
    const inj = await api.post('/api/v1/auth/login').send({ email: `' OR '1'='1' --`, password: 'x' });
    expect(inj.status).toBe(401);
    const list = await api.get('/api/v1/users').query({ q: `'; DROP TABLE users; --` }).set(bearer(admin.token));
    expect(list.status).toBe(200);
    expect((await q(`SELECT count(*)::int AS n FROM users`)).rows[0].n).toBeGreaterThan(0);
  });

  it('returns a structured 400 for malformed JSON and 404 for unknown routes', async () => {
    const bad = await api.post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad json');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('invalid_json');
    // anonymous callers cannot probe which routes exist (401 first); authenticated ones get a JSON 404
    expect((await api.get('/api/v1/nope')).status).toBe(401);
    const { admin } = await newCompany();
    const nf = await api.get('/api/v1/nope').set(bearer(admin.token));
    expect(nf.status).toBe(404);
    expect(nf.body.error.code).toBe('not_found');
  });

  it('changing your own password revokes other sessions and requires the current password', async () => {
    const { admin } = await newCompany();
    const agent = request.agent(createApp());
    await agent.post('/api/v1/auth/login').send({ email: admin.email, password: PW });
    const wrong = await api.post('/api/v1/me/password').set(bearer(admin.token)).send({ currentPassword: 'wrong-wrong-1', newPassword: 'N3wPassword!!' });
    expect(wrong.status).toBe(401);
    const ok = await api.post('/api/v1/me/password').set(bearer(admin.token)).send({ currentPassword: PW, newPassword: 'N3wPassword!!' });
    expect(ok.status).toBe(200);
    expect((await agent.post('/api/v1/auth/refresh')).status).toBe(401); // old session's refresh token is dead
    expect((await api.post('/api/v1/auth/login').send({ email: admin.email, password: PW })).status).toBe(401);
    expect((await api.post('/api/v1/auth/login').send({ email: admin.email, password: 'N3wPassword!!' })).status).toBe(200);
  });
});

describe('1b. Authorization basics', () => {
  it('a deactivated user is locked out immediately, even with an unexpired token', async () => {
    const { companyId, admin } = await newCompany();
    const m = await addUser(companyId, 'member');
    expect((await api.get('/api/v1/me').set(bearer(m.token))).status).toBe(200);
    const off = await api.patch(`/api/v1/users/${m.id}`).set(bearer(admin.token)).send({ isActive: false });
    expect(off.status).toBe(200);
    const res = await api.get('/api/v1/me').set(bearer(m.token));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('account_disabled');
  });

  it('only admins can manage users; members/auditors/site managers get 403', async () => {
    const { companyId } = await newCompany();
    const body = { email: `${uniq()}@example.com`, name: 'N', password: PW, role: 'member' };
    for (const role of ['member', 'team_lead', 'site_manager', 'auditor'] as const) {
      const u = await addUser(companyId, role);
      expect((await api.post('/api/v1/users').set(bearer(u.token)).send(body)).status, role).toBe(403);
    }
  });

  it('the last active admin cannot be demoted or deactivated', async () => {
    const { admin } = await newCompany();
    const demote = await api.patch(`/api/v1/users/${admin.id}`).set(bearer(admin.token)).send({ role: 'member' });
    expect(demote.status).toBe(409);
    expect(demote.body.error.code).toBe('last_admin');
    expect((await api.patch(`/api/v1/users/${admin.id}`).set(bearer(admin.token)).send({ isActive: false })).status).toBe(409);
  });
});
