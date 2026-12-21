import type { Db } from '../db/pool.js';
import { query } from '../db/pool.js';

export type Role = 'member' | 'team_lead' | 'site_manager' | 'admin' | 'auditor';
export const ROLES: Role[] = ['member', 'team_lead', 'site_manager', 'admin', 'auditor'];

export interface AuthUser {
  id: string;
  companyId: string;
  email: string;
  name: string;
  role: Role;
}

/** Roles that may create bookings. Auditors are strictly read-only. */
export const BOOKING_ROLES: Role[] = ['member', 'team_lead', 'site_manager', 'admin'];

/**
 * Can `user` administer (approve, cancel on behalf of others, manage resources of) this office?
 * Admins: every office of their company. Site managers: only offices they are assigned to.
 * `officeId` must already be known to belong to the user's company (callers look it up company-scoped).
 */
export async function canManageOffice(db: Db, user: AuthUser, officeId: string): Promise<boolean> {
  if (user.role === 'admin') return true;
  if (user.role !== 'site_manager') return false;
  const r = await query(
    `SELECT 1 FROM office_managers WHERE company_id = $1 AND office_id = $2 AND user_id = $3`,
    [user.companyId, officeId, user.id],
    db,
  );
  return r.rowCount === 1;
}

export async function managedOfficeIds(db: Db, user: AuthUser): Promise<string[]> {
  if (user.role !== 'site_manager') return [];
  const r = await query(`SELECT office_id FROM office_managers WHERE company_id = $1 AND user_id = $2`, [user.companyId, user.id], db);
  return r.rows.map((x) => x.office_id);
}
