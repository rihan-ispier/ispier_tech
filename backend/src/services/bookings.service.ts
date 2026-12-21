import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { DateTime } from 'luxon';
import { isPgError, pool, query, withTx, type Db } from '../db/pool.js';
import { AppError, conflict, forbidden, notFound, unprocessable } from '../utils/errors.js';
import {
  expandOccurrences,
  localDurationMinutes,
  recurrenceWithinLimit,
  weekBounds,
  MAX_BOOKING_MINUTES,
  WEEKLY_LIMIT_SECONDS,
  type Occurrence,
  type Recurrence,
} from '../utils/time.js';
import { audit, type AuditCtx, type Page } from './audit.service.js';
import { canManageOffice, managedOfficeIds, type AuthUser } from './permissions.js';

// ---------------------------------------------------------------- mapping
const BOOKING_SELECT = `
  SELECT b.id, b.office_id, b.user_id, b.room_id, b.equipment_id, b.title, b.starts_at, b.ends_at, b.status,
         b.requires_approval, b.expires_at, b.series_id, b.cancelled_at, b.created_at,
         o.name AS office_name, o.timezone,
         COALESCE(r.name, e.name) AS resource_name,
         CASE WHEN b.room_id IS NOT NULL THEN 'room' ELSE 'equipment' END AS resource_type,
         e.type AS equipment_type,
         u.name AS user_name, u.email AS user_email,
         COALESCE((SELECT json_agg(json_build_object('id', pu.id, 'name', pu.name) ORDER BY pu.name)
                     FROM booking_participants bp JOIN users pu ON pu.id = bp.user_id AND pu.company_id = bp.company_id
                    WHERE bp.booking_id = b.id AND bp.company_id = b.company_id), '[]'::json) AS participants,
         (SELECT row_to_json(a) FROM (
             SELECT ba.decision, ba.reason, ba.decided_at AS "decidedAt", du.name AS "decidedByName"
               FROM booking_approvals ba LEFT JOIN users du ON du.id = ba.decided_by AND du.company_id = ba.company_id
              WHERE ba.booking_id = b.id AND ba.company_id = b.company_id
              ORDER BY ba.decided_at DESC, ba.id DESC LIMIT 1) a) AS last_decision
    FROM bookings b
    JOIN offices o ON o.id = b.office_id AND o.company_id = b.company_id
    LEFT JOIN rooms r ON r.id = b.room_id AND r.company_id = b.company_id
    LEFT JOIN equipment e ON e.id = b.equipment_id AND e.company_id = b.company_id
    JOIN users u ON u.id = b.user_id AND u.company_id = b.company_id`;

export const mapBooking = (r: any) => ({
  id: r.id as string,
  officeId: r.office_id as string,
  officeName: r.office_name as string,
  timezone: r.timezone as string,
  resourceType: r.resource_type as 'room' | 'equipment',
  resourceId: (r.room_id ?? r.equipment_id) as string,
  resourceName: r.resource_name as string,
  equipmentType: (r.equipment_type ?? null) as string | null,
  title: r.title as string,
  startsAt: new Date(r.starts_at).toISOString(),
  endsAt: new Date(r.ends_at).toISOString(),
  status: r.status as string,
  requiresApproval: r.requires_approval as boolean,
  expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
  seriesId: (r.series_id ?? null) as string | null,
  cancelledAt: r.cancelled_at ? new Date(r.cancelled_at).toISOString() : null,
  createdAt: new Date(r.created_at).toISOString(),
  user: { id: r.user_id as string, name: r.user_name as string, email: r.user_email as string },
  participants: r.participants as { id: string; name: string }[],
  lastDecision: r.last_decision as null | { decision: string; reason: string | null; decidedAt: string; decidedByName: string | null },
});

// ----------------------------------------------------------------- expiry
/**
 * Moves pending requests older than their 24h window to 'expired' (freeing the slot) and records a system
 * decision + audit row for each. Safe to run concurrently from many requests / instances (SKIP LOCKED).
 */
