import { isPgError, query, withTx, pool } from '../db/pool.js';
import { conflict, forbidden, notFound, unprocessable } from '../utils/errors.js';
import { audit, type AuditCtx } from './audit.service.js';
import { canManageOffice, type AuthUser } from './permissions.js';

export const RESTRICTED_TYPES = ['3d_printer', 'cleanroom'];

export type ResourceStatus = 'available' | 'maintenance' | 'inactive';

const toRoom = (r: any) => ({
  id: r.id as string,
  officeId: r.office_id as string,
  name: r.name as string,
  capacity: r.capacity as number,
  description: r.description as string | null,
  isActive: r.is_active as boolean,
  status: (r.status ?? (r.is_active ? 'available' : 'inactive')) as ResourceStatus,
  createdAt: r.created_at as string,
  updatedAt: (r.updated_at ?? r.created_at) as string,
});
const toEquipment = (r: any) => ({
  id: r.id as string,
  officeId: r.office_id as string,
  name: r.name as string,
  type: r.type as string,
  requiresApproval: r.requires_approval as boolean,
  description: r.description as string | null,
  totalQuantity: (r.total_quantity ?? 1) as number,
  isActive: r.is_active as boolean,
  status: (r.status ?? (r.is_active ? 'available' : 'inactive')) as ResourceStatus,
  createdAt: r.created_at as string,
  updatedAt: (r.updated_at ?? r.created_at) as string,
});

async function assertCanManage(u: AuthUser, officeId: string) {
  if (!(await canManageOffice(pool, u, officeId))) throw forbidden('You are not authorised to manage resources in this office');
}
async function assertOfficeInCompany(companyId: string, officeId: string) {
  const r = await query(`SELECT 1 FROM offices WHERE company_id = $1 AND id = $2`, [companyId, officeId]);
  if (!r.rowCount) throw notFound('Office'); // same response whether it never existed or belongs to another tenant
}

// ----------------------------------------------------------------- rooms
export async function listRooms(companyId: string, f: { officeId?: string; includeInactive: boolean }) {
  const params: unknown[] = [companyId];
  let w = 'company_id = $1';
  if (f.officeId) {
    params.push(f.officeId);
    w += ` AND office_id = $${params.length}`;
  }
  if (!f.includeInactive) w += ' AND is_active';
  return (await query(`SELECT * FROM rooms WHERE ${w} ORDER BY name`, params)).rows.map(toRoom);
}

export async function createRoom(u: AuthUser, i: { officeId: string; name: string; capacity: number; description?: string; status?: ResourceStatus }, ctx: AuditCtx) {
  await assertOfficeInCompany(u.companyId, i.officeId);
  await assertCanManage(u, i.officeId);
  const status: ResourceStatus = i.status ?? 'available';
  const isActive = status === 'available';
  try {
    return await withTx(async (c) => {
      const r = (await query(`INSERT INTO rooms (company_id, office_id, name, capacity, description, status, is_active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`, [u.companyId, i.officeId, i.name.trim(), i.capacity, i.description ?? null, status, isActive], c)).rows[0];
      await audit(c, { companyId: u.companyId, actorId: u.id, action: 'room.created', entityType: 'room', entityId: r.id, metadata: { name: r.name, officeId: i.officeId, status } }, ctx);
      return toRoom(r);
    });
  } catch (e) {
    if (isPgError(e, '23505')) throw conflict('duplicate_name', 'A room with this name already exists in this office');
    throw e;
  }
}

async function roomOrThrow(companyId: string, id: string) {
  const r = (await query(`SELECT * FROM rooms WHERE company_id = $1 AND id = $2`, [companyId, id])).rows[0];
  if (!r) throw notFound('Room');
  return r;
}

export async function updateRoom(u: AuthUser, id: string, p: { name?: string; capacity?: number; description?: string | null; isActive?: boolean; status?: ResourceStatus }, ctx: AuditCtx) {
  const cur = await roomOrThrow(u.companyId, id);
  await assertCanManage(u, cur.office_id);
  const nextStatus: ResourceStatus | null = p.status ?? (p.isActive !== undefined ? (p.isActive ? 'available' : 'inactive') : null);
  const nextIsActive: boolean | null = nextStatus !== null ? nextStatus === 'available' : (p.isActive ?? null);
  try {
    return await withTx(async (c) => {
      const r = (
        await query(
          `UPDATE rooms SET name = COALESCE($3,name), capacity = COALESCE($4,capacity),
                 description = CASE WHEN $5::boolean THEN $6 ELSE description END,
                 is_active = COALESCE($7,is_active),
                 status = COALESCE($8,status),
                 updated_at = now()
            WHERE company_id = $1 AND id = $2 RETURNING *`,
          [u.companyId, id, p.name?.trim() ?? null, p.capacity ?? null, p.description !== undefined, p.description ?? null, nextIsActive, nextStatus],
          c,
        )
      ).rows[0];
      await audit(c, { companyId: u.companyId, actorId: u.id, action: 'room.updated', entityType: 'room', entityId: id, metadata: p as Record<string, unknown> }, ctx);
      return toRoom(r);
    });
  } catch (e) {
    if (isPgError(e, '23505')) throw conflict('duplicate_name', 'A room with this name already exists in this office');
    throw e;
  }
}

