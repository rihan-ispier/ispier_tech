import { query, withTx, pool, isPgError } from '../db/pool.js';
import { conflict, notFound, unprocessable } from '../utils/errors.js';
import { isValidZone } from '../utils/time.js';
import { audit, type AuditCtx } from './audit.service.js';

const toOffice = (r: any) => ({
  id: r.id as string,
  name: r.name as string,
  city: r.city as string,
  country: (r.country ?? null) as string | null,
  timezone: r.timezone as string,
  currency: (r.currency ?? null) as string | null,
  isActive: r.is_active as boolean,
  managerIds: (r.manager_ids ?? []) as string[],
});

const SELECT = `
  SELECT o.*, COALESCE((SELECT array_agg(m.user_id ORDER BY m.user_id) FROM office_managers m
                         WHERE m.office_id = o.id AND m.company_id = o.company_id), '{}') AS manager_ids
    FROM offices o`;

export async function listOffices(companyId: string, includeInactive: boolean) {
  const rows = (await query(`${SELECT} WHERE o.company_id = $1 ${includeInactive ? '' : 'AND o.is_active'} ORDER BY o.name`, [companyId])).rows;
  return rows.map(toOffice);
}

export async function getOffice(companyId: string, id: string, db = pool) {
  const r = (await query(`${SELECT} WHERE o.company_id = $1 AND o.id = $2`, [companyId, id], db)).rows[0];
  if (!r) throw notFound('Office');
  return toOffice(r);
}

function assertZone(tz: string) {
  if (!isValidZone(tz)) throw unprocessable('invalid_timezone', `"${tz}" is not a valid IANA timezone`);
}

export async function createOffice(companyId: string, actorId: string, i: { name: string; city: string; country?: string; timezone: string; currency?: string }, ctx: AuditCtx) {
  assertZone(i.timezone);
  try {
    return await withTx(async (c) => {
      const r = (await query(`INSERT INTO offices (company_id, name, city, country, timezone, currency) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [companyId, i.name.trim(), i.city.trim(), i.country?.trim() ?? null, i.timezone, i.currency?.trim() ?? null], c)).rows[0];
      await audit(c, { companyId, actorId, action: 'office.created', entityType: 'office', entityId: r.id, metadata: { name: r.name, timezone: r.timezone } }, ctx);
      return toOffice(r);
    });
  } catch (e) {
    if (isPgError(e, '23505')) throw conflict('duplicate_name', 'An office with this name already exists');
    throw e;
  }
}

export async function updateOffice(companyId: string, actorId: string, id: string, p: { name?: string; city?: string; country?: string | null; timezone?: string; currency?: string | null; isActive?: boolean }, ctx: AuditCtx) {
  if (p.timezone) assertZone(p.timezone);
  try {
    return await withTx(async (c) => {
      const cur = (await query(`SELECT * FROM offices WHERE company_id = $1 AND id = $2 FOR UPDATE`, [companyId, id], c)).rows[0];
      if (!cur) throw notFound('Office');
      if (p.timezone && p.timezone !== cur.timezone) {
        // A timezone change would silently re-interpret every recurring series' wall-clock time.
        const live = await query(`SELECT 1 FROM bookings WHERE company_id = $1 AND office_id = $2 AND status IN ('pending','confirmed') AND ends_at > now() LIMIT 1`, [companyId, id], c);
        if (live.rowCount) throw conflict('timezone_locked', 'Cannot change the timezone while the office has upcoming bookings');
      }
      const r = (
        await query(
          `UPDATE offices SET name = COALESCE($3,name), city = COALESCE($4,city),
                 country = CASE WHEN $5::boolean THEN $6 ELSE country END,
                 timezone = COALESCE($7,timezone),
                 currency = CASE WHEN $8::boolean THEN $9 ELSE currency END,
                 is_active = COALESCE($10,is_active)
            WHERE company_id = $1 AND id = $2 RETURNING *`,
          [companyId, id, p.name?.trim() ?? null, p.city?.trim() ?? null, p.country !== undefined, p.country?.trim() ?? null, p.timezone ?? null, p.currency !== undefined, p.currency?.trim() ?? null, p.isActive ?? null],
          c,
        )
      ).rows[0];
      await audit(c, { companyId, actorId, action: 'office.updated', entityType: 'office', entityId: id, metadata: p as Record<string, unknown> }, ctx);
      return getOffice(companyId, id, c as any);
    });
  } catch (e) {
    if (isPgError(e, '23505')) throw conflict('duplicate_name', 'An office with this name already exists');
    throw e;
  }
}

export async function deleteOffice(companyId: string, actorId: string, id: string, ctx: AuditCtx) {
  try {
    await withTx(async (c) => {
      const r = await query(`DELETE FROM offices WHERE company_id = $1 AND id = $2`, [companyId, id], c);
      if (r.rowCount !== 1) throw notFound('Office');
      await audit(c, { companyId, actorId, action: 'office.deleted', entityType: 'office', entityId: id }, ctx);
    });
  } catch (e) {
    if (isPgError(e, '23503')) throw conflict('in_use', 'Office still has rooms, equipment or bookings. Deactivate it instead.');
    throw e;
  }
}

export async function setOfficeManagers(companyId: string, actorId: string, officeId: string, userIds: string[], ctx: AuditCtx) {
  const ids = [...new Set(userIds)];
  return withTx(async (c) => {
    const o = (await query(`SELECT id FROM offices WHERE company_id = $1 AND id = $2 FOR UPDATE`, [companyId, officeId], c)).rows[0];
    if (!o) throw notFound('Office');
    if (ids.length) {
      const ok = (await query(`SELECT id FROM users WHERE company_id = $1 AND id = ANY($2::uuid[]) AND role = 'site_manager' AND is_active`, [companyId, ids], c)).rows;
      if (ok.length !== ids.length) throw unprocessable('invalid_manager', 'Every manager must be an active user with the site_manager role in this company');
    }
    await query(`DELETE FROM office_managers WHERE company_id = $1 AND office_id = $2`, [companyId, officeId], c);
    for (const uid of ids) {
      await query(`INSERT INTO office_managers (company_id, office_id, user_id) VALUES ($1,$2,$3)`, [companyId, officeId, uid], c);
    }
    await audit(c, { companyId, actorId, action: 'office.managers_set', entityType: 'office', entityId: officeId, metadata: { userIds: ids } }, ctx);
    return getOffice(companyId, officeId, c as any);
  });
}
