# Security Review — Ispier (Enterprise Room & Equipment Booking Platform)

## Scope & Method
- **Scope**: Express/TypeScript backend (`backend/`), React/Vite frontend (`frontend/`), PostgreSQL schema & migrations (`backend/migrations/`), deployment configs, and production dependencies.
- **Method**: Static code review, Graphify architecture/call-path analysis, dependency vulnerability audit (`npm audit --omit=dev`), and migration hardening.

---

## Findings Table

| ID | Severity | Endpoint / File | How to Reproduce | Impact | Fix / Recommendation | Status |
|---|---|---|---|---|---|---|
| SEC-01 | **High** | Supabase `public` schema (`001_init.sql`–`003_join_codes.sql`) | Query Supabase PostgREST/GraphQL Data API using the public `anon` key against `public.*` tables without RLS enabled. | Exposed tables could be read or modified via Supabase's Data API if enabled. | Created [004_lock_down_data_api.sql](file:///f:/enterprise_booking_platform/backend/migrations/004_lock_down_data_api.sql) to enable RLS on all 12 tables with zero policies and revoke all privileges + default privileges from `anon` and `authenticated`. Also disable Data API in Supabase Dashboard → **Project Settings → API → Data API**. | **Fixed (migration ready; awaiting approval to apply)** |
| SEC-02 | **Medium** | `frontend/nginx.conf`, `frontend/vercel.json` | Inspect HTTP response headers on the static frontend host. | Missing strict `Content-Security-Policy` (CSP) header. | Add `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' <API_ORIGIN>; frame-ancestors 'none';` | **Recommended (awaiting approval)** |
| SEC-03 | **Low** | `backend/src/middlewares/security.ts` (`makeLimiters`) | Deploy multiple backend instances behind a load balancer. | In-memory rate-limit counters are per-process, multiplying effective brute-force allowance by instance count. | Use a shared Redis store (e.g. `rate-limit-redis`) when scaling beyond 1 instance. | **Documented** |
| SEC-04 | **Low** | `backend/src/middlewares/security.ts` (`originGuard`) | Send `POST /api/v1/auth/refresh` without an `Origin` header. | Browsers always send `Origin` on cross-origin POSTs, so CSRF is blocked; non-browser clients without `Origin` are allowed. | Keep current behavior for non-browser clients, or require `Origin` in production if only browser clients are supported. | **Documented** |

---

## What Was Verified and Held Up
- **JWT & Session Security** (`backend/src/middlewares/auth.ts`, `auth.service.ts`):
  - `HS256` algorithm pinned, `issuer` (`booking-api`) and `audience` (`booking-web`) verified, short-lived access tokens, and **no role claim** in the JWT — `authenticate` queries `users` on every request so role changes and deactivations take effect immediately.
  - Refresh tokens use rotation, reuse detection, `httpOnly`, `SameSite`, and `secure` in production.
- **Password & Enumeration Protection**:
  - `bcrypt` with 72-byte max length enforcement, `DUMMY_HASH` comparison on unknown emails to equalize timing, and generic `Invalid email or password` / `Invalid company join code` responses.
- **Access Control & Tenant Isolation**:
  - `auditorReadOnly` blocks all non-GET/HEAD/OPTIONS requests for Auditors.
  - `POST /auth/join` uses `joinRoleSchema` excluding `admin` and computes `grantedRole` / `requestedRole` on the server.
  - Composite foreign keys (`company_id, id`) enforce tenant isolation at the PostgreSQL level.
- **SQL Injection & Concurrency**:
  - All database queries use parameterized `$1, $2, ...` placeholders.
  - Double-booking is prevented by PostgreSQL `btree_gist` `EXCLUDE` constraints using `booking_hold(starts_at, ends_at)`.
- **Dependencies**:
  - `npm audit --omit=dev` returned **0 vulnerabilities** in both `backend/` and `frontend/`.

---

## Not Verified in This Environment
- Live runtime attacks and `cd backend && npm test` (local PostgreSQL is not running on `localhost:5432` in this environment).
- Automated `gitleaks` / `trufflehog` git-history secret scan.
