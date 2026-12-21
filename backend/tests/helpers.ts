import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DateTime } from 'luxon';
import { createApp } from '../src/app.js';
import { pool, query } from '../src/db/pool.js';
import { signAccessToken } from '../src/middlewares/auth.js';
import type { Role } from '../src/services/permissions.js';

export const app = createApp();
export const api = request(app);
export const PW = 'Sup3rSecret!pass';

export const uniq = (p = 'x') => `${p}-${randomUUID().slice(0, 8)}`;
export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

const fastHash = bcrypt.hashSync(PW, 4);

export interface TestUser {
  id: string;
  email: string;
  token: string;
  role: Role;
}

/** Registers a brand-new company through the public API (so the first admin is real). */
export async function newCompany(label = 'Co') {
  const email = `${uniq('admin')}@example.com`;
  const res = await api.post('/api/v1/auth/register').send({ companyName: `${label} ${uniq()}`, name: 'Admin One', email, password: PW });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  const admin: TestUser = { id: res.body.user.id, email, token: res.body.accessToken, role: 'admin' };
  return { companyId: res.body.user.companyId as string, admin };
}

/** Inserts a user directly (fast, pre-hashed) and mints a valid access token. */
export async function addUser(companyId: string, role: Role, label: string = role): Promise<TestUser> {
  const email = `${uniq(label)}@example.com`;
  const r = await query(
    `INSERT INTO users (company_id, email, name, password_hash, role) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [companyId, email, `${label} user`, fastHash, role],
  );
  return { id: r.rows[0].id, email, role, token: signAccessToken(r.rows[0].id, companyId) };
}

export async function addUsers(companyId: string, role: Role, n: number): Promise<TestUser[]> {
  const rows: TestUser[] = [];
  const emails: string[] = [];
  for (let i = 0; i < n; i++) emails.push(`${uniq('bulk')}@example.com`);
  const r = await pool.query(
    `INSERT INTO users (company_id, email, name, password_hash, role)
     SELECT $1, e, 'Bulk ' || e, $3, $4::user_role FROM unnest($2::text[]) AS e RETURNING id, email`,
    [companyId, emails, fastHash, role],
  );
  for (const x of r.rows) rows.push({ id: x.id, email: x.email, role, token: signAccessToken(x.id, companyId) });
  return rows;
}

export async function setup(admin: TestUser, tz = 'Europe/London') {
  const office = (await api.post('/api/v1/offices').set(bearer(admin.token)).send({ name: uniq('Office'), city: 'City', timezone: tz })).body;
  const room = (await api.post('/api/v1/rooms').set(bearer(admin.token)).send({ officeId: office.id, name: uniq('Room'), capacity: 10 })).body;
  return { office, room };
}

export async function addRoom(admin: TestUser, officeId: string, capacity = 10) {
  return (await api.post('/api/v1/rooms').set(bearer(admin.token)).send({ officeId, name: uniq('Room'), capacity })).body;
}
export async function addEquipment(admin: TestUser, officeId: string, type = '3d_printer', requiresApproval?: boolean) {
  const res = await api.post('/api/v1/equipment').set(bearer(admin.token)).send({ officeId, name: uniq('Eq'), type, requiresApproval });
  if (res.status !== 201) throw new Error(`equipment: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}

/** Next office-local calendar date (YYYY-MM-DD) with the given ISO weekday (1=Mon..7=Sun), at least `minDays` ahead. */
export function nextDate(zone: string, isoWeekday = 1, minDays = 3): string {
  let d = DateTime.now().setZone(zone).plus({ days: minDays }).startOf('day');
  while (d.weekday !== isoWeekday) d = d.plus({ days: 1 });
  return d.toISODate()!;
}
export const addDays = (date: string, n: number) => DateTime.fromISO(date, { zone: 'utc' }).plus({ days: n }).toISODate()!;

export function book(token: string, body: Record<string, unknown>) {
  return api.post('/api/v1/bookings').set(bearer(token)).send(body);
}
export function roomBody(officeId: string, roomId: string, date: string, startTime: string, endTime: string, extra: Record<string, unknown> = {}) {
  return { officeId, roomId, title: 'Test meeting', date, startTime, endTime, ...extra };
}

/**
 * The next daylight-saving transition at least `afterDays` ahead. `date` is the office-local calendar day ON which the
 * clocks change. `forwardOnly` skips autumn changes so callers can target the spring-forward gap deterministically.
 */
export function nextDstTransition(zone: string, afterDays = 10, forwardOnly = false): { date: string; before: number; after: number } {
  let day = DateTime.now().setZone(zone).plus({ days: afterDays }).startOf('day');
  for (let i = 0; i < 800; i++) {
    const next = day.plus({ days: 1 });
    // offsets at consecutive local midnights differ => the change happened during `day`
    if (next.offset !== day.offset && (!forwardOnly || next.offset > day.offset)) {
      return { date: day.toISODate()!, before: day.offset, after: next.offset };
    }
    day = next;
  }
  throw new Error(`no DST transition found for ${zone}`);
}

export const q = query;
export { pool };
