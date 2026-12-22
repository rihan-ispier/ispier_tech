import { isPgError, query, withTx, pool } from '../db/pool.js';
import { conflict, notFound, unprocessable } from '../utils/errors.js';
import { audit, type AuditCtx, type Page } from './audit.service.js';
import { generateJoinCode, hashPassword, revokeAllSessions } from './auth.service.js';
import { managedOfficeIds, type AuthUser, type Role } from './permissions.js';

const publicUser = (r: any) => ({
  id: r.id,
  email: r.email,
  name: r.name,
  role: r.role as Role,
  requestedRole: (r.requested_role ?? null) as Role | null,
  isActive: r.is_active,
  createdAt: r.created_at,
});

export async function getMe(u: AuthUser) {
  const offices = await managedOfficeIds(pool, u);
  return { id: u.id, email: u.email, name: u.name, role: u.role, companyId: u.companyId, managedOfficeIds: offices };
}

export async function updateMe(u: AuthUser, name: string, ctx: AuditCtx) {
  await withTx(async (c) => {
    await query(`UPDATE users SET name = $3, updated_at = now() WHERE id = $1 AND company_id = $2`, [u.id, u.companyId, name.trim()], c);
    await audit(c, { companyId: u.companyId, actorId: u.id, action: 'user.profile_updated', entityType: 'user', entityId: u.id }, ctx);
  });
  return getMe({ ...u, name: name.trim() });
}

export async function listUsers(companyId: string, f: { q?: string; role?: Role; isActive?: boolean }, p: Page) {
  const where = ['company_id = $1'];
  const params: unknown[] = [companyId];
  if (f.q) {
    params.push(`%${f.q.replace(/[%_\\]/g, '\\$&')}%`);
    where.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`);
  }
  if (f.role) {
    params.push(f.role);
    where.push(`role = $${params.length}`);
  }
  if (f.isActive !== undefined) {
    params.push(f.isActive);
    where.push(`is_active = $${params.length}`);
  }
  const w = where.join(' AND ');
  const total = (await query(`SELECT count(*) AS n FROM users WHERE ${w}`, params)).rows[0].n as number;
  const rows = (await query(`SELECT * FROM users WHERE ${w} ORDER BY name, id LIMIT ${p.pageSize} OFFSET ${p.offset}`, params)).rows;
  return { total, page: p.page, pageSize: p.pageSize, items: rows.map(publicUser) };
}

/** Minimal colleague list (id + name) used by the booking form to pick participants. Any signed-in role may read it. */
export async function directory(companyId: string) {
  const rows = (await query(`SELECT id, name FROM users WHERE company_id = $1 AND is_active ORDER BY name`, [companyId])).rows;
  return rows.map((r) => ({ id: r.id as string, name: r.name as string }));
}

export async function createUser(admin: AuthUser, i: { email: string; name: string; password: string; role: Role }, ctx: AuditCtx) {
  const hash = await hashPassword(i.password);
  try {
    return await withTx(async (c) => {
      const r = (
        await query(
          `INSERT INTO users (company_id, email, name, password_hash, role) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [admin.companyId, i.email.trim().toLowerCase(), i.name.trim(), hash, i.role],
          c,
        )
      ).rows[0];
      await audit(c, { companyId: admin.companyId, actorId: admin.id, action: 'user.created', entityType: 'user', entityId: r.id, metadata: { role: i.role, email: r.email } }, ctx);
      return publicUser(r);
    });
  } catch (e) {
    if (isPgError(e, '23505', 'users_email_uq')) throw conflict('email_taken', 'An account with this email already exists');
    throw e;
  }
}