export async function deleteRoom(u: AuthUser, id: string, ctx: AuditCtx) {
  const cur = await roomOrThrow(u.companyId, id);
  await assertCanManage(u, cur.office_id);
  try {
    await withTx(async (c) => {
      await query(`DELETE FROM rooms WHERE company_id = $1 AND id = $2`, [u.companyId, id], c);
      await audit(c, { companyId: u.companyId, actorId: u.id, action: 'room.deleted', entityType: 'room', entityId: id, metadata: { name: cur.name } }, ctx);
    });
  } catch (e) {
    if (isPgError(e, '23503')) throw conflict('in_use', 'Room has bookings. Deactivate it instead.');
    throw e;
  }
}

// ------------------------------------------------------------- equipment
export async function listEquipment(companyId: string, f: { officeId?: string; includeInactive: boolean }) {
  const params: unknown[] = [companyId];
  let w = 'company_id = $1';
  if (f.officeId) {
    params.push(f.officeId);
    w += ` AND office_id = $${params.length}`;
  }
  if (!f.includeInactive) w += ' AND is_active';
  return (await query(`SELECT * FROM equipment WHERE ${w} ORDER BY name`, params)).rows.map(toEquipment);
}

export async function createEquipment(u: AuthUser, i: { officeId: string; name: string; type: string; requiresApproval?: boolean; description?: string; totalQuantity?: number; status?: ResourceStatus }, ctx: AuditCtx) {
  await assertOfficeInCompany(u.companyId, i.officeId);
  await assertCanManage(u, i.officeId);
  const restricted = RESTRICTED_TYPES.includes(i.type);
  if (restricted && i.requiresApproval === false) throw unprocessable('approval_mandatory', `${i.type} equipment always requires Site Manager approval`);
  const requires = restricted || i.requiresApproval === true;
  const status: ResourceStatus = i.status ?? 'available';
  const isActive = status === 'available';
  const totalQuantity = i.totalQuantity ?? 1;
  try {
    return await withTx(async (c) => {
      const r = (await query(`INSERT INTO equipment (company_id, office_id, name, type, requires_approval, description, total_quantity, status, is_active) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, [u.companyId, i.officeId, i.name.trim(), i.type, requires, i.description ?? null, totalQuantity, status, isActive], c)).rows[0];
      await audit(c, { companyId: u.companyId, actorId: u.id, action: 'equipment.created', entityType: 'equipment', entityId: r.id, metadata: { name: r.name, type: r.type, requiresApproval: requires, totalQuantity, status } }, ctx);
      return toEquipment(r);
    });
  } catch (e) {
    if (isPgError(e, '23505')) throw conflict('duplicate_name', 'Equipment with this name already exists in this office');
    throw e;
  }
}

async function equipmentOrThrow(companyId: string, id: string) {
  const r = (await query(`SELECT * FROM equipment WHERE company_id = $1 AND id = $2`, [companyId, id])).rows[0];
  if (!r) throw notFound('Equipment');
  return r;
}

export async function updateEquipment(u: AuthUser, id: string, p: { name?: string; type?: string; requiresApproval?: boolean; description?: string | null; isActive?: boolean; totalQuantity?: number; status?: ResourceStatus }, ctx: AuditCtx) {
  const cur = await equipmentOrThrow(u.companyId, id);
  await assertCanManage(u, cur.office_id);
  const type = p.type ?? cur.type;
  const restricted = RESTRICTED_TYPES.includes(type);
  if (restricted && p.requiresApproval === false) throw unprocessable('approval_mandatory', `${type} equipment always requires Site Manager approval`);
  const requires = restricted ? true : (p.requiresApproval ?? cur.requires_approval);
  const nextStatus: ResourceStatus | null = p.status ?? (p.isActive !== undefined ? (p.isActive ? 'available' : 'inactive') : null);
  const nextIsActive: boolean | null = nextStatus !== null ? nextStatus === 'available' : (p.isActive ?? null);
  try {
    return await withTx(async (c) => {
      const r = (
        await query(
          `UPDATE equipment SET name = COALESCE($3,name), type = $4, requires_approval = $5,
                 description = CASE WHEN $6::boolean THEN $7 ELSE description END,
                 is_active = COALESCE($8,is_active),
                 total_quantity = COALESCE($9,total_quantity),
                 status = COALESCE($10,status),
                 updated_at = now()
            WHERE company_id = $1 AND id = $2 RETURNING *`,
          [u.companyId, id, p.name?.trim() ?? null, type, requires, p.description !== undefined, p.description ?? null, nextIsActive, p.totalQuantity ?? null, nextStatus],
          c,
        )
      ).rows[0];
      await audit(c, { companyId: u.companyId, actorId: u.id, action: 'equipment.updated', entityType: 'equipment', entityId: id, metadata: p as Record<string, unknown> }, ctx);
      return toEquipment(r);
    });
  } catch (e) {
    if (isPgError(e, '23505')) throw conflict('duplicate_name', 'Equipment with this name already exists in this office');
    throw e;
  }
}

export async function deleteEquipment(u: AuthUser, id: string, ctx: AuditCtx) {
  const cur = await equipmentOrThrow(u.companyId, id);
  await assertCanManage(u, cur.office_id);
  try {
    await withTx(async (c) => {
      await query(`DELETE FROM equipment WHERE company_id = $1 AND id = $2`, [u.companyId, id], c);
      await audit(c, { companyId: u.companyId, actorId: u.id, action: 'equipment.deleted', entityType: 'equipment', entityId: id, metadata: { name: cur.name } }, ctx);
    });
  } catch (e) {
    if (isPgError(e, '23503')) throw conflict('in_use', 'Equipment has bookings. Deactivate it instead.');
    throw e;
  }
}