export async function expirePending(db: Db, scope: { companyId?: string; roomId?: string; equipmentId?: string } = {}): Promise<number> {
  const r = await query(
    `WITH due AS (
        SELECT id FROM bookings
         WHERE status = 'pending' AND expires_at <= now()
           AND ($1::uuid IS NULL OR company_id = $1)
           AND ($2::uuid IS NULL OR room_id = $2)
           AND ($3::uuid IS NULL OR equipment_id = $3)
         ORDER BY id FOR UPDATE SKIP LOCKED),
      upd AS (
        UPDATE bookings b SET status = 'expired', updated_at = now() FROM due WHERE b.id = due.id
        RETURNING b.id, b.company_id),
      appr AS (
        INSERT INTO booking_approvals (company_id, booking_id, decided_by, decision, reason)
        SELECT company_id, id, NULL, 'expired', 'Not decided within 24 hours' FROM upd
        RETURNING company_id, booking_id)
      INSERT INTO audit_logs (company_id, actor_id, action, entity_type, entity_id, metadata)
      SELECT company_id, NULL, 'booking.expired', 'booking', booking_id::text, '{}'::jsonb FROM appr`,
    [scope.companyId ?? null, scope.roomId ?? null, scope.equipmentId ?? null],
    db,
  );
  return r.rowCount ?? 0;
}

// ----------------------------------------------------------------- quota
/** Seconds of the user's live (pending/confirmed, not-yet-expired) bookings in this office that fall in [start, end). */
async function usedSeconds(c: PoolClient, companyId: string, userId: string, officeId: string, start: Date, end: Date): Promise<number> {
  const r = await query(
    `SELECT COALESCE(SUM(EXTRACT(EPOCH FROM (LEAST(ends_at, $4) - GREATEST(starts_at, $3)))), 0)::float8 AS secs
       FROM bookings
      WHERE company_id = $1 AND user_id = $2 AND office_id = $5
        AND status IN ('pending','confirmed') AND NOT (status = 'pending' AND expires_at <= now())
        AND starts_at < $4 AND ends_at > $3`,
    [companyId, userId, start, end, officeId],
    c,
  );
  return Number(r.rows[0].secs);
}

/**
 * Serialises quota-sensitive work per (user, office). Without this, two concurrent requests could each read
 * "9h used", both pass the check and both insert, ending at 11h. The lock is transaction-scoped (released on commit/rollback).
 */
/**
 * Serialises booking writes per resource. The GiST exclusion constraint is the authoritative guarantee against
 * double-booking, but two concurrent inserts of *overlapping (not identical)* ranges can each wait on the other's
 * uncommitted row and deadlock. Queuing contenders on a per-resource lock removes that failure mode (and the 1s
 * deadlock_timeout stall) while the constraint remains the backstop for anything that bypasses this code path.
 */
async function lockResource(c: PoolClient, resourceId: string) {
  await query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [`resource:${resourceId}`], c);
}

async function lockQuota(c: PoolClient, userId: string, officeId: string) {
  await query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [`quota:${userId}:${officeId}`], c);
}

export async function getWeeklyUsage(user: AuthUser, officeId: string, date: string) {
  const office = (await query(`SELECT timezone FROM offices WHERE company_id = $1 AND id = $2`, [user.companyId, officeId])).rows[0];
  if (!office) throw notFound('Office');
  const noon = DateTime.fromISO(date, { zone: office.timezone }).set({ hour: 12 }).toJSDate();
  const { start, end } = weekBounds(noon, office.timezone);
  const c = await pool.connect();
  try {
    const used = await usedSeconds(c, user.companyId, user.id, officeId, start, end);
    return {
      weekStart: start.toISOString(),
      weekEnd: end.toISOString(),
      usedSeconds: used,
      limitSeconds: user.role === 'member' ? WEEKLY_LIMIT_SECONDS : null,
    };
  } finally {
    c.release();
  }
}

// ----------------------------------------------------------------- create
export interface CreateBookingInput {
  officeId: string;
  roomId?: string;
  equipmentId?: string;
  title: string;
  date: string; // office-local YYYY-MM-DD of the first occurrence
  startTime: string; // office-local HH:mm
  endTime: string;
  participantIds?: string[];
  recurrence?: Recurrence;
}

interface Failure {
  date: string;
  reason: 'slot_unavailable' | 'weekly_limit_exceeded';
  message: string;
}

