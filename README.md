# Spaces — Enterprise Room & Equipment Booking Platform

Multi-tenant web app for booking rooms and equipment across offices (Bengaluru, London, New York, or any IANA timezone).

* **Backend:** Node 22, Express 5, TypeScript, PostgreSQL 16 (raw parameterised SQL via `pg`), Zod, JWT + bcrypt
* **Frontend:** React 19, TypeScript, Tailwind CSS 4, React Query, Vite
* **Tests:** Vitest + Supertest against a **real PostgreSQL** database (no mocked DB)

## 1. What was found in the uploaded ZIP

Every backend file (15) was a **0-byte stub** and the frontend was the untouched Vite starter. There was no existing logic to preserve, so the project was built on the existing folder layout (`config/ middlewares/ routes/ services/ utils/`), converted to TypeScript.

## 2. Key technical decisions

| Concern | Decision | Why |
|---|---|---|
| Double-booking | `EXCLUDE USING gist (room_id WITH =, booking_hold(starts_at, ends_at) WITH &&)` (and the same for equipment), only for `pending`/`confirmed` rows | The **database** refuses overlaps, so no application bug or race can create one. |
| 15-minute cleanup gap | `booking_hold(s, e) = tstzrange(s, e + 15 min)` is what the constraint compares | Padding every range makes the gap symmetric (before *and* after) with no extra logic. |
| Race handling | Per-resource `pg_advisory_xact_lock` + transaction; `withTx` retries `40P01/40001` | Without the lock, two concurrent inserts of *different but overlapping* ranges can deadlock (found and fixed by the stress test). The constraint remains the backstop. |
| Weekly quota | Per-(user, office) advisory lock, then sum of live bookings in the office-local ISO week (Mon–Sun) | Two concurrent requests can't both read "9h used". Counts `pending` + `confirmed`; expired pendings don't count. |
| Tenant isolation | Every query is scoped by `company_id` from the authenticated user; foreign ids return **404**. **Plus** composite FKs `(company_id, …)` on every child table | Application scoping *and* a database backstop: even raw SQL can't link tenant A's booking to tenant B's room/user. |
| Immediate role changes | Access token carries **no role**; role/active flag are read from the DB on every request | Promotion, demotion and deactivation apply on the next request, without re-login. |
| Sessions | 15-min access JWT (memory only on the client) + opaque 14-day refresh token in an `httpOnly` cookie, stored as SHA-256, **rotated on every use**, reuse ⇒ whole family revoked | Limits XSS and token-theft impact. `Origin` allow-list guards the cookie endpoints against CSRF. |
| Timezones / DST | Clients send office-local `date` + `HH:mm`; the server converts per occurrence with Luxon | "Every Monday 09:00 London" stays 09:00 local across BST/GMT; the UTC instant shifts. Times that don't exist (spring-forward gap) are rejected, naming the date. |
| Recurrence | Daily/weekly; window must end `< first + 84 days` (12 weekly occurrences max); **all-or-nothing** | A partially created series is worse than a clear error listing the conflicting dates. |
| Approvals | `pending` holds the slot; `expires_at = created + 24h`; expiry is enforced **lazily** (every booking/list/approve call) **and** by a background sweeper; each decision (including system expiry) is a `booking_approvals` row | Expiry never depends on a timer having fired. |
| Restricted equipment | `CHECK (type NOT IN ('3d_printer','cleanroom') OR requires_approval)` | Can't be switched off, even by direct SQL. |
| Audit log | Written in the **same transaction** as the change; table has a trigger that rejects UPDATE/DELETE | Atomic and append-only. |
| ORM | Plain SQL (`pg`), not Prisma | Prisma can't express exclusion constraints or advisory locks; all values are bound parameters. |

### Rules I had to interpret (please confirm)

* **Weekly 10 h limit applies to the `member` role only** (spec says "Members"). Team Leads, Site Managers and Admins are exempt. Quota is per office, per ISO week in that office's local time.
* **Site Managers are scoped to offices** they're assigned to (extra table `office_managers`; Admins are implicitly assigned everywhere).
* **Nobody can approve their own request** (not even an Admin) — a second approver is required.
* **Auditor** is read-only on all business data (every non-GET is blocked server-side); they can still change their own password/name.
* A booking must start and end on the same local day, last 15 min–8 h, start on a 15-minute boundary, and be at most 365 days ahead.
* Email addresses are globally unique, so login needs no company selector. New companies sign up via `/signup`; admins add users afterwards.

## 3. Layout

```
backend/   migrations/001_init.sql   src/{config,db,middlewares,routes,services,utils}   tests/
frontend/  src/{auth,components,lib,pages}
docker-compose.yml  render.yaml  .github/workflows/ci.yml  frontend/vercel.json
```

## 4. Run locally

Prerequisites: Node ≥ 20, PostgreSQL ≥ 13 with the `btree_gist` extension (part of `postgresql-contrib`; available on Supabase and Neon).

```bash
# 1. database
createdb booking_dev            # or any Postgres; set DATABASE_URL accordingly

# 2. backend
cd backend
cp .env.example .env            # set DATABASE_URL and JWT_ACCESS_SECRET (>= 32 chars)
npm ci
npm run migrate                 # applies migrations/*.sql (idempotent, advisory-locked)
npm run dev                     # http://localhost:4000   (GET /health)

# 3. frontend (new terminal)
cd frontend && npm ci && npm run dev    # http://localhost:5173  (proxies /api -> :4000)
```

Open http://localhost:5173/signup, create your workspace (you become Admin), then under **Resources** add offices (e.g. `Asia/Kolkata`, `Europe/London`, `America/New_York`), rooms and equipment. No demo data is created.

