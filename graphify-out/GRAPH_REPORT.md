# Graph Report - enterprise_booking_platform  (2026-12-23)

## Corpus Check
- 84 files · ~44,307 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 8, .example 2, .conf 1)

## Summary
- 719 nodes · 2161 edges · 25 communities (18 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c1948650`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BookingCalendar.tsx
- query
- frontend/package.json
- helpers.ts
- schemas.ts
- server.ts
- backend
- compilerOptions
- compilerOptions
- dependencies
- compilerOptions
- devDependencies
- services
- backend/package.json
- Graphify (AI Context Management)
- jsonwebtoken
- tsx@^4.23.16
- @types/cookie-parser@^1.4.10
- @types/node@^26.6.12
- scripts
- auth.service.ts
- .oxlintrc.json
- frontend/tsconfig.json
- vercel.json

## God Nodes (most connected - your core abstractions)
1. `query()` - 71 edges
2. `apiRouter()` - 49 edges
3. `Button()` - 35 edges
4. `useAuth()` - 33 edges
5. `withTx()` - 33 edges
6. `audit()` - 33 edges
7. `Card()` - 26 edges
8. `Loading()` - 25 edges
9. `useToast()` - 25 edges
10. `BookingCalendar()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `What Was Verified and Held Up` --references--> `auditorReadOnly()`  [INFERRED]
  docs/SECURITY_REVIEW.md → backend/src/middlewares/auth.ts
- `Findings Table` --references--> `makeLimiters()`  [INFERRED]
  docs/SECURITY_REVIEW.md → backend/src/middlewares/security.ts
- `Findings Table` --references--> `originGuard()`  [INFERRED]
  docs/SECURITY_REVIEW.md → backend/src/middlewares/security.ts
- `apiRouter()` --indirect_call--> `auditorReadOnly()`  [INFERRED]
  backend/src/routes/api.routes.ts → backend/src/middlewares/auth.ts
- `createApp()` --indirect_call--> `errorHandler()`  [INFERRED]
  backend/src/app.ts → backend/src/middlewares/error.ts

## Import Cycles
- None detected.

## Communities (25 total, 7 thin omitted)

### Community 0 - "BookingCalendar.tsx"
Cohesion: 0.05
Nodes (147): App(), Guard(), AuthProvider(), AuthState, Ctx, useAuth(), Ctx, OfficeProvider() (+139 more)

### Community 1 - "query"
Cohesion: 0.07
Nodes (93): Db, isPgError(), query(), withTx(), main(), OFFICES, OfficeSeed, seedResourcesForCompany() (+85 more)

### Community 2 - "frontend/package.json"
Cohesion: 0.06
Nodes (48): dependencies, @fontsource/inter@^5.3.2, lucide-react@^1.95.0, luxon@^3.7.2, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8, @tanstack/react-query@^5.108.9 (+40 more)

### Community 3 - "helpers.ts"
Cohesion: 0.17
Nodes (33): parseDatabaseUrl(), pool, RETRYABLE, sanitizeDatabaseUrl(), world(), decide(), req(), world() (+25 more)

### Community 4 - "schemas.ts"
Cohesion: 0.05
Nodes (40): approvalsQuery, auditQuery, availabilityQuery, cancelBody, changePasswordBody, checkQuery, createBookingBody, createUserBody (+32 more)

### Community 5 - "server.ts"
Cohesion: 0.08
Nodes (24): dbTarget, __dirname, migrationsDir, existsSyncSafe(), here, migrate(), apiFetch(), equipmentInput (+16 more)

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
Nodes (12): key, sync, value, services, buildCommand, envVars, healthCheckPath, name (+4 more)

### Community 13 - "backend/package.json"
Cohesion: 0.18
Nodes (10): @types/luxon@^3.7.6, typescript@^7.1.2, engines, node, @types/luxon, typescript, name, private (+2 more)

### Community 14 - "Graphify (AI Context Management)"
Cohesion: 0.33
Nodes (5): Exclusions, Graphify (AI Context Management), Installation, Querying the Graph, Rebuild & Update

### Community 19 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, build, check:db, dev, import:resources, migrate, migrate:prod, start (+2 more)

### Community 20 - "auth.service.ts"
Cohesion: 0.06
Nodes (62): zod@^4.6.7, createApp(), bool, env, Env, parsed, schema, auditorReadOnly() (+54 more)

### Community 21 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `query()` connect `query` to `helpers.ts`, `server.ts`, `auth.service.ts`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `BookingCalendar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0504048710062143 - nodes in this community are weakly interconnected._
- **Why does `react` connect `BookingCalendar.tsx` to `frontend/package.json`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `query` be split into smaller, more focused modules?**
  _Cohesion score 0.07457322551662174 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `helpers.ts` to `query`, `server.ts`, `devDependencies`, `backend/package.json`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05551020408163265 - nodes in this community are weakly interconnected._
- **Should `schemas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._