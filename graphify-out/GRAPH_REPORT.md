# Graph Report - enterprise_booking_platform  (2026-12-22)

## Corpus Check
- 78 files · ~43,322 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 10 file(s) not represented in the graph (top: (none) 8, .example 1, .conf 1)

## Summary
- 731 nodes · 2146 edges · 30 communities (23 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c77cf75d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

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
- server.ts
- Graphify (AI Context Management)
- Spaces — Enterprise Room & Equipment Booking Platform
- backend/package.json
- theme.tsx
- env.ts
- scripts
- app.ts
- .oxlintrc.json
- frontend/tsconfig.json
- auth.routes.ts
- jsonwebtoken
- @types/cookie-parser@^1.4.10
- tsx@^4.23.16
- vercel.json
- @types/node@^26.6.12

## God Nodes (most connected - your core abstractions)
1. `query()` - 70 edges
2. `apiRouter()` - 49 edges
3. `Button()` - 35 edges
4. `withTx()` - 34 edges
5. `useAuth()` - 33 edges
6. `audit()` - 33 edges
7. `Card()` - 26 edges
8. `BookingCalendar()` - 25 edges
9. `Loading()` - 25 edges
10. `useToast()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `2. Key technical decisions` --references--> `withTx()`  [INFERRED]
  README.md → backend/src/db/pool.ts
- `SessionUser` --references--> `Role`  [EXTRACTED]
  backend/src/services/auth.service.ts → backend/src/services/permissions.ts
- `TestUser` --references--> `Role`  [EXTRACTED]
  backend/tests/helpers.ts → backend/src/services/permissions.ts
- `OfficeState` --references--> `Office`  [EXTRACTED]
  frontend/src/auth/OfficeContext.tsx → frontend/src/lib/types.ts
- `NavItem` --references--> `Role`  [EXTRACTED]
  frontend/src/components/Layout.tsx → frontend/src/lib/types.ts

## Import Cycles
- None detected.

## Communities (30 total, 7 thin omitted)

### Community 0 - "BookingCalendar.tsx"
Cohesion: 0.05
Nodes (144): App(), Guard(), AuthProvider(), AuthState, Ctx, useAuth(), Ctx, OfficeProvider() (+136 more)

### Community 1 - "query"
Cohesion: 0.06
Nodes (124): Db, isPgError(), query(), withTx(), main(), OFFICES, OfficeSeed, seedResourcesForCompany() (+116 more)

### Community 2 - "frontend/package.json"
Cohesion: 0.06
Nodes (47): dependencies, @fontsource/inter@^5.3.2, lucide-react@^1.95.0, luxon@^3.7.2, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8, @tanstack/react-query@^5.108.9 (+39 more)

### Community 3 - "helpers.ts"
Cohesion: 0.19
Nodes (33): pool, RETRYABLE, signAccessToken(), world(), decide(), req(), world(), world() (+25 more)

### Community 4 - "schemas.ts"
Cohesion: 0.05
Nodes (37): approvalsQuery, auditQuery, availabilityQuery, cancelBody, changePasswordBody, checkQuery, createBookingBody, createUserBody (+29 more)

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

### Community 13 - "server.ts"
Cohesion: 0.17
Nodes (10): existsSyncSafe(), here, migrate(), app, server, shutdown(), stopSweeper, startExpirySweeper() (+2 more)

### Community 14 - "Graphify (AI Context Management)"
Cohesion: 0.33
Nodes (5): Exclusions, Graphify (AI Context Management), Installation, Querying the Graph, Rebuild & Update

### Community 15 - "Spaces — Enterprise Room & Equipment Booking Platform"
Cohesion: 0.17
Nodes (11): 1. What was found in the uploaded ZIP, 2. Key technical decisions, 3. Layout, 4. Run locally, 5. Tests, 6. API summary (`/api/v1`, JSON, Bearer access token), 7. Deploy, 8. Known limitations — not implemented or not verified (+3 more)

### Community 16 - "backend/package.json"
Cohesion: 0.18
Nodes (10): @types/luxon@^3.7.6, typescript@^7.1.2, engines, node, @types/luxon, typescript, name, private (+2 more)

### Community 17 - "theme.tsx"
Cohesion: 0.50
Nodes (4): readTheme(), Theme, ThemeCtx, ThemeProvider()

### Community 18 - "env.ts"
Cohesion: 0.18
Nodes (9): zod@^4.6.7, bool, env, Env, parsed, schema, Level, order (+1 more)

### Community 19 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, migrate, migrate:prod, start, test, typecheck

### Community 20 - "app.ts"
Cohesion: 0.33
Nodes (7): createApp(), errorHandler(), notFoundHandler(), defaultRateLimits, limitedResponse, makeLimiters(), RateLimitOptions

### Community 21 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 23 - "auth.routes.ts"
Cohesion: 0.27
Nodes (10): originGuard(), authRouter(), clearRefreshCookie(), REFRESH_COOKIE, sessionBody(), setRefreshCookie(), joinBody, loginBody (+2 more)

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `query()` connect `query` to `helpers.ts`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `BookingCalendar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05181818181818182 - nodes in this community are weakly interconnected._
- **Why does `react` connect `BookingCalendar.tsx` to `frontend/package.json`, `theme.tsx`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `query` be split into smaller, more focused modules?**
  _Cohesion score 0.056896551724137934 - nodes in this community are weakly interconnected._
- **Why does `@tanstack/react-query` connect `BookingCalendar.tsx` to `frontend/package.json`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05612244897959184 - nodes in this community are weakly interconnected._
- **Should `schemas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05263157894736842 - nodes in this community are weakly interconnected._