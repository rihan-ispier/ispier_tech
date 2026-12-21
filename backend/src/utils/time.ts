import { DateTime, IANAZone } from 'luxon';

export const CLEANUP_GAP_MINUTES = 15;
export const MAX_RECURRENCE_DAYS = 84; // 12 weeks; the last occurrence must fall strictly before first + 84 days
export const MAX_BOOKING_MINUTES = 8 * 60;
export const MAX_ADVANCE_DAYS = 365;
export const WEEKLY_LIMIT_SECONDS = 10 * 3600;

export const isValidZone = (z: string) => IANAZone.isValidZone(z);

export interface Recurrence {
  frequency: 'daily' | 'weekly';
  /** Inclusive last local date (office time) on which an occurrence may start. */
  untilDate: string;
  /** Daily only: skip Saturdays and Sundays. */
  weekdaysOnly?: boolean;
}

export interface Occurrence {
  date: string; // office-local date, YYYY-MM-DD
  startsAt: Date;
  endsAt: Date;
}
export interface OccurrenceProblem {
  date: string;
  reason: 'nonexistent_local_time' | 'in_the_past' | 'too_far_ahead';
  message: string;
}

const hm = (t: string): [number, number] => {
  const [h, m] = t.split(':').map(Number);
  return [h!, m!];
};

/** Minutes between two HH:mm wall-clock strings on the same local day. */
export function localDurationMinutes(startTime: string, endTime: string): number {
  const [sh, sm] = hm(startTime);
  const [eh, em] = hm(endTime);
  return eh * 60 + em - (sh * 60 + sm);
}

/** Wall-clock -> UTC instant in `zone`. Returns null if that wall-clock time does not exist (DST spring-forward gap). */
export function localToInstant(date: string, time: string, zone: string): Date | null {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = hm(time);
  const dt = DateTime.fromObject({ year: y, month: mo, day: d, hour: h, minute: mi }, { zone });
  if (!dt.isValid) return null;
  // Luxon silently shifts non-existent times forward; detect that by round-tripping the wall clock.
  if (dt.hour !== h || dt.minute !== mi || dt.day !== d) return null;
  return dt.toJSDate();
}

/**
 * Expands a booking request into concrete UTC occurrences.
 * Each occurrence is computed from the *office-local wall-clock time* on its own calendar date,
 * so "every Monday 09:00 London" stays 09:00 local across BST/GMT changes (the UTC instant shifts by 1h).
 */
export function expandOccurrences(args: {
  zone: string;
  date: string;
  startTime: string;
  endTime: string;
  recurrence?: Recurrence;
  now?: Date;
}): { occurrences: Occurrence[]; problems: OccurrenceProblem[] } {
  const now = args.now ?? new Date();
  const dates = listDates(args.date, args.recurrence);
  const occurrences: Occurrence[] = [];
  const problems: OccurrenceProblem[] = [];
  const horizon = now.getTime() + MAX_ADVANCE_DAYS * 86_400_000;

  for (const date of dates) {
    const s = localToInstant(date, args.startTime, args.zone);
    const e = localToInstant(date, args.endTime, args.zone);
    if (!s || !e) {
      problems.push({
        date,
        reason: 'nonexistent_local_time',
        message: `${date} ${!s ? args.startTime : args.endTime} does not exist in ${args.zone} (daylight-saving change). Pick a different time.`,
      });
      continue;
    }
    if (s.getTime() <= now.getTime()) {
      problems.push({ date, reason: 'in_the_past', message: `${date} ${args.startTime} is in the past.` });
      continue;
    }
    if (s.getTime() > horizon) {
      problems.push({ date, reason: 'too_far_ahead', message: `${date} is more than ${MAX_ADVANCE_DAYS} days ahead.` });
      continue;
    }
    occurrences.push({ date, startsAt: s, endsAt: e });
  }
  return { occurrences, problems };
}

/** Calendar-date arithmetic done in UTC so it is never affected by any zone's DST. */
export function listDates(first: string, rec?: Recurrence): string[] {
  if (!rec) return [first];
  const start = DateTime.fromISO(first, { zone: 'utc' });
  const until = DateTime.fromISO(rec.untilDate, { zone: 'utc' });
  const step = rec.frequency === 'weekly' ? 7 : 1;
  const out: string[] = [];
  for (let d = start; d <= until; d = d.plus({ days: step })) {
    if (rec.frequency === 'daily' && rec.weekdaysOnly && d.weekday > 5) continue;
    out.push(d.toISODate()!);
  }
  return out;
}

/** True if the recurrence window (first date -> untilDate) fits in 12 weeks. */
export function recurrenceWithinLimit(first: string, untilDate: string): boolean {
  const a = DateTime.fromISO(first, { zone: 'utc' });
  const b = DateTime.fromISO(untilDate, { zone: 'utc' });
  return b >= a && b.diff(a, 'days').days < MAX_RECURRENCE_DAYS;
}

/** Monday 00:00 (office local) of the ISO week containing `instant`, and the next Monday 00:00. */
export function weekBounds(instant: Date, zone: string): { start: Date; end: Date } {
  const start = DateTime.fromJSDate(instant, { zone }).startOf('week');
  return { start: start.toJSDate(), end: start.plus({ weeks: 1 }).toJSDate() };
}
