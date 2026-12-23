# Graph Report - enterprise_booking_platform  (2026-12-23)

## Corpus Check
- 80 files · ~43,052 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 8, .example 2, .conf 1)

## Summary
- 702 nodes · 2133 edges · 29 communities (22 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `61ea4b50`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BookingCalendar.tsx
- query
- frontend/package.json
- helpers.ts
- schemas.ts
- @types/pg@^8.23.1
- backend
- compilerOptions
- compilerOptions
- dependencies
- compilerOptions
- devDependencies
- services
- env.ts
- Graphify (AI Context Management)
- @types/supertest@^7.2.1
- backend/package.json
- theme.tsx
- env.ts
- scripts
- app.ts
- .oxlintrc.json
- frontend/tsconfig.json
- auth.routes.ts
- jsonwebtoken
- tsx@^4.23.16
- vercel.json
- makeLimiters

## God Nodes (most connected - your core abstractions)
1. `query()` - 71 edges
2. `apiRouter()` - 49 edges
3. `Button()` - 35 edges
4. `withTx()` - 33 edges
5. `audit()` - 33 edges
6. `useAuth()` - 33 edges
7. `Card()` - 26 edges
8. `notFound()` - 25 edges
9. `Loading()` - 25 edges
10. `useToast()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `What Was Verified and Held Up` --references--> `auditorReadOnly()`  [INFERRED]
  docs/SECURITY_REVIEW.md → backend/src/middlewares/auth.ts
- `Findings Table` --references--> `makeLimiters()`  [INFERRED]
  docs/SECURITY_REVIEW.md → backend/src/middlewares/security.ts
- `Findings Table` --references--> `originGuard()`  [INFERRED]
  docs/SECURITY_REVIEW.md → backend/src/middlewares/security.ts
- `TestUser` --references--> `Role`  [EXTRACTED]
  backend/tests/helpers.ts → backend/src/services/permissions.ts
- `createApp()` --indirect_call--> `errorHandler()`  [INFERRED]
  backend/src/app.ts → backend/src/middlewares/error.ts

## Import Cycles
- None detected.

## Communities (29 total, 7 thin omitted)

### Community 0 - "BookingCalendar.tsx"
Cohesion: 0.05
Nodes (143): App(), Guard(), AuthProvider(), AuthState, Ctx, useAuth(), Ctx, OfficeProvider() (+135 more)

### Community 1 - "query"
Cohesion: 0.06
Nodes (122): Db, isPgError(), query(), withTx(), main(), OFFICES, OfficeSeed, seedResourcesForCompany() (+114 more)

### Community 2 - "frontend/package.json"
Cohesion: 0.06
Nodes (48): dependencies, @fontsource/inter@^5.3.2, lucide-react@^1.95.0, luxon@^3.7.2, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8, @tanstack/react-query@^5.108.9 (+40 more)

### Community 3 - "helpers.ts"
Cohesion: 0.17
Nodes (36): parseDatabaseUrl(), pool, RETRYABLE, sanitizeDatabaseUrl(), signAccessToken(), world(), decide(), req() (+28 more)

### Community 4 - "schemas.ts"
Cohesion: 0.05
Nodes (37): approvalsQuery, auditQuery, availabilityQuery, cancelBody, changePasswordBody, checkQuery, createBookingBody, createUserBody (+29 more)

### Community 6 - "backend"
Cohesion: 0.08
Nodes (28): defaults, runs-on, services, steps, run, POSTGRES_DB, POSTGRES_PASSWORD, POSTGRES_USER (+20 more)

### Community 7 - "compilerOptions"
Cohesion: 0.09
Nodes (21): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+13 more)

### Community 8 - "compilerOptions"
Cohesion: 0.10
Nodes (18): compilerOptions, outDir, rootDir, extends, include, compilerOptions, esModuleInterop, module (+10 more)

### Community 9 - "dependencies"
Cohesion: 0.12
Nodes (17): dependencies, bcrypt@^6.0.0, cookie-parser@^1.4.7, cors@^2.8.6, dotenv@^18.0.10, express@^5.3.0, express-rate-limit@^8.7.6, helmet@^9.0.0 (+9 more)

### Community 10 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 11 - "devDependencies"
Cohesion: 0.13
Nodes (15): devDependencies, supertest@^7.3.2, @types/cookie-parser@^1.4.10, @types/cors@^2.8.19, @types/express@^5.0.6, @types/luxon@^3.7.6, @types/node@^26.6.12, typescript@^7.1.2 (+7 more)

### Community 12 - "services"
Cohesion: 0.15
Nodes (12): key, sync, value, services, buildCommand, envVars, healthCheckPath, name (+4 more)

### Community 13 - "env.ts"
Cohesion: 0.13
Nodes (13): zod@^4.6.7, bool, dbTarget, Env, parsed, schema, __dirname, migrationsDir (+5 more)

### Community 14 - "Graphify (AI Context Management)"
Cohesion: 0.33
Nodes (5): Exclusions, Graphify (AI Context Management), Installation, Querying the Graph, Rebuild & Update

### Community 16 - "backend/package.json"
Cohesion: 0.18
Nodes (10): @types/bcrypt@^6.0.0, @types/jsonwebtoken@^9.0.10, engines, node, name, private, type, version (+2 more)

### Community 17 - "theme.tsx"
Cohesion: 0.50
Nodes (4): readTheme(), Theme, ThemeCtx, ThemeProvider()

### Community 18 - "env.ts"
Cohesion: 0.24
Nodes (8): app, formatDbError(), server, shutdown(), stopSweeper, Level, logger, order

### Community 19 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, check:db, dev, migrate, migrate:prod, start, test (+1 more)

### Community 20 - "app.ts"
Cohesion: 0.29
Nodes (9): createApp(), env, errorHandler(), notFoundHandler(), defaultRateLimits, limitedResponse, makeLimiters(), RateLimitOptions (+1 more)

### Community 21 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 23 - "auth.routes.ts"
Cohesion: 0.24
Nodes (11): originGuard(), authRouter(), clearRefreshCookie(), REFRESH_COOKIE, sessionBody(), setRefreshCookie(), joinBody, loginBody (+3 more)

### Community 30 - "makeLimiters"
Cohesion: 0.33
Nodes (5): Findings Table, Not Verified in This Environment, Scope & Method, Security Review — Ispier (Enterprise Room & Equipment Booking Platform), What Was Verified and Held Up

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `query()` connect `query` to `helpers.ts`, `env.ts`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Should `BookingCalendar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.052687529067836025 - nodes in this community are weakly interconnected._
- **Why does `react` connect `BookingCalendar.tsx` to `frontend/package.json`, `theme.tsx`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `query` be split into smaller, more focused modules?**
  _Cohesion score 0.058012410125086185 - nodes in this community are weakly interconnected._
- **Why does `@tanstack/react-query` connect `BookingCalendar.tsx` to `frontend/package.json`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05551020408163265 - nodes in this community are weakly interconnected._
- **Should `schemas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05263157894736842 - nodes in this community are weakly interconnected._