### Environment variables (backend)

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | – (required) | Neon/Supabase: use the connection string with `sslmode=require` |
| `DATABASE_SSL` | `false` | `true` for hosted Postgres |
| `DB_POOL_MAX` | `20` | |
| `JWT_ACCESS_SECRET` | – (required, ≥32 chars) | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Startup refuses the placeholder in production. |
| `ACCESS_TOKEN_TTL_MINUTES` / `REFRESH_TOKEN_TTL_DAYS` | `15` / `14` | |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated exact origins (also used by the CSRF origin check) |
| `COOKIE_SAMESITE` | `strict` | `none` only for cross-site deployments (forces `Secure`) |
| `COOKIE_SECURE` | `true` in production | |
| `TRUST_PROXY` | `0` | Set to `1` behind one reverse proxy so rate limits see client IPs |
| `BCRYPT_COST` | `12` | |
| `EXPIRY_SWEEP_INTERVAL_SECONDS` | `60` | |

Frontend: optional `VITE_API_URL` (see `frontend/.env.example`). Default is same-origin `/api/v1`, which is the recommended setup.

## 5. Tests

```bash
cd backend && npm test          # needs a local Postgres reachable as postgres://app:app@localhost:5432
```

Override with `TEST_DATABASE_URL` / `TEST_ADMIN_DATABASE_URL`. Each run **drops and recreates** `booking_test` (the name must contain "test") and applies the real migrations.

| Requirement | File |
|---|---|
| 1 Authentication & authorization | `auth.test.ts`, `rbac.test.ts` |
| 2 Cross-company isolation (API **and** raw-SQL FK backstop) | `tenant.test.ts` |
| 3 Role changes take effect immediately | `rbac.test.ts` |
| 4 Booking conflicts | `bookings.test.ts` |
| 5 15-minute gaps (API, equipment, and minute-exact at DB level) | `bookings.test.ts` |
| 6 Recurring bookings, 12-week limit, DST (London & New York), gap-time rejection | `bookings.test.ts`, `time.test.ts` |
| 7 Approval expiry | `approvals.test.ts` |
| 8 Weekly limits incl. concurrent requests | `quota.test.ts` |
| 9 Unauthorized approvals | `rbac.test.ts` |
| **Critical: 50 users, same room, same time** | `concurrency.test.ts` |

The critical test runs the scenario four ways against real PostgreSQL: through the HTTP API (exactly **1×201 and 49×409**, one row, zero overlaps); raw SQL from 50 separate connections with no application code (exactly one commit); 50 attempts through a pool of only 10 connections (no pool deadlock); and 50 users fighting over *overlapping* slots (no overlap or gap violation in the result).

## 6. API summary (`/api/v1`, JSON, Bearer access token)

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register` `login` `refresh` `logout` |
| Profile | `GET/PATCH /me`, `POST /me/password` |
| Users (admin; auditor read) | `GET/POST /users`, `PATCH /users/:id`, `POST /users/:id/password`, `GET /users/directory` |
| Offices | `GET /offices`, `POST/PATCH/DELETE` (admin), `PUT /offices/:id/managers` |
| Rooms / Equipment | `GET`, `POST`, `PATCH /:id`, `DELETE /:id` (admin or assigned site manager) |
| Availability | `GET /availability?officeId&from&days&type`, `GET /availability/check`, `GET /bookings/usage` |
| Bookings | `POST /bookings` (single or `recurrence`), `GET /bookings?scope=mine|all`, `GET /bookings/:id`, `POST /bookings/:id/cancel {scope}` |
| Approvals | `GET /approvals?status`, `POST /approvals/:id/decision` |
| Audit | `GET /audit-logs` (admin, auditor) |

Errors: `{ "error": { "code", "message", "details?" } }` with 400 validation, 401 unauthenticated, 403 forbidden, 404 not found (also for other tenants' ids), 409 conflict, 422 business-rule violation, 429 rate limit.

## 7. Deploy

* **Docker (local prod-like):** `cp .env.example .env` → fill both values → `docker compose up --build` → http://localhost:8080 (nginx serves the SPA and proxies `/api` to the API, so cookies are same-origin).
* **Hosted:** Postgres on **Neon** or **Supabase** (both support `btree_gist`); API on **Render** (`render.yaml`, Docker; set `DATABASE_URL`, `CORS_ORIGINS`); frontend on **Vercel** (`frontend/vercel.json` rewrites `/api/*` to your API host — replace the placeholder — which keeps everything same-origin). Migrations run automatically on API start (`node dist/db/migrate.js`) or manually with `npm run migrate:prod`.
* Behind HTTPS keep `COOKIE_SECURE` at its production default.

## 8. Known limitations — not implemented or not verified

* **The UI has not been exercised in a real browser** (none was available in my environment). It type-checks, lints (0 errors), builds, and I verified the full session flow (register → httpOnly cookie → refresh → authenticated calls) through the Vite proxy with curl. There are no automated UI tests; expect to find cosmetic/UX bugs on first real use.
* **Docker, docker-compose, GitHub Actions, Render and Vercel configs were written but never executed.**  Neon/Supabase were not tested directly (only local PostgreSQL 16).
* Rate-limit counters are in-memory per instance; with several API instances, use a shared store (e.g. Redis).
* No email flows (invites, password reset by email), no MFA, no SSO. Admins create users and set temporary passwords.
* Row-Level Security is not used (isolation relies on scoped queries + composite FKs).
* The 10-hour weekly limit exemption for non-member roles is my reading of the spec (see §2).
* Registering with an existing email returns 409 (reveals that the email is registered); login responses do not.
* No `Pending`→`Confirmed` re-check of weekly quota at approval time (pending requests already count toward it).
