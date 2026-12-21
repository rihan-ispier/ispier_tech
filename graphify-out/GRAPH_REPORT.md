# Graph Report - enterprise_booking_platform  (2026-12-21)

## Corpus Check
- 71 files · ~35,817 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 8, .example 1, .conf 1)

## Summary
- 674 nodes · 1972 edges · 29 communities (22 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 14 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- BookingCalendar.tsx
- query
- frontend/package.json
- helpers.ts
- schemas.ts
- environment
- backend
- compilerOptions
- compilerOptions
- dependencies
- compilerOptions
- devDependencies
- services
- app.ts
- auth.routes.ts
- Spaces — Enterprise Room & Equipment Booking Platform
- backend/package.json
- server.ts
- migrate.ts
- scripts
- env.ts
- .oxlintrc.json
- frontend/tsconfig.json
- jsonwebtoken
- tsx@^4.23.16
- @types/cookie-parser@^1.4.10
- @types/node@^26.6.12
- vercel.json

## God Nodes (most connected - your core abstractions)
1. `query()` - 61 edges
2. `apiRouter()` - 45 edges
3. `useAuth()` - 32 edges
4. `Button()` - 31 edges
5. `audit()` - 29 edges
6. `withTx()` - 28 edges
7. `Loading()` - 24 edges
8. `notFound()` - 23 edges
9. `Card()` - 23 edges
10. `conflict()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `2. Key technical decisions` --references--> `withTx()`  [INFERRED]
  README.md → backend/src/db/pool.ts
- `createApp()` --indirect_call--> `errorHandler()`  [INFERRED]
  backend/src/app.ts → backend/src/middlewares/error.ts
- `createApp()` --indirect_call--> `notFoundHandler()`  [INFERRED]
  backend/src/app.ts → backend/src/middlewares/error.ts
- `createApp()` --calls--> `apiRouter()`  [EXTRACTED]
  backend/src/app.ts → backend/src/routes/api.routes.ts
- `createApp()` --calls--> `authRouter()`  [EXTRACTED]
  backend/src/app.ts → backend/src/routes/auth.routes.ts

## Import Cycles
- None detected.

## Communities (29 total, 7 thin omitted)

### Community 0 - "BookingCalendar.tsx"
Cohesion: 0.06
Nodes (122): App(), Guard(), AuthProvider(), AuthState, Ctx, useAuth(), Ctx, OfficeProvider() (+114 more)

### Community 1 - "query"
Cohesion: 0.06
Nodes (113): Db, isPgError(), query(), withTx(), auditorReadOnly(), authenticate, Express, Request (+105 more)

### Community 2 - "frontend/package.json"
Cohesion: 0.06
Nodes (44): dependencies, luxon@^3.7.2, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8, @tanstack/react-query@^5.108.9, devDependencies, oxlint@^1.97.0 (+36 more)

### Community 3 - "helpers.ts"
Cohesion: 0.21
Nodes (31): pool, RETRYABLE, world(), decide(), req(), world(), world(), addDays() (+23 more)

### Community 4 - "schemas.ts"
Cohesion: 0.06
Nodes (34): approvalsQuery, auditQuery, availabilityQuery, cancelBody, changePasswordBody, checkQuery, createBookingBody, createUserBody (+26 more)

### Community 5 - "environment"
Cohesion: 0.06
Nodes (33): build, depends_on, environment, condition, environment, healthcheck, image, volumes (+25 more)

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
Nodes (15): devDependencies, supertest@^7.3.2, @types/bcrypt@^6.0.0, @types/cors@^2.8.19, @types/express@^5.0.6, @types/jsonwebtoken@^9.0.10, @types/pg@^8.23.1, @types/supertest@^7.2.1 (+7 more)

### Community 12 - "services"
Cohesion: 0.15
Nodes (12): generateValue, key, sync, value, services, dockerContext, dockerfilePath, envVars (+4 more)

### Community 13 - "app.ts"
Cohesion: 0.32
Nodes (8): createApp(), errorHandler(), notFoundHandler(), defaultRateLimits, limitedResponse, makeLimiters(), RateLimitOptions, express

### Community 14 - "auth.routes.ts"
Cohesion: 0.27
Nodes (10): originGuard(), authRouter(), clearRefreshCookie(), REFRESH_COOKIE, sessionBody(), setRefreshCookie(), loginBody, registerBody (+2 more)

### Community 15 - "Spaces — Enterprise Room & Equipment Booking Platform"
Cohesion: 0.17
Nodes (11): 1. What was found in the uploaded ZIP, 2. Key technical decisions, 3. Layout, 4. Run locally, 5. Tests, 6. API summary (`/api/v1`, JSON, Bearer access token), 7. Deploy, 8. Known limitations — not implemented or not verified (+3 more)

### Community 16 - "backend/package.json"
Cohesion: 0.18
Nodes (10): @types/luxon@^3.7.6, typescript@^7.1.2, engines, node, @types/luxon, typescript, name, private (+2 more)

### Community 17 - "server.ts"
Cohesion: 0.24
Nodes (8): env, app, server, shutdown(), stopSweeper, Level, logger, order

### Community 18 - "migrate.ts"
Cohesion: 0.31
Nodes (4): existsSyncSafe(), here, migrate(), setup()

### Community 19 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, migrate, migrate:prod, start, test, typecheck

### Community 20 - "env.ts"
Cohesion: 0.29
Nodes (6): zod@^4.6.7, bool, Env, parsed, schema, zod

### Community 21 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `BookingCalendar.tsx` to `frontend/package.json`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Should `BookingCalendar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06344519015659955 - nodes in this community are weakly interconnected._
- **Why does `@tanstack/react-query` connect `BookingCalendar.tsx` to `frontend/package.json`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `query` be split into smaller, more focused modules?**
  _Cohesion score 0.06231487810435179 - nodes in this community are weakly interconnected._
- **Why does `query()` connect `query` to `helpers.ts`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05990338164251208 - nodes in this community are weakly interconnected._
- **Should `schemas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05714285714285714 - nodes in this community are weakly interconnected._