export async function createBooking(user: AuthUser, input: CreateBookingInput, ctx: AuditCtx) {
  const office = (await query(`SELECT id, timezone, is_active FROM offices WHERE company_id = $1 AND id = $2`, [user.companyId, input.officeId])).rows[0];
  if (!office) throw notFound('Office');
  if (!office.is_active) throw unprocessable('office_inactive', 'This office is not accepting bookings');

  const minutes = localDurationMinutes(input.startTime, input.endTime);
  if (minutes < 15 || minutes > MAX_BOOKING_MINUTES) {
    throw unprocessable('invalid_duration', `A booking must last between 15 minutes and ${MAX_BOOKING_MINUTES / 60} hours and end on the same day`);
  }
  if (input.recurrence && !recurrenceWithinLimit(input.date, input.recurrence.untilDate)) {
    throw unprocessable('recurrence_too_long', 'Recurring bookings are limited to 12 weeks');
  }
  const { occurrences, problems } = expandOccurrences({
    zone: office.timezone,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    recurrence: input.recurrence,
  });
  if (problems.length) throw unprocessable('invalid_occurrences', 'Some requested times are not bookable', problems);
  if (!occurrences.length) throw unprocessable('no_occurrences', 'The recurrence produces no bookable dates');

  const roomId = input.roomId ?? null;
  const equipmentId = input.equipmentId ?? null;

  return withTx(async (c) => {
    await lockResource(c, (roomId ?? equipmentId)!);

    // 1. Resource must exist in THIS company and office (tenant isolation), and be active.
    let requiresApproval = false;
    let capacity: number | null = null;
    if (roomId) {
      const r = (await query(`SELECT capacity, is_active FROM rooms WHERE company_id = $1 AND office_id = $2 AND id = $3 FOR SHARE`, [user.companyId, input.officeId, roomId], c)).rows[0];
      if (!r) throw notFound('Room');
      if (!r.is_active) throw unprocessable('resource_inactive', 'This room is not available for booking');
      capacity = r.capacity;
    } else {
      const e = (await query(`SELECT requires_approval, is_active FROM equipment WHERE company_id = $1 AND office_id = $2 AND id = $3 FOR SHARE`, [user.companyId, input.officeId, equipmentId], c)).rows[0];
      if (!e) throw notFound('Equipment');
      if (!e.is_active) throw unprocessable('resource_inactive', 'This equipment is not available for booking');
      requiresApproval = e.requires_approval;
    }

    // 2. Participants must be active colleagues in the same company.
    const participantIds = [...new Set(input.participantIds ?? [])].filter((id) => id !== user.id);
    if (participantIds.length) {
      const ok = (await query(`SELECT id FROM users WHERE company_id = $1 AND id = ANY($2::uuid[]) AND is_active`, [user.companyId, participantIds], c)).rows;
      if (ok.length !== participantIds.length) throw unprocessable('invalid_participants', 'Every participant must be an active user in your company');
    }
    if (capacity !== null && participantIds.length + 1 > capacity) {
      throw unprocessable('over_capacity', `This room holds ${capacity} people; you listed ${participantIds.length + 1}`);
    }

    // 3. Free any slot held by an already-expired pending request on this resource.
    await expirePending(c, { companyId: user.companyId, roomId: roomId ?? undefined, equipmentId: equipmentId ?? undefined });

    // 4. Weekly quota (members only) - serialised per user+office.
    const limited = user.role === 'member';
    if (limited) await lockQuota(c, user.id, input.officeId);

    const seriesId = occurrences.length > 1 ? randomUUID() : null;
    const status = requiresApproval ? 'pending' : 'confirmed';
    const failures: Failure[] = [];
    const ids: string[] = [];

    for (const occ of occurrences) {
      const secs = (occ.endsAt.getTime() - occ.startsAt.getTime()) / 1000;
      if (limited) {
        const { start, end } = weekBounds(occ.startsAt, office.timezone);
        const used = await usedSeconds(c, user.companyId, user.id, input.officeId, start, end);
        if (used + secs > WEEKLY_LIMIT_SECONDS) {
          failures.push({
            date: occ.date,
            reason: 'weekly_limit_exceeded',
            message: `Week of ${DateTime.fromJSDate(start, { zone: office.timezone }).toISODate()}: ${(used / 3600).toFixed(2)}h already booked; adding ${(secs / 3600).toFixed(2)}h exceeds the ${WEEKLY_LIMIT_SECONDS / 3600}h weekly limit`,
          });
          continue;
        }
      }
      await query('SAVEPOINT occ', [], c);
      try {
        const row = (
          await query(
            `INSERT INTO bookings (company_id, office_id, user_id, room_id, equipment_id, title, starts_at, ends_at, status, requires_approval, expires_at, series_id)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, CASE WHEN $10 THEN now() + interval '24 hours' END, $11) RETURNING id`,
            [user.companyId, input.officeId, user.id, roomId, equipmentId, input.title.trim(), occ.startsAt, occ.endsAt, status, requiresApproval, seriesId],
            c,
          )
        ).rows[0];
        ids.push(row.id);
        await query('RELEASE SAVEPOINT occ', [], c);
      } catch (e) {
        if (isPgError(e, '23P01')) {
          // exclusion_violation: another live booking (incl. its 15-minute cleanup gap) holds this slot.
          await query('ROLLBACK TO SAVEPOINT occ', [], c);
          failures.push({ date: occ.date, reason: 'slot_unavailable', message: 'Slot is already booked or falls within the 15-minute cleanup gap of another booking' });
        } else {
          throw e;
        }
      }
    }

    if (failures.length) {
      // Series are all-or-nothing: throwing rolls the whole transaction back.
      const anyConflict = failures.some((f) => f.reason === 'slot_unavailable');
      if (anyConflict) throw new AppError(409, 'booking_conflict', occurrences.length > 1 ? 'Some occurrences conflict with existing bookings; nothing was booked' : 'This time slot is not available (bookings need a 15-minute cleanup gap)', failures);
      throw new AppError(422, 'weekly_limit_exceeded', 'Members may book at most 10 hours per week in each office', failures);
    }

    for (const id of ids) {
      for (const pid of participantIds) {
        await query(`INSERT INTO booking_participants (booking_id, company_id, user_id) VALUES ($1,$2,$3)`, [id, user.companyId, pid], c);
      }
    }
    await audit(
      c,
      {
        companyId: user.companyId,
        actorId: user.id,
        action: requiresApproval ? 'booking.requested' : 'booking.created',
        entityType: 'booking',
        entityId: ids[0],
        metadata: { count: ids.length, seriesId, bookingIds: ids, officeId: input.officeId, resourceId: roomId ?? equipmentId, resourceType: roomId ? 'room' : 'equipment' },
      },
      ctx,
    );
    const rows = (await query(`${BOOKING_SELECT} WHERE b.company_id = $1 AND b.id = ANY($2::uuid[]) ORDER BY b.starts_at`, [user.companyId, ids], c)).rows;
    return { seriesId, bookings: rows.map(mapBooking) };
  });
}

