# Graph Report - enterprise_booking_platform  (2026-12-23)

## Corpus Check
- 83 files · ~44,151 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 8, .example 2, .conf 1)

## Summary
- 717 nodes · 2157 edges · 24 communities (21 shown, 3 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `18d55bb6`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BookingCalendar.tsx
- query
- frontend/package.json
- helpers.ts
- schemas.ts
- importResources.ts
- backend
- compilerOptions
- compilerOptions
- dependencies
- compilerOptions
- backend/package.json
- services
- env.ts
- Graphify (AI Context Management)
- theme.tsx
- env.ts
- scripts
- app.ts
- .oxlintrc.json
- frontend/tsconfig.json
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
- `Findings Table` --references--> `originGuard()`  [INFERRED]
  docs/SECURITY_REVIEW.md → backend/src/middlewares/security.ts
- `Findings Table` --references--> `makeLimiters()`  [INFERRED]
  docs/SECURITY_REVIEW.md → backend/src/middlewares/security.ts
- `createApp()` --indirect_call--> `errorHandler()`  [INFERRED]
  backend/src/app.ts → backend/src/middlewares/error.ts
- `createApp()` --indirect_call--> `notFoundHandler()`  [INFERRED]
  backend/src/app.ts → backend/src/middlewares/error.ts

## Import Cycles
- None detected.

## Communities (24 total, 3 thin omitted)

### Community 0 - "BookingCalendar.tsx"
Cohesion: 0.05
Nodes (143): App(), Guard(), AuthProvider(), AuthState, Ctx, useAuth(), Ctx, OfficeProvider() (+135 more)

### Community 1 - "query"
Cohesion: 0.05
Nodes (132): Db, isPgError(), query(), withTx(), main(), OFFICES, OfficeSeed, seedResourcesForCompany() (+124 more)

### Community 2 - "frontend/package.json"
Cohesion: 0.06
Nodes (47): dependencies, @fontsource/inter@^5.3.2, lucide-react@^1.95.0, luxon@^3.7.2, react@^19.3.1, react-dom@^19.3.1, react-router-dom@^7.18.8, @tanstack/react-query@^5.108.9 (+39 more)

### Community 3 - "helpers.ts"
Cohesion: 0.18
Nodes (34): parseDatabaseUrl(), pool, RETRYABLE, sanitizeDatabaseUrl(), world(), decide(), req(), world() (+26 more)

### Community 4 - "schemas.ts"
Cohesion: 0.05
Nodes (40): approvalsQuery, auditQuery, availabilityQuery, cancelBody, changePasswordBody, checkQuery, createBookingBody, createUserBody (+32 more)

### Community 5 - "importResources.ts"
Cohesion: 0.20
Nodes (11): apiFetch(), equipmentInput, ImportFile, importFileSchema, main(), officeBlock, promptHidden(), RESTRICTED_TYPES (+3 more)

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
Cohesion: 0.10
Nodes (21): dependencies, bcrypt@^6.0.0, cookie-parser@^1.4.7, cors@^2.8.6, dotenv@^18.0.10, express@^5.3.0, express-rate-limit@^8.7.6, helmet@^9.0.0 (+13 more)

### Community 10 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 11 - "backend/package.json"
Cohesion: 0.08
Nodes (31): devDependencies, supertest@^7.3.2, tsx@^4.23.16, @types/bcrypt@^6.0.0, @types/cookie-parser@^1.4.10, @types/cors@^2.8.19, @types/express@^5.0.6, @types/jsonwebtoken@^9.0.10 (+23 more)

### Community 12 - "services"
Cohesion: 0.15
Nodes (12): key, sync, value, services, buildCommand, envVars, healthCheckPath, name (+4 more)

### Community 13 - "env.ts"
Cohesion: 0.22
Nodes (6): __dirname, migrationsDir, existsSyncSafe(), here, migrate(), setup()

### Community 14 - "Graphify (AI Context Management)"
Cohesion: 0.33
Nodes (5): Exclusions, Graphify (AI Context Management), Installation, Querying the Graph, Rebuild & Update

### Community 17 - "theme.tsx"
Cohesion: 0.40
Nodes (5): readTheme(), Theme, ThemeCtx, ThemeProvider(), useTheme()

### Community 18 - "env.ts"
Cohesion: 0.16
Nodes (14): bool, dbTarget, env, Env, parsed, schema, app, formatDbError() (+6 more)

### Community 19 - "scripts"
Cohesion: 0.20
Nodes (10): scripts, build, check:db, dev, import:resources, migrate, migrate:prod, start (+2 more)

### Community 20 - "app.ts"
Cohesion: 0.28
Nodes (9): createApp(), errorHandler(), notFoundHandler(), defaultRateLimits, limitedResponse, makeLimiters(), RateLimitOptions, Findings Table (+1 more)

### Community 21 - ".oxlintrc.json"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 30 - "makeLimiters"
Cohesion: 0.40
Nodes (4): Not Verified in This Environment, Scope & Method, Security Review — Ispier (Enterprise Room & Equipment Booking Platform), What Was Verified and Held Up

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `query()` connect `query` to `helpers.ts`, `env.ts`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `BookingCalendar.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.052753969835891305 - nodes in this community are weakly interconnected._
- **Why does `react` connect `BookingCalendar.tsx` to `frontend/package.json`, `theme.tsx`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `query` be split into smaller, more focused modules?**
  _Cohesion score 0.05295349811478844 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `helpers.ts` to `query`, `importResources.ts`, `backend/package.json`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Should `frontend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05612244897959184 - nodes in this community are weakly interconnected._
- **Should `schemas.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.04878048780487805 - nodes in this community are weakly interconnected._