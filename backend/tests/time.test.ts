import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import { expandOccurrences, listDates, localToInstant, recurrenceWithinLimit, weekBounds } from '../src/utils/time.js';
import { nextDstTransition } from './helpers.js';

const FIXED_NOW = new Date('2027-01-01T00:00:00Z'); // keeps fixed 2027 dates inside the 365-day booking horizon

describe('timezone & recurrence logic (pure)', () => {
  it('converts office-local wall-clock time to the right UTC instant for all three offices', () => {
    // Fixed winter date: Kolkata UTC+5:30, London UTC+0, New York UTC-5
    expect(localToInstant('2027-01-12', '09:00', 'Asia/Kolkata')!.toISOString()).toBe('2027-01-12T03:30:00.000Z');
    expect(localToInstant('2027-01-12', '09:00', 'Europe/London')!.toISOString()).toBe('2027-01-12T09:00:00.000Z');
    expect(localToInstant('2027-01-12', '09:00', 'America/New_York')!.toISOString()).toBe('2027-01-12T14:00:00.000Z');
    // Fixed summer date: London BST UTC+1, New York EDT UTC-4
    expect(localToInstant('2027-07-13', '09:00', 'Europe/London')!.toISOString()).toBe('2027-07-13T08:00:00.000Z');
    expect(localToInstant('2027-07-13', '09:00', 'America/New_York')!.toISOString()).toBe('2027-07-13T13:00:00.000Z');
  });

  it('detects wall-clock times that do not exist (spring-forward gap)', () => {
    expect(localToInstant('2027-03-14', '02:30', 'America/New_York')).toBeNull();
    expect(localToInstant('2027-03-28', '01:30', 'Europe/London')).toBeNull();
    expect(localToInstant('2027-03-14', '03:30', 'America/New_York')).not.toBeNull();
  });

  it.each(['Europe/London', 'America/New_York'])('weekly series keeps 09:00 local across the %s DST change (UTC instant shifts)', (zone) => {
    const t = nextDstTransition(zone, 10);
    const first = DateTime.fromISO(t.date, { zone: 'utc' }).minus({ days: 14 }).toISODate()!;
    const { occurrences, problems } = expandOccurrences({
      zone, date: first, startTime: '09:00', endTime: '10:00',
      recurrence: { frequency: 'weekly', untilDate: DateTime.fromISO(first, { zone: 'utc' }).plus({ weeks: 5 }).toISODate()! },
    });
    expect(problems).toEqual([]);
    expect(occurrences).toHaveLength(6);
    for (const o of occurrences) {
      const local = DateTime.fromJSDate(o.startsAt, { zone });
      expect(local.toFormat('HH:mm')).toBe('09:00'); // wall clock never drifts
      expect(DateTime.fromJSDate(o.endsAt, { zone }).toFormat('HH:mm')).toBe('10:00');
    }
    const offsets = new Set(occurrences.map((o) => DateTime.fromJSDate(o.startsAt, { zone }).offset));
    expect(offsets.size).toBe(2); // series straddles the DST change
    const utcHours = new Set(occurrences.map((o) => o.startsAt.getUTCHours()));
    expect(utcHours.size).toBe(2); // so the UTC hour differs before/after
  });

  it('Asia/Kolkata has no DST: UTC hour is constant for the whole series', () => {
    const { occurrences } = expandOccurrences({ zone: 'Asia/Kolkata', date: '2027-02-01', startTime: '10:00', endTime: '11:00', recurrence: { frequency: 'daily', untilDate: '2027-04-20' }, now: FIXED_NOW });
    expect(new Set(occurrences.map((o) => o.startsAt.getUTCHours() * 60 + o.startsAt.getUTCMinutes())).size).toBe(1);
  });

  it('flags only the occurrence that lands in the spring-forward gap', () => {
    const { occurrences, problems } = expandOccurrences({
      zone: 'America/New_York', date: '2027-03-13', startTime: '02:30', endTime: '03:30',
      recurrence: { frequency: 'daily', untilDate: '2027-03-15' }, now: FIXED_NOW,
    });
    expect(problems.map((p) => p.date)).toEqual(['2027-03-14']);
    expect(problems[0]!.reason).toBe('nonexistent_local_time');
    expect(occurrences.map((o) => o.date)).toEqual(['2027-03-13', '2027-03-15']);
  });

  it('12 weekly occurrences (first + 77 days) fit inside the 12-week window', () => {
    expect(recurrenceWithinLimit('2027-01-04', '2027-03-22')).toBe(true);
    expect(listDates('2027-01-04', { frequency: 'weekly', untilDate: '2027-03-22' })).toHaveLength(12);
    expect(listDates('2027-01-04', { frequency: 'weekly', untilDate: '2027-03-29' })).toHaveLength(13);
  });
  it('rejects windows of 84 days or more', () => {
    expect(recurrenceWithinLimit('2027-01-04', '2027-03-28')).toBe(true); // +83
    expect(recurrenceWithinLimit('2027-01-04', '2027-03-29')).toBe(false); // +84
    expect(recurrenceWithinLimit('2027-01-04', '2027-01-03')).toBe(false); // before start
  });

  it('weekdaysOnly skips Saturdays and Sundays', () => {
    const d = listDates('2027-01-04', { frequency: 'daily', untilDate: '2027-01-17', weekdaysOnly: true });
    expect(d).toHaveLength(10);
    expect(d).not.toContain('2027-01-09');
  });

  it('week bounds are Monday-to-Monday in office-local time', () => {
    const { start, end } = weekBounds(new Date('2027-01-13T12:00:00Z'), 'America/New_York'); // a Wednesday
    expect(DateTime.fromJSDate(start, { zone: 'America/New_York' }).toFormat('cccc HH:mm')).toBe('Monday 00:00');
    expect(end.getTime() - start.getTime()).toBe(7 * 86400_000);
  });
});