// ------------------------------------------------------------------- read
export interface ListFilters {
  scope: 'mine' | 'all';
  when?: 'upcoming' | 'past';
  status?: string[];
  officeId?: string;
  resourceType?: 'room' | 'equipment';
  resourceId?: string;
  seriesId?: string;
  from?: Date;
  to?: Date;
  order: 'asc' | 'desc';
}

export async function listBookings(user: AuthUser, f: ListFilters, p: Page) {
  await expirePending(pool, { companyId: user.companyId });
  const where = ['b.company_id = $1'];
  const params: unknown[] = [user.companyId];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replaceAll('?', `$${params.length}`));
  };

  if (f.scope === 'mine') {
    add(`(b.user_id = ? OR EXISTS (SELECT 1 FROM booking_participants bp WHERE bp.booking_id = b.id AND bp.company_id = b.company_id AND bp.user_id = ?))`, user.id);
  } else if (user.role === 'admin' || user.role === 'auditor') {
    /* whole company */
  } else if (user.role === 'site_manager') {
    add(`b.office_id = ANY(?::uuid[])`, await managedOfficeIds(pool, user));
  } else {
    throw forbidden('Only admins, auditors and site managers can list all bookings');
  }
  if (f.when === 'upcoming') where.push('b.ends_at > now()');
  if (f.when === 'past') where.push('b.ends_at <= now()');
  if (f.status?.length) add('b.status = ANY(?::booking_status[])', f.status);
  if (f.officeId) add('b.office_id = ?', f.officeId);
  if (f.resourceType === 'room') where.push('b.room_id IS NOT NULL');
  if (f.resourceType === 'equipment') where.push('b.equipment_id IS NOT NULL');
  if (f.resourceId) add('COALESCE(b.room_id, b.equipment_id) = ?', f.resourceId);
  if (f.seriesId) add('b.series_id = ?', f.seriesId);
  if (f.from) add('b.ends_at > ?', f.from);
  if (f.to) add('b.starts_at < ?', f.to);

  const w = where.join(' AND ');
  const total = (await query(`SELECT count(*) AS n FROM bookings b WHERE ${w}`, params)).rows[0].n as number;
  const dir = f.order === 'asc' ? 'ASC' : 'DESC';
  const rows = (await query(`${BOOKING_SELECT} WHERE ${w} ORDER BY b.starts_at ${dir}, b.id LIMIT ${p.pageSize} OFFSET ${p.offset}`, params)).rows;
  return { total, page: p.page, pageSize: p.pageSize, items: rows.map(mapBooking) };
}