export async function updateUser(admin: AuthUser, id: string, patch: { name?: string; role?: Role; isActive?: boolean }, ctx: AuditCtx) {
  return withTx(async (c) => {
    // Lock all of this company's active admins so two concurrent demotions can never remove the last one.
    const admins = (await query(`SELECT id FROM users WHERE company_id = $1 AND role = 'admin' AND is_active ORDER BY id FOR UPDATE`, [admin.companyId], c)).rows.map((r) => r.id as string);
    const cur = (await query(`SELECT * FROM users WHERE id = $1 AND company_id = $2 FOR UPDATE`, [id, admin.companyId], c)).rows[0];
    if (!cur) throw notFound('User');

    const newRole = patch.role ?? cur.role;
    const newActive = patch.isActive ?? cur.is_active;
    const wasActiveAdmin = admins.includes(id);
    const staysActiveAdmin = newRole === 'admin' && newActive;
    if (wasActiveAdmin && !staysActiveAdmin && admins.length <= 1) {
      throw conflict('last_admin', 'A company must keep at least one active admin');
    }

    const r = (
      await query(
        `UPDATE users SET name = COALESCE($3, name), role = $4, is_active = $5, updated_at = now()
          WHERE id = $1 AND company_id = $2 RETURNING *`,
        [id, admin.companyId, patch.name?.trim() ?? null, newRole, newActive],
        c,
      )
    ).rows[0];

    if (cur.role === 'site_manager' && newRole !== 'site_manager') {
      await query(`DELETE FROM office_managers WHERE company_id = $1 AND user_id = $2`, [admin.companyId, id], c);
    }
    if (!newActive && cur.is_active) await revokeAllSessions(c, admin.companyId, id);

    if (newRole !== cur.role) {
      await audit(c, { companyId: admin.companyId, actorId: admin.id, action: 'user.role_changed', entityType: 'user', entityId: id, metadata: { from: cur.role, to: newRole } }, ctx);
    }
    if (newActive !== cur.is_active) {
      await audit(c, { companyId: admin.companyId, actorId: admin.id, action: newActive ? 'user.activated' : 'user.deactivated', entityType: 'user', entityId: id }, ctx);
    }
    if (patch.name !== undefined && patch.name.trim() !== cur.name) {
      await audit(c, { companyId: admin.companyId, actorId: admin.id, action: 'user.updated', entityType: 'user', entityId: id }, ctx);
    }
    return publicUser(r);
  });
}

export async function adminResetPassword(admin: AuthUser, id: string, password: string, ctx: AuditCtx) {
  const hash = await hashPassword(password);
  await withTx(async (c) => {
    const r = await query(`UPDATE users SET password_hash = $3, updated_at = now() WHERE id = $1 AND company_id = $2`, [id, admin.companyId, hash], c);
    if (r.rowCount !== 1) throw notFound('User');
    await revokeAllSessions(c, admin.companyId, id);
    await audit(c, { companyId: admin.companyId, actorId: admin.id, action: 'user.password_reset', entityType: 'user', entityId: id }, ctx);
  });
}

export const assertRoleAssignable = (role: Role) => {
  if (!['member', 'team_lead', 'site_manager', 'admin', 'auditor'].includes(role)) throw unprocessable('invalid_role', 'Unknown role');
};

export async function getCompanyJoinCode(companyId: string) {
  const r = (await query(`SELECT join_code FROM companies WHERE id = $1`, [companyId])).rows[0];
  if (!r) throw notFound('Company');
  return { joinCode: (r.join_code ?? null) as string | null };
}

export async function regenerateJoinCode(admin: AuthUser, ctx: AuditCtx) {
  const code = generateJoinCode();
  return withTx(async (c) => {
    await query(`UPDATE companies SET join_code = $2 WHERE id = $1`, [admin.companyId, code], c);
    await audit(c, { companyId: admin.companyId, actorId: admin.id, action: 'company.join_code_regenerated', entityType: 'company', entityId: admin.companyId }, ctx);
    return { joinCode: code };
  });
}

export async function disableJoinCode(admin: AuthUser, ctx: AuditCtx) {
  return withTx(async (c) => {
    await query(`UPDATE companies SET join_code = NULL WHERE id = $1`, [admin.companyId], c);
    await audit(c, { companyId: admin.companyId, actorId: admin.id, action: 'company.join_code_disabled', entityType: 'company', entityId: admin.companyId }, ctx);
    return { joinCode: null as string | null };
  });
}

export async function decideRoleRequest(admin: AuthUser, id: string, decision: 'approve' | 'decline', ctx: AuditCtx) {
  return withTx(async (c) => {
    const cur = (await query(`SELECT * FROM users WHERE id = $1 AND company_id = $2 FOR UPDATE`, [id, admin.companyId], c)).rows[0];
    if (!cur) throw notFound('User');
    if (!cur.requested_role) throw unprocessable('no_pending_request', 'User has no pending role request');

    const requested = cur.requested_role as Role;
    const nextRole: Role = decision === 'approve' ? requested : (cur.role as Role);
    const r = (
      await query(
        `UPDATE users SET role = $3, requested_role = NULL, updated_at = now()
          WHERE id = $1 AND company_id = $2 RETURNING *`,
        [id, admin.companyId, nextRole],
        c,
      )
    ).rows[0];

    await audit(
      c,
      {
        companyId: admin.companyId,
        actorId: admin.id,
        action: decision === 'approve' ? 'user.role_request_approved' : 'user.role_request_declined',
        entityType: 'user',
        entityId: id,
        metadata: { requestedRole: requested, grantedRole: nextRole },
      },
      ctx,
    );
    return publicUser(r);
  });
}
