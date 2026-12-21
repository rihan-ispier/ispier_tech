import { DateTime } from 'luxon';
import { query } from '../db/pool.js';
import { conflict, notFound, unprocessable } from '../utils/errors.js';
import { localDurationMinutes, localToInstant, MAX_BOOKING_MINUTES, weekBounds, WEEKLY_LIMIT_SECONDS } from '../utils/time.js';
import { expirePending, getWeeklyUsage } from './bookings.service.js';
import type { AuthUser } from './permissions.js';
import { pool } from '../db/pool.js';

/**
 * Busy blocks for every (or one) room/equipment in an office over [from, from + days) in office-local time.
 * Other people's bookings are returned anonymised (no title/user) - only the caller's own show details.
 */
export async function getAvailability(
  user: AuthUser,
  q: { officeId: string; from: string; days: number; type: 'room' | 'equipment'; resourceId?: string },
) {
  const office = (await query(`SELECT id, name, timezone FROM offices WHERE company_id = $1 AND id = $2`, [user.companyId, q.officeId])).rows[0];
  if (!office) throw notFound('Office');
  await expirePending(pool, { companyId: user.companyId });

  const start = DateTime.fromISO(q.from, { zone: office.timezone }).startOf('day');
  const end = start.plus({ days: q.days });
  const table = q.type === 'room' ? 'rooms' : 'equipment';
  const col = q.type === 'room' ? 'room_id' : 'equipment_id';

  const params: unknown[] = [user.companyId, q.officeId];
  let resFilter = '';
  if (q.resourceId) {
    params.push(q.resourceId);
    resFilter = ` AND id = $${params.length}`;
  }
  const extra = q.type === 'room' ? ', capacity' : ', type, requires_approval';
  const resources = (await query(`SELECT id, name${extra} FROM ${table} WHERE company_id = $1 AND office_id = $2 AND is_active${resFilter} ORDER BY name`, params)).rows;
  if (q.resourceId && !resources.length) throw notFound(q.type === 'room' ? 'Room' : 'Equipment');

  const busy = (
    await query(
      `SELECT id, ${col} AS resource_id, user_id, title, starts_at, ends_at, status,
              ends_at + interval '15 minutes' AS hold_ends_at
         FROM bookings
        WHERE company_id = $1 AND office_id = $2 AND ${col} IS NOT NULL
          AND status IN ('pending','confirmed') AND NOT (status = 'pending' AND expires_at <= now())
          AND booking_hold(starts_at, ends_at) && tstzrange($3, $4, '[)')
        ORDER BY starts_at`,
      [user.companyId, q.officeId, start.toJSDate(), end.toJSDate()],
    )
  ).rows;

  return {
    office: { id: office.id as string, name: office.name as string, timezone: office.timezone as string },
    from: start.toISO(),
    to: end.toISO(),
    cleanupGapMinutes: 15,
    resources: resources.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      ...(q.type === 'room' ? { capacity: r.capacity as number } : { type: r.type as string, requiresApproval: r.requires_approval as boolean }),
      busy: busy
        .filter((b) => b.resource_id === r.id)
        .map((b) => {
          const mine = b.user_id === user.id;
          return {
            id: mine ? (b.id as string) : null,
            startsAt: new Date(b.starts_at).toISOString(),
            endsAt: new Date(b.ends_at).toISOString(),
            holdEndsAt: new Date(b.hold_ends_at).toISOString(),
            status: b.status as string,
            mine,
            title: mine ? (b.title as string) : null,
          };
        }),
    })),
  };
}

/** Pre-flight check used by the booking form: is this exact slot free, and how much weekly quota is left? */
export async function checkSlot(
  user: AuthUser,
  q: { officeId: string; type: 'room' | 'equipment'; resourceId: string; date: string; startTime: string; endTime: string },
) {
  const office = (await query(`SELECT timezone FROM offices WHERE company_id = $1 AND id = $2`, [user.companyId, q.officeId])).rows[0];
  if (!office) throw notFound('Office');
  const table = q.type === 'room' ? 'rooms' : 'equipment';
  const col = q.type === 'room' ? 'room_id' : 'equipment_id';
  const res = (await query(`SELECT id FROM ${table} WHERE company_id = $1 AND office_id = $2 AND id = $3 AND is_active`, [user.companyId, q.officeId, q.resourceId])).rows[0];
  if (!res) throw notFound(q.type === 'room' ? 'Room' : 'Equipment');

  const mins = localDurationMinutes(q.startTime, q.endTime);
  if (mins < 15 || mins > MAX_BOOKING_MINUTES) throw unprocessable('invalid_duration', 'Invalid booking duration');
  const s = localToInstant(q.date, q.startTime, office.timezone);
  const e = localToInstant(q.date, q.endTime, office.timezone);
  if (!s || !e) throw unprocessable('nonexistent_local_time', 'That local time does not exist (daylight-saving change)');

  await expirePending(pool, { companyId: user.companyId });
  const clash = (
    await query(
      `SELECT starts_at, ends_at FROM bookings
        WHERE company_id = $1 AND ${col} = $2 AND status IN ('pending','confirmed') AND NOT (status = 'pending' AND expires_at <= now())
          AND booking_hold(starts_at, ends_at) && booking_hold($3, $4) LIMIT 1`,
      [user.companyId, q.resourceId, s, e],
    )
  ).rows[0];
  const usage = await getWeeklyUsage(user, q.officeId, q.date);
  const secs = (e.getTime() - s.getTime()) / 1000;
  const overQuota = usage.limitSeconds !== null && usage.usedSeconds + secs > WEEKLY_LIMIT_SECONDS;
  return {
    available: !clash && s.getTime() > Date.now(),
    reason: clash ? 'slot_unavailable' : s.getTime() <= Date.now() ? 'in_the_past' : null,
    weeklyUsage: usage,
    wouldExceedWeeklyLimit: overQuota,
  };
}

export { conflict };