/** Visible to: owner, participants, admins/auditors, and managers of the booking's office. Everything else -> 404. */
export async function getBooking(user: AuthUser, id: string) {
  const row = (await query(`${BOOKING_SELECT} WHERE b.company_id = $1 AND b.id = $2`, [user.companyId, id])).rows[0];
  if (!row) throw notFound('Booking');
  const b = mapBooking(row);
  const privileged = user.role === 'admin' || user.role === 'auditor' || (await canManageOffice(pool, user, b.officeId));
  if (!privileged && b.user.id !== user.id && !b.participants.some((p) => p.id === user.id)) throw notFound('Booking');
  return b;
}

// ----------------------------------------------------------------- cancel
export async function cancelBooking(user: AuthUser, id: string, scope: 'single' | 'series', ctx: AuditCtx) {
  return withTx(async (c) => {
    const b = (await query(`SELECT id, office_id, user_id, status, ends_at, series_id FROM bookings WHERE company_id = $1 AND id = $2 FOR UPDATE`, [user.companyId, id], c)).rows[0];
    if (!b) throw notFound('Booking');
    const manager = await canManageOffice(c, user, b.office_id);
    if (b.user_id !== user.id && !manager) {
      // Participants/other colleagues should not learn the booking exists.
      throw notFound('Booking');
    }
    if (!['pending', 'confirmed'].includes(b.status)) throw conflict('not_cancellable', `A ${b.status} booking cannot be cancelled`);
    if (new Date(b.ends_at) <= new Date()) throw conflict('already_ended', 'This booking has already ended');

    let targets = [b.id as string];
    if (scope === 'series') {
      if (!b.series_id) throw unprocessable('not_a_series', 'This booking is not part of a recurring series');
      targets = (
        await query(
          `SELECT id FROM bookings WHERE company_id = $1 AND series_id = $2 AND status IN ('pending','confirmed') AND ends_at > now() ORDER BY id FOR UPDATE`,
          [user.companyId, b.series_id],
          c,
        )
      ).rows.map((r) => r.id);
    }
    await query(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = now(), cancelled_by = $3, updated_at = now()
        WHERE company_id = $1 AND id = ANY($2::uuid[])`,
      [user.companyId, targets, user.id],
      c,
    );
    await audit(c, { companyId: user.companyId, actorId: user.id, action: 'booking.cancelled', entityType: 'booking', entityId: id, metadata: { scope, cancelledIds: targets, onBehalfOf: b.user_id !== user.id ? b.user_id : undefined } }, ctx);
    const rows = (await query(`${BOOKING_SELECT} WHERE b.company_id = $1 AND b.id = ANY($2::uuid[]) ORDER BY b.starts_at`, [user.companyId, targets], c)).rows;
    return rows.map(mapBooking);
  });
}

// --------------------------------------------------------------- approvals
export async function listApprovals(user: AuthUser, status: string, p: Page, officeId?: string) {
  await expirePending(pool, { companyId: user.companyId });
  const where = ['b.company_id = $1', 'b.requires_approval'];
  const params: unknown[] = [user.companyId];
  if (user.role === 'site_manager') {
    params.push(await managedOfficeIds(pool, user));
    where.push(`b.office_id = ANY($${params.length}::uuid[])`);
  } else if (user.role !== 'admin' && user.role !== 'auditor') {
    throw forbidden('Only site managers, admins and auditors can view approval requests');
  }
  if (status !== 'all') {
    params.push(status);
    where.push(`b.status = $${params.length}::booking_status`);
  }
  if (officeId) {
    params.push(officeId);
    where.push(`b.office_id = $${params.length}`);
  }
  const w = where.join(' AND ');
  const total = (await query(`SELECT count(*) AS n FROM bookings b WHERE ${w}`, params)).rows[0].n as number;
  const rows = (await query(`${BOOKING_SELECT} WHERE ${w} ORDER BY b.expires_at ASC NULLS LAST, b.starts_at ASC LIMIT ${p.pageSize} OFFSET ${p.offset}`, params)).rows;
  return { total, page: p.page, pageSize: p.pageSize, items: rows.map(mapBooking) };
}

export async function decideBooking(
  user: AuthUser,
  bookingId: string,
  d: { decision: 'approved' | 'rejected'; reason?: string; applyToSeries?: boolean },
  ctx: AuditCtx,
) {
  const out = await withTx(async (c) => {
    const b = (await query(`SELECT id, office_id, user_id, status, requires_approval, expires_at, series_id FROM bookings WHERE company_id = $1 AND id = $2 FOR UPDATE`, [user.companyId, bookingId], c)).rows[0];
    if (!b) throw notFound('Booking');
    // Authorisation is decided on the server from the database role + office assignment - never from the client.
    if (!(await canManageOffice(c, user, b.office_id))) throw forbidden('Only a Site Manager assigned to this office, or an Admin, can decide this request');
    if (b.user_id === user.id) throw new AppError(403, 'self_approval_forbidden', 'You cannot decide your own request; another approver must do it');
    if (!b.requires_approval) throw conflict('approval_not_required', 'This booking does not require approval');

    let targets = [b];
    if (d.applyToSeries && b.series_id) {
      targets = (
        await query(
          `SELECT id, office_id, user_id, status, requires_approval, expires_at, series_id FROM bookings
            WHERE company_id = $1 AND series_id = $2 AND status = 'pending' ORDER BY id FOR UPDATE`,
          [user.companyId, b.series_id],
          c,
        )
      ).rows;
      if (!targets.some((t) => t.id === b.id)) targets.push(b);
    }

    const decided: string[] = [];
    let expiredHit = false;
    for (const t of targets) {
      if (t.status !== 'pending') {
        if (t.id === b.id) throw conflict('not_pending', `This request is already ${t.status}`);
        continue;
      }
      if (new Date(t.expires_at) <= new Date()) {
        expiredHit = expiredHit || t.id === b.id;
        continue; // swept to 'expired' below
      }
      await query(`UPDATE bookings SET status = $3, expires_at = NULL, updated_at = now() WHERE company_id = $1 AND id = $2`, [user.companyId, t.id, d.decision === 'approved' ? 'confirmed' : 'rejected'], c);
      await query(`INSERT INTO booking_approvals (company_id, booking_id, decided_by, decision, reason) VALUES ($1,$2,$3,$4,$5)`, [user.companyId, t.id, user.id, d.decision, d.reason ?? null], c);
      decided.push(t.id);
    }
    // Anything past its 24h window is expired (and recorded) instead of decided - then the outer code reports it.
    await expirePending(c, { companyId: user.companyId });
    if (decided.length) {
      await audit(c, { companyId: user.companyId, actorId: user.id, action: d.decision === 'approved' ? 'booking.approved' : 'booking.rejected', entityType: 'booking', entityId: bookingId, metadata: { decidedIds: decided, reason: d.reason ?? null, applyToSeries: !!d.applyToSeries } }, ctx);
    }
    const rows = decided.length ? (await query(`${BOOKING_SELECT} WHERE b.company_id = $1 AND b.id = ANY($2::uuid[]) ORDER BY b.starts_at`, [user.companyId, decided], c)).rows : [];
    return { expiredHit, bookings: rows.map(mapBooking) };
  });
  // Raised after COMMIT so the 'expired' transition above is persisted.
  if (out.expiredHit) throw new AppError(409, 'request_expired', 'This request was not decided within 24 hours and has expired');
  return out.bookings;
}

// -------------------------------------------------------------- background
export function startExpirySweeper(intervalSeconds: number, onError: (e: unknown) => void) {
  const t = setInterval(() => {
    expirePending(pool).catch(onError);
  }, intervalSeconds * 1000);
  t.unref();
  return () => clearInterval(t);
}

export type { Occurrence };
