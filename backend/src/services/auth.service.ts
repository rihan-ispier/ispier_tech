import bcrypt from 'bcrypt';
import { randomBytes, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { env } from '../config/env.js';
import { signAccessToken } from '../middlewares/auth.js';
import { isPgError, query, withTx, pool } from '../db/pool.js';
import { sha256, randomToken } from '../utils/crypto.js';
import { conflict, unauthorized } from '../utils/errors.js';
import { audit, type AuditCtx } from './audit.service.js';
import type { Role } from './permissions.js';

export const hashPassword = (pw: string) => bcrypt.hash(pw, env.BCRYPT_COST);
// Compared against when the email is unknown so that response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.BCRYPT_COST);

export interface SessionUser {
  id: string;
  companyId: string;
  email: string;
  name: string;
  role: Role;
  requestedRole?: Role | null;
}
const toSessionUser = (r: any): SessionUser => ({
  id: r.id,
  companyId: r.company_id,
  email: r.email,
  name: r.name,
  role: r.role,
  requestedRole: r.requested_role ?? null,
});

export function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(12);
  let out = '';
  for (let i = 0; i < 12; i++) out += chars[bytes[i]! % chars.length];
  return out;
}

export interface Session {
  user: SessionUser;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

async function issueRefreshToken(c: PoolClient, u: { id: string; companyId: string }, familyId: string, ctx: AuditCtx) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  const { rows } = await query(
    `INSERT INTO refresh_tokens (company_id, user_id, family_id, token_hash, expires_at, ip, user_agent)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [u.companyId, u.id, familyId, sha256(token), expiresAt, ctx.ip ?? null, ctx.userAgent ?? null],
    c,
  );
  return { token, expiresAt, id: rows[0].id as string };
}

async function startSession(c: PoolClient, user: SessionUser, ctx: AuditCtx): Promise<Session> {
  const rt = await issueRefreshToken(c, user, randomUUID(), ctx);
  return { user, accessToken: signAccessToken(user.id, user.companyId), refreshToken: rt.token, refreshExpiresAt: rt.expiresAt };
}

export async function registerCompany(
  input: { companyName: string; name: string; email: string; password: string },
  ctx: AuditCtx,
): Promise<Session> {
  const passwordHash = await hashPassword(input.password);
  try {
    return await withTx(async (c) => {
      const joinCode = generateJoinCode();
      const co = (await query(`INSERT INTO companies (name, join_code) VALUES ($1, $2) RETURNING id`, [input.companyName.trim(), joinCode], c)).rows[0];
      const u = (
        await query(
          `INSERT INTO users (company_id, email, name, password_hash, role) VALUES ($1,$2,$3,$4,'admin')
           RETURNING id, company_id, email, name, role`,
          [co.id, input.email.trim().toLowerCase(), input.name.trim(), passwordHash],
          c,
        )
      ).rows[0];
      const user = toSessionUser(u);
      await audit(c, { companyId: co.id, actorId: user.id, action: 'company.registered', entityType: 'company', entityId: co.id, metadata: { adminEmail: user.email } }, ctx);
      return startSession(c, user, ctx);
    });
  } catch (e) {
    if (isPgError(e, '23505', 'users_email_uq')) throw conflict('email_taken', 'An account with this email already exists');
    throw e;
  }
}

export async function joinCompany(
  input: { name: string; email: string; password: string; joinCode: string; role: 'member' | 'team_lead' | 'site_manager' | 'auditor' },
  ctx: AuditCtx,
): Promise<Session> {
  const code = input.joinCode.trim().toUpperCase();
  const co = (await query(`SELECT id FROM companies WHERE join_code = $1`, [code])).rows[0];
  if (!co) {
    throw unauthorized('Invalid company join code', 'invalid_join_code');
  }
  const grantedRole: Role = input.role === 'member' || input.role === 'team_lead' ? input.role : 'member';
  const requestedRole: Role | null = input.role === 'site_manager' || input.role === 'auditor' ? input.role : null;
  const passwordHash = await hashPassword(input.password);
  try {
    return await withTx(async (c) => {
      const u = (
        await query(
          `INSERT INTO users (company_id, email, name, password_hash, role, requested_role)
           VALUES ($1,$2,$3,$4,$5,$6)
           RETURNING id, company_id, email, name, role, requested_role`,
          [co.id, input.email.trim().toLowerCase(), input.name.trim(), passwordHash, grantedRole, requestedRole],
          c,
        )
      ).rows[0];
      const user = toSessionUser(u);
      await audit(
        c,
        {
          companyId: co.id,
          actorId: user.id,
          action: 'user.joined',
          entityType: 'user',
          entityId: user.id,
          metadata: { grantedRole, requestedRole },
        },
        ctx,
      );
      return startSession(c, user, ctx);
    });
  } catch (e) {
    if (isPgError(e, '23505', 'users_email_uq')) throw conflict('email_taken', 'An account with this email already exists');
    throw e;
  }
}

export async function login(email: string, password: string, ctx: AuditCtx): Promise<Session> {
  const norm = email.trim().toLowerCase();
  const { rows } = await query(
    `SELECT id, company_id, email, name, role, is_active, password_hash FROM users WHERE lower(email) = $1`,
    [norm],
  );
  const u = rows[0];
  const ok = await bcrypt.compare(password, u?.password_hash ?? DUMMY_HASH);
  if (!u || !ok || !u.is_active) {
    await audit(pool, { companyId: u?.company_id ?? null, actorId: u?.id ?? null, action: 'auth.login_failed', metadata: { email: norm, reason: !u ? 'unknown_email' : !u.is_active ? 'inactive' : 'bad_password' } }, ctx);
    // Same message for every failure mode: no account enumeration.
    throw unauthorized('Invalid email or password', 'invalid_credentials');
  }
  const user = toSessionUser(u);
  return withTx(async (c) => {
    await audit(c, { companyId: user.companyId, actorId: user.id, action: 'auth.login', entityType: 'user', entityId: user.id }, ctx);
    return startSession(c, user, ctx);
  });
}

const REUSE_GRACE_MS = 10_000; // two tabs refreshing at once must not look like token theft

export async function refresh(rawToken: string | undefined, ctx: AuditCtx): Promise<Session> {
  if (!rawToken) throw unauthorized('Missing refresh token', 'no_refresh_token');
  const hash = sha256(rawToken);
  // Revoking the family on reuse must persist, so we decide inside a tx and signal the outcome instead of throwing.
  const result = await withTx(async (c) => {
    const t = (
      await query(
        `SELECT rt.*, u.email, u.name, u.role, u.is_active
           FROM refresh_tokens rt JOIN users u ON u.id = rt.user_id AND u.company_id = rt.company_id
          WHERE rt.token_hash = $1 FOR UPDATE OF rt`,
        [hash],
        c,
      )
    ).rows[0];
    if (!t) return { error: 'invalid' as const };
    if (t.revoked_at) {
      const recent = Date.now() - new Date(t.revoked_at).getTime() < REUSE_GRACE_MS;
      if (!recent) {
        await query(`UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE family_id = $1`, [t.family_id], c);
        await audit(c, { companyId: t.company_id, actorId: t.user_id, action: 'auth.refresh_reuse_detected', entityType: 'user', entityId: t.user_id, metadata: { familyId: t.family_id } }, ctx);
      }
      return { error: 'revoked' as const };
    }
    if (new Date(t.expires_at).getTime() <= Date.now() || !t.is_active) return { error: 'invalid' as const };
    const user = toSessionUser({ id: t.user_id, company_id: t.company_id, email: t.email, name: t.name, role: t.role });
    const next = await issueRefreshToken(c, user, t.family_id, ctx);
    await query(`UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1`, [t.id, next.id], c);
    return { session: { user, accessToken: signAccessToken(user.id, user.companyId), refreshToken: next.token, refreshExpiresAt: next.expiresAt } as Session };
  });
  if ('error' in result) throw unauthorized('Session expired, please sign in again', 'invalid_refresh_token');
  return result.session;
}

export async function logout(rawToken: string | undefined, ctx: AuditCtx) {
  if (!rawToken) return;
  const r = await query(
    `UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE family_id =
       (SELECT family_id FROM refresh_tokens WHERE token_hash = $1) RETURNING company_id, user_id`,
    [sha256(rawToken)],
  );
  const row = r.rows[0];
  if (row) await audit(pool, { companyId: row.company_id, actorId: row.user_id, action: 'auth.logout', entityType: 'user', entityId: row.user_id }, ctx);
}

export const revokeAllSessions = (c: PoolClient | typeof pool, companyId: string, userId: string) =>
  query(`UPDATE refresh_tokens SET revoked_at = now() WHERE company_id = $1 AND user_id = $2 AND revoked_at IS NULL`, [companyId, userId], c);

export async function changeOwnPassword(userId: string, companyId: string, current: string, next: string, ctx: AuditCtx): Promise<Session> {
  const u = (await query(`SELECT id, company_id, email, name, role, password_hash FROM users WHERE id = $1 AND company_id = $2`, [userId, companyId])).rows[0];
  if (!u || !(await bcrypt.compare(current, u.password_hash))) throw unauthorized('Current password is incorrect', 'invalid_credentials');
  const hash = await hashPassword(next);
  return withTx(async (c) => {
    await query(`UPDATE users SET password_hash = $3, updated_at = now() WHERE id = $1 AND company_id = $2`, [userId, companyId, hash], c);
    await revokeAllSessions(c, companyId, userId); // sign out every other device
    await audit(c, { companyId, actorId: userId, action: 'user.password_changed', entityType: 'user', entityId: userId }, ctx);
    return startSession(c, toSessionUser(u), ctx);
  });
}
