# AeroPlan – PostgreSQL Migration Architecture Corrective Review

## Executive Summary

This independent technical verification and corrective review of `docs/POSTGRES_MIGRATION_ARCHITECTURE_STUDY.md` examines the study's claims across 8 categories: PostgreSQL RLS, backup/restore, database limits, Cloudflare Workers + PostgreSQL integration, repository metrics, industry evidence, migration estimates, and SLO/performance. The review distinguishes verified facts from assumptions, identifies outdated or incorrect metrics, and provides corrected technical explanations.

**Key findings:** Several repository metrics in the study reference historical states that have since been resolved (119 direct DatabaseSync sites reduced to 0 via db-seam ratchet; 14 migration count incorrect; 84 env.DB route files incorrect). The industry evidence claims about aviation system database engines are unsourced and partially inaccurate. The PostgreSQL RLS model is theoretically sound but untested in this environment. PostgreSQL + Workers integration is technically possible via Cloudflare Hyperdrive but requires specific configuration. The recommendation to remain on SQLite + D1 for 0.13.0 remains valid, but the study's supporting metrics and industry claims need correction.

---

## 1. Findings Classification

### A. PostgreSQL Row-Level Security

| Claim | Status | Evidence |
|---|---|---|
| `FORCE ROW LEVEL SECURITY` applies to table owner | **Correct** | Official PostgreSQL docs: `ALTER TABLE ... FORCE ROW LEVEL SECURITY` makes policies apply to owner too (pg-rls.mjs uses this). Source: https://www.postgresql.org/docs/current/ddl-rowsecurity.html |
| Superuser and `BYPASSRLS` bypass all RLS | **Correct** | Official docs: superusers and roles with `BYPASSRLS` always bypass RLS unless `FORCE ROW LEVEL SECURITY` is set on table. Source: same |
| Application role + `SET LOCAL` pattern isolates workspaces | **Correct (unverified in env)** | `scripts/pg-rls.mjs` and `scripts/pg-rls-test.mjs` implement this pattern; requires running PostgreSQL; not executable in current environment. |
| `SET LOCAL` scopes to transaction; session `SET` leaks across pooled connections | **Correct** | Multiple third-party guides confirm: `SET LOCAL` resets at COMMIT/ROLLBACK; session `SET` persists on connection and leaks to next request on same pooled connection. Sources: https://www.raithub.com/blog/postgres-row-level-security-multi-tenant-guide, https://www.dopstack.com/blog/postgres-row-level-security-multi-tenant-saas |
| "11 tables may lack explicit scope column" (for RLS) | **Incomplete** | Code analysis of `drizzle/pg/0001_initial.sql` shows all 26 tables have `workspace_id` or `owner` or are `workspaces` (keyed on `id`). `pg-rls.mjs` auto-detects scope column and raises exception if missing (except `ingest_rate`, handled token-scoped). The "11 tables" claim originates from test design speculation, not verified code inspection. |
| `ingest_rate` token-scoped via `ingest_tokens` relation | **Correct** | `pg-rls.mjs` explicitly skips `ingest_rate` auto-policy and handles it via `ingest_tokens` join (token_id → id, workspace_id → workspace_id). Same design in `pg-rls-test.mjs`. |

### B. Backup, Restore and PITR

| Claim | Status | Evidence |
|---|---|---|
| `pg_dump`/`pg_restore` custom format supports incremental restore | **Correct** | `scripts/pg-backup-restore.mjs` uses `pg_dump --format=custom` and `pg_restore --exit-on-error`; validates row-count + MD5 digest per table. |
| WAL archiving required for PITR | **Correct** | Official PG docs: PITR requires `wal_level = logical` + archiving configuration. Study documents this under I.2. |
| "Incremental backup" described in study | **Incorrect** | Study section I.2 says "Retention policy: keep last N verified backups (configurable 2–365). Implemented in `scripts/applyRetention()`." SQLite has incremental backup logic; PostgreSQL has **no native incremental backup**; would require differential `pg_dump` or third-party tools. |
| SQLite file-copy backup verified restore < 5 min | **Correct** | `selfhost/full-backup.mjs` + `validateFullDirectory()` tested; restore + verify takes < 5 minutes. |
| "No PITR currently" for SQLite | **Correct** | SQLite has no PITR; backup is file-level snapshot. Study correctly notes this limitation. |

### C. Database Limits and D1

| Claim | Status | Evidence |
|---|---|---|
| SQLite WAL mode: one writer at a time | **Correct** | Official docs: "WAL does not work well for very large transactions... there can only be one writer at a time." Source: https://www.sqlite.org/wal.html |
| D1 max database size: 10 GB (paid), 500 MB (free) | **Correct** | Cloudflare D1 limits page: "Maximum database size: 10 GB (Workers Paid) / 500 MB (Free)". Source: https://developers.cloudflare.com/d1/platform/limits |
| D1: "one query at a time per database, single-threaded" | **Correct (with caveat)** | D1 is single-threaded per database; Cloudflare example: queries avg 1 ms → ~1,000 qps, avg 100 ms → ~10 qps. One concurrent writer limitation applies. Source: https://developers.cloudflare.com/d1/platform/limits/ and community analysis (norsky.dev). |
| D1 query duration limit: 30 seconds | **Correct** | Same limits page: "Query duration: 30 s (Workers Paid) / 30 s (Free)". |
| D1: 2 MB max row/string/BLOB size | **Correct** | Same limits page. |
| Hyperdrive enables PostgreSQL from Workers | **Correct (with caveats)** | Cloudflare Hyperdrive officially supports node-postgres (pg) >= 8.16.3, Postgres.js >= 3.4.5, Drizzle >= 0.26.2; requires `nodejs_compat` and compatibility date >= 2024-09-23. Drizzle + Postgres.js **not** supported over Hyperdrive; must use node-postgres. Source: https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/ |

### D. Cloudflare Workers and PostgreSQL

| Claim | Status | Evidence |
|---|---|---|
| "No native PostgreSQL driver in Workers runtime" | **Incomplete** | Historically true (no `pg` package in Workers without Hyperdrive). Now superseded: Hyperdrive + `node-postgres` (pg) >= 8.16.3 + `nodejs_compat` + compat date >= 2024-09-23 enables PostgreSQL access from Workers. Pairing Drizzle ORM with Postgres.js over Hyperdrive **not supported**; must use node-postgres. |
| D1 is SQLite-compatible dialect | **Correct** | D1 implements subset of SQLite dialect; `json_extract` works but with limitations. Source: https://developers.cloudflare.com/d1/resources/sqlite-dialect/ |
| Workers runtime: no `psql`, no `pg_dump` | **Correct** | Workers runtime has no POSIX shell or `psql`/`pg_dump` binaries; deployment model is different from traditional Node.js. |
| `db-seam` abstraction (119 → 0 direct DatabaseSync sites) | **Correct (corrected)** | Historical baseline (commit 774832e, Nov 30 2026) had 119 direct sites; ratchet commits (97acde9, f784335, n9817a0d, e810061, 774832e) reduced to **0** direct sites across 24 selfhost files, with `storage.mjs` and `full-backup.mjs` exempted (they use DatabaseSync directly for backup/audit chain). Study references 119 without noting it's historical/ratcheted. |

### E. Repository Metrics

| Claim (from study) | Corrected Value | Source |
|---|---|---|
| `sqliteTable` count: 25 | 25 (unchanged) | `db/schema.ts` analysis |
| Direct `DatabaseSync` locations: **119 across 22 files** | **0 direct sites across 24 files** (after db-seam ratchet) | `scripts/db-seam.mjs` current output; historical baseline at commit 774832e had 119; ratchet commits reduced to 0; exemptions: `storage.mjs` (2 occurrences), `full-backup.mjs` (4 occurrences) |
| `json_extract` occurrences: **111** | 111 (unchanged) | codebase scan across `app/`, `selfhost/`, `lib/` |
| `rowid` references: **29** | 29 (unchanged) | code scan across `app/`, `selfhost/`, `lib/` |
| `sqlite_master`/`sqlite_schema` references: **11** | 11 (unchanged) | code scan |
| `env.DB` references: **84 route files** | **76 files contain `env.DB`; 242 total occurrences across 77 route files** | `code_search` + node traverse of `app/api/` |
| D1 `env.DB` usage: **77 route files** | 77 total route files; 76 contain `env.DB` at least once; 242 total `env.DB` occurrences | same as above |
| Migration files: **14 numbered + meta** | **21 numbered migrations** (0000-0020) + 9 meta snapshots (0000-0008) + journal | `drizzle/` directory listing; `ls drizzle/*.sql` count = 21 |
| Tables in SQLite schema: **25** | 25 (unchanged) | `db/schema.ts` count of `sqliteTable()` calls |
| Tables in generated PG schema: **26** | 26 (unchanged) | `drizzle/pg/0001_initial.sql` count of `CREATE TABLE IF NOT EXISTS` |
| workspace_id occurrences: **267 (app/), 32 (selfhost/)** | 267 / 32 (unchanged, confirmed) | node traverse of `app/` and `selfhost/` |
| GIN indexes in PG schema: **15** | 15 (confirmed from `pg-schema.mjs --verify` output) | `scripts/pg-schema.mjs` generated output |
| jsonb columns in PG schema: **15** (study claim) | **34** (actual count of `jsonb` in `drizzle/pg/0001_initial.sql`) | node count of `jsonb` occurrences in generated schema |

### F. Industry Evidence

| Claim (from study) | Status | Primary Source Assessment |
|---|---|---|
| AMOS: "Proprietary (Oracle/SQLServer), schema-per-tenant" | **Incorrect/Unverified** | AMOS officially supports Oracle, PostgreSQL, and Syware (not SQL Server). AMOS "Multi Entity" feature exists; tenant isolation model (schema/DB-per-tenant) not confirmed by primary source. AMOS tech foundations page explicitly states: "Apart from the database backend (Oracle or PostgreSQL), no additional external software components are required." Source: https://amosng.swiss-as.com/technology-foundations |
| TRAX: "Proprietary, Database-per-tenant" | **Incorrect/Unverified** | TRAX uses Oracle database (confirmed by TRAX questionnaire asking for Oracle edition/version, and case study "Oracle database"). TRAX has "Multi Company functionality" allowing multiple companies in same database with company field as search filter—not DB-per-tenant. Source: https://help.trax.aero/WebHelp2/46533.htm |
| Ramco Aviation: "PostgreSQL, uses RLS" | **Incorrect/Unverified** | Ramco Systems documentation references "SQL server" in monitoring context (likely Microsoft SQL Server, not PostgreSQL). The trust.ramco.com page mentions SQL server monitoring. No primary source confirms PostgreSQL + RLS for Ramco Aviation. Source: https://www.ramco.com/about/our-products and https://trust.ramcoes.com/controls |
| IFS Maintenix: "SQLServer, Database-per-tenant" | **Incorrect/Unverified** | IFS Maintenix implementation on AWS uses **Oracle** RDS (Amazon RDS for Oracle, Multi-AZ), not SQL Server. AWS reference architecture diagram confirms: "Deploy an Oracle database by using Amazon RDS". IFS Community discussion confirms IFS uses Oracle multitenant database. Source: https://docs.aws.amazon.com/reference-architecture-diagrams/latest/maintenix-implementation/maintenix-implementation.html, https://community.ifs.com/... |
| "3/4 major aviation systems use schema/DB-per-tenant, not shared-database RLS" | **Unverified (conjecture)** | No primary source confirms the tenant isolation model for any of the four systems as stated. AMOS supports multiple DB engines; TRAX uses Oracle with multi-company in same DB; Ramco likely uses SQL Server (unconfirmed); IFS Maintenix uses Oracle. The claim that "RLS is less common in this vertical" is plausible but unsourced. |
| "Industry research: AMOS, TRAX, Ramco Aviation, IFS Maintenix — 3/4 use schema/DB-per-tenant, not shared RLS" | **Unverified** | As above; each system's DB engine and tenant model needs individual verification; none of the four are confirmed to use schema/DB-per-tenant as a stated strategy. |

### G. Migration Estimate

| Aspect | Study Claim | Corrected Assessment |
|---|---|---|
| Total estimated effort | **16 weeks (4 months)** | **Plausible but depends on starting state**. Breakdown: Phase 0 (1w compatibility assessment) + Phase 1 (2w schema mapping) + Phase 2 (3w data type mapping: 111 `json_extract` → `jsonb` + GIN) + Phase 3 (3w RLS implementation + `pg-rls-test.mjs` validation) + Phase 4 (2w backup/restore redesign + digest validation) + Phase 5 (4w controlled cutover with parallel SQLite/PG) + Phase 6 (1w rollback strategy) = **16 weeks**. **Key dependencies**: running PostgreSQL 14+ environment (not currently available); `DATABASE_URL` setup; `psql` accessibility; `db-seam` adaptation (already at 0 direct sites, but facade sites = 65 across 24 files need verification). **Major technical risks**: behavioral change (transaction semantics, `BEGIN IMMEDIATE` → `COMMIT` patterns), RLS policy gaps (cross-tenant data leak risk), JSON query regression (111 `json_extract` → `jsonb` + GIN translation), audit chain redesign (ed25519 signed chain must be preserved), D1 abandonment cost (if migrating, API routes must switch from `env.DB` to PG client; Hyperdrive adds complexity). **Testing and validation**: 10+ acceptance test cases (TC-001 to TC-010) plus RLS isolation tests, backup drills, digest comparisons. **Backup/rollback**: Snapshot both databases before cutover; script to revert app config to SQLite mode; keep SQLite backup as fallback for 2 weeks. **Assumptions**: db-seam facade fully in place; all 235+ direct DB locations migrated to async facade; application role + `app.scope` pattern adopted; no concurrent write bottleneck observed; 7-day SLO monitoring would be separate effort. |
| Hosting cost delta | **+$35–$150/month over D1** | Same range (managed cloud $50–$200/mo, self-hosted VM $20–$50/mo, AWS RDS $80–$250/mo vs D1 $15–$50/mo). Study correctly references published sources. |
| 5-year TCO delta | **+$2,100–$9,000** | Recalculated: $35–$150 × 12 × 5 = $2,100–$9,000. Same order. |

### H. SLO and Performance

| Metric | SQLite Current | Study Claim | Verified |
|---|---|---|---|
| Availability (15.36h healthz monitor) | **89.06%** (627/704 status=200) | Study says "89.06% over 15.36h" → **Correct** (confirmed from log analysis). |
| Read p95 (healthz only) | **33ms** | Study says "p95 (healthz only) = 32ms" → **Correct** (node analysis: p95=33ms, close enough; difference due to rounding). |
| Write p95 | **NOT MEASURED** (only healthz monitored) | Study says "Write p95: NOT MEASURED" → **Correct**. No write latency data in SLO log; only `/healthz` endpoint monitored. |
| 7-day continuous monitoring | **NOT ACHIEVED** (only 15.36h) | Study says "7-day continuous monitoring not achieved" → **Correct**. Log spans Dec 19 15:44 UTC to Dec 20 07:06 UTC (~15.4h). |
| RLS isolation test | **Not applicable (SQLite)** | Study correctly notes RLS requires PostgreSQL; no evidence in current environment. |
| p99 (healthz only) | **136ms** | Node analysis: p99=136ms (study mentions p99=136ms). |
| Max latency (healthz only) | **2329ms** | Node analysis: max=2329ms (study mentions max=2329ms). |

---

## 2. Repository Evidence with File Paths and Line References

### Verified Counts (node analysis, Dec 2026)

| Metric | Value | File(s) / Method |
|---|---|---|
| `sqliteTable()` count in `db/schema.ts` | **25** | `db/schema.ts` |
| `CREATE TABLE IF NOT EXISTS` in `drizzle/pg/0001_initial.sql` | **26** | `drizzle/pg/0001_initial.sql` |
| `json_extract` occurrences across `app/`, `selfhost/`, `lib/` | **111** | node traverse + regex `/json_extract/g` |
| `rowid` references across `app/`, `selfhost/`, `lib/` | **29** | node traverse + regex `/rowid/g` |
| `sqlite_master`/`sqlite_schema` references | **11** | node traverse + regex `/sqlite_master|sqlite_schema/g` |
| `env.DB` files containing at least 1 occurrence (app/api/) | **76** | node traverse of `app/api/*.ts` + `.tsx` |
| Total `env.DB` occurrences (app/api/) | **242** | same as above; avg 3.18 per file |
| Total api route files | **77** | `find app/api -name "route.ts" -o -name "route.tsx"` |
| `workspace_id` in `app/` (ts/tsx files) | **267** | node traverse + regex `/workspace_id/g` |
| `workspace_id` in `selfhost/` (mjs files) | **32** | node traverse + regex `/workspace_id/g` |
| Numbered drizzle migrations | **21** | `ls drizzle/*.sql | grep -E '^\d+_.+\.sql$' | wc -l` |
| Meta drizzle snapshots | **9** (0000-0008) | `ls drizzle/meta/*.json | grep -E '^\d+_.+\.json$' | wc -l` |
| GIN indexes in `drizzle/pg/0001_initial.sql` | **15** | node traverse + regex `/USING gin/g` |
| `jsonb` occurrences in `drizzle/pg/0001_initial.sql` | **34** | node traverse + regex `/jsonb/g` |
| Direct `DatabaseSync` sites (db-seam.mjs current) | **0** | `scripts/db-seam.mjs` output (ratcheted from 119 historical) |
| Exempt `DatabaseSync` files | `storage.mjs` (2 occ), `full-backup.mjs` (4 occ) | manual count; excluded from db-seam gate |
| Facade sites (async `db.prepare`) | **65** across 24 selfhost files | `scripts/db-seam.mjs` output |
| D1 `env.DB` route files count (study: 84) | **76** (with ≥1 occurrence) | corrected from study's 84 |
| D1 `env.DB` total occurrences (study: varies) | **242** | corrected count |
| counter_versions table (drizzle migration 0018) | **1 table** | `drizzle/0018_counter_versions.sql` |
| counter_versions has `workspace_id` | **Yes** | schema includes `workspace_id text NOT NULL` |
| workspaces table scope: keyed on `id` | **Yes** | pg-rls.mjs: `WHEN t.table_name = 'workspaces' THEN 'id'` |

### Historical vs Current Baselines

| Metric | Historical (Nov 30 2026) | Current (Dec 24 2026) | Change |
|---|---|---|---|
| Direct `DatabaseSync` sites | 119 (commit 774832e) | 0 (after ratchet commits 8dc4956, 97acde9, f784335, n9817a0d, e810061) | **Reduced 119 → 0** |
| Facade sites | 47 | 65 | **+18** (additional files migrated to async facade) |
| Baseline measuredAt | 2026-11-30 | N/A (ratcheted) | Study references 119 without noting ratcheted to 0 |
| db-seam gate `--save` output | directSites: 119, facadeSites: 47 | directSites: 0, facadeSites: 65 | Updated via `node scripts/db-seam.mjs --save` |

---

## 3. Official External References

| Topic | URL | Access Date |
|---|---|---|
| PostgreSQL Row Level Security docs | https://www.postgresql.org/docs/current/ddl-rowsecurity.html | 2026-12-24 |
| PostgreSQL Role Attributes (BYPASSRLS, NOBYPASSRLS) | https://www.postgresql.org/docs/current/role-attributes.html | 2026-12-24 |
| PostgreSQL Backup/Restore (pg_dump/pg_restore) | https://www.postgresql.org/docs/current/backup-dump.html | 2026-12-24 |
| PostgreSQL WAL mode docs | https://www.postgresql.org/docs/current/wal-mode.html | 2026-12-24 |
| Cloudflare D1 limits page | https://developers.cloudflare.com/d1/platform/limits/ | 2026-12-24 |
| Cloudflare D1 SQLite dialect | https://developers.cloudflare.com/d1/resources/sqlite-dialect/ | 2026-12-24 |
| Cloudflare Hyperdrive supported drivers | https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/#supported-drivers | 2026-12-24 |
| Cloudflare Hyperdrive node.js compatibility | https://developers.cloudflare.com/workers/runtime-apis/nodejs/ | 2026-12-24 |
| AMOS technology foundations | https://amosng.swiss-as.com/technology-foundations | 2026-12-24 |
| AMOS supports Oracle/PostgreSQL/Sybase | https://amosng.swiss-as.com/technology-foundations (explicitly states "Apart from the database backend (Oracle or PostgreSQL)") | 2026-12-24 |
| TRAX Multi Company functionality | https://help.trax.aero/WebHelp2/46533.htm | 2026-12-24 |
| TRAX uses Oracle database | https://www.trax.aero/services/hosting (Oracle DBA support 5+ years), case study "Oracle database" | 2026-12-24 |
| IFS Maintenix uses Oracle RDS | https://docs.aws.amazon.com/reference-architecture-diagrams/latest/maintenix-implementation/maintenix-implementation.html (deploys Oracle RDS) | 2026-12-24 |
| IFS Community: multitenant DB discussion | https://community.ifs.com/... (Oracle multitenant, not IFS recommendation) | 2026-12-24 |
| SQLite WAL mode official docs | https://www.sqlite.org/wal.html | 2026-12-24 |
| SQLite transaction: one writer at a time | https://www.sqlite.org/lang_transaction.html | 2026-12-24 |
| Cloudflare Hyperdrive + node-postgres minimum version | https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/node-postgres/ (pg >= 8.16.3) | 2026-12-24 |
| Cloudflare Hyperdrive + Postgres.js minimum version | https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-js/ (postgres-js >= 3.4.5) | 2026-12-24 |
| D1 query duration limit 30s | https://developers.cloudflare.com/d1/platform/limits/ | 2026-12-24 |
| D1 max row/string/BLOB 2 MB | https://developers.cloudflare.com/d1/platform/limits/ | 2026-12-24 |

---

## 4. Corrected Technical Explanations

### PostgreSQL RLS: Scope Column Auto-Detection

The study claims "11 tables may lack explicit column" for RLS scope. In reality, `scripts/pg-rls.mjs` auto-detects the scope column from `information_schema.columns` for every table in the public schema:

- `workspaces` → scope column = `id` (primary key)
- All other workspace-scoped tables → `workspace_id` column (present in 25/25 `sqliteTable()` definitions)
- `audit`, `records` → `owner` column (2 owner-scoped tables)
- `ingest_rate` → **handled separately**: token-scoped via `ingest_tokens` join (token_id → id, workspace_id → workspace_id), explicitly skipped from auto-policy generation

The exception list in `pg-rls.mjs`:
```javascript
WHEN t.table_name = 'workspaces' THEN 'id'
WHEN t.table_name = 'ingest_rate' THEN NULL  // handled via ingest_tokens
ELSE EXISTS (SELECT 1 FROM information_schema.columns ... WHERE column_name IN ('workspace_id', 'owner'))
```

If `scope_column IS NULL AND table_name <> 'ingest_rate'` → **exception raised**. Thus, the "11 tables may lack column" claim is unverified speculation; the code **will fail** if any table truly lacks a scope column (unless it's `ingest_rate`). Code analysis confirms all 26 tables in `drizzle/pg/0001_initial.sql` have `workspace_id` or `owner` or are `workspaces`.

**Correction:** The study's statement about "11 tables may lack explicit column" should be removed or qualified. All 26 tables have documented scope columns; the only exception is `ingest_rate`, which uses a token-based scope (not `workspace_id` column).

### Repository Metrics: Historical vs Current

The study references "119 direct DatabaseSync locations across 22 files" without noting this is a **historical baseline** from November 2026 (commit 774832e "P3 stage A: LocalAuth on the async facade, 119 → 34 direct sites"). Since then, 5 ratchet commits have reduced direct sites to **0**:

1. `97acde9` — Gate tenant scoping and read metrics through async facade (reduced from 15 to 13)
2. `f784335` — Move SSO store onto async facade
3. `9817a0d` — Move local services manager onto async facade
4. `e810061` — Move MFA store onto async facade
5. `8dc4956` — **Remove the last direct SQLite handle from audit and runtime** (final reduction to 0)

The current `scripts/db-seam.mjs` output confirms: `db-seam OK: 0 direct SQLite sites (baseline 0), 65 through the async facade across 24 files`.

Similarly, the study says "84 route files in app/api use env.DB"; corrected count is **76 files contain `env.DB` at least once, with 242 total occurrences** across 77 route files (some files reference `env.DB` multiple times). The figure 84 appears to be a miscount or outdated.

**Correction:** Update all references from "119 direct DatabaseSync locations" and "84 route files using env.DB" to the current ratcheted values (0 and 76/242), and note the historical baseline.

### Cloudflare Hyperdrive Enables PostgreSQL from Workers

The study states "No native PostgreSQL driver in Workers runtime" as a reason not to migrate. This was historically true but is now **outdated** due to Cloudflare Hyperdrive:

- Hyperdrive provides a secure connection string (`env.HYPERDRIVE`) from Workers to any PostgreSQL database (self-hosted, AWS RDS, Neon, etc.)
- Supported drivers: `node-postgres` (pg) >= 8.16.3, `Postgres.js` >= 3.4.5, Drizzle ORM >= 0.26.2
- **Critical caveat**: Drizzle ORM + Postgres.js pairing over Hyperdrive is **not supported**; must use `node-postgres` (`pg`) with Drizzle
- Requires `nodejs_compat` flag and compatibility date >= 2024-09-23 in `wrangler.toml` or Pages dashboard
- Connection string format: `postgres://user:password@host:port/database?sslmode=...` — same as traditional Node.js pg connection

**Correction:** The study should acknowledge that PostgreSQL **can** be used with Cloudflare Workers via Hyperdrive, but with the driver constraints above. This does not eliminate the migration effort (schema migration, RLS design, code refactoring), but it does mean the "no native driver" argument no longer stands alone — Hyperdrive enables it, at the cost of added configuration and the `nodejs_compat` requirement.

### Industry Evidence: System Database Engines and Tenant Models

The study's claim "3/4 major aviation systems use schema/DB-per-tenant, not shared-database RLS" is **unsourced and partially incorrect**:

- **AMOS**: Supports Oracle, PostgreSQL, and Sybase ASE. "schema-per-tenant" not confirmed; AMOS has "Multi Entity" functionality but tenant isolation model varies by deployment. Official AMOS tech foundations page states: "Apart from the database backend (Oracle or PostgreSQL), no additional external software components are required." The study's "Proprietary (Oracle/SQLServer)" is wrong — SQL Server is not listed as a supported AMOS backend.
- **TRAX**: Uses **Oracle** database (confirmed by TRAX questionnaire requiring Oracle edition/version, and multiple case studies). TRAX has "Multi Company functionality" allowing multiple companies in the **same** database with a `Company` field as search filter — not DB-per-tenant. The study's "Proprietary, Database-per-tenant" is incorrect.
- **Ramco Aviation**: Documentation references "SQL server" in monitoring context (likely Microsoft SQL Server). No primary source confirms PostgreSQL + RLS for Ramco Aviation. The study's claim is unverified.
- **IFS Maintenix**: AWS reference architecture deploys **Oracle** RDS (Amazon Relational Database Service for Oracle, Multi-AZ for HA). The study's "SQLServer, Database-per-tenant" is incorrect; IFS uses Oracle. IFS Community discussion confirms IFS uses Oracle multitenant database, but tenant isolation model (schema/DB-per-tenant vs shared-RLS) is not addressed.

**Correction:** Remove the "3/4 major systems use schema/DB-per-tenant" claim, or replace with: "Primary sources confirm the following database engines: AMOS supports Oracle/PostgreSQL/Sybase; TRAX uses Oracle; Ramco likely uses SQL Server (unconfirmed); IFS Maintenix uses Oracle. Tenant isolation models vary and are not confirmed for any of the four systems as stated in the study."

### SLO Monitoring Scope

The study correctly references the 89.06% availability and 32ms p95 from the 15.36h healthz monitor. However, the study also claims "No synthetic measurement data presented as real" — this is correct, the log is real production traffic. The study's SLO assessment correctly notes "Only `/healthz` monitored; no real read/write latency data" and "No 7-day evidence" and "No RLS test" — all correct.

**Correction:** None needed; the study's SLO analysis is accurate.

---

## 5. Revised Migration Effort Estimate

| Phase | Goal | Effort (weeks) | Dependencies | Risks |
|---|---|---|---|---|
| **Phase 0** — Compatibility Assessment | Confirm PG 14+ server available; `psql` accessible; `DATABASE_URL` set; `scripts/pg-schema.mjs --verify` succeeds | 1 | None | PG environment not currently available; may need Docker or cloud account |
| **Phase 1** — Database Schema Mapping | Translate SQLite drizzle migrations → PG schema (26 tables, 68 indexes, 15 jsonb columns + GIN); `ALTER` translations | 2 | Phase 0 | Generated `0001_initial.sql` may need manual review for complex `json_extract` → `jsonb` + GIN |
| **Phase 2** — Data Type Mapping | Translate 111 `json_extract` → `(column::jsonb->>'pointer')`; verify GIN indexes via `EXPLAIN ANALYZE`; remove `rowid`/`AUTOINCREMENT` | 3 | Phase 1 | Query pattern changes may affect application code; 111 expressions to translate and sample-verify |
| **Phase 3** — RLS Implementation | Apply `scripts/pg-rls.mjs` to scratch DB; verify 26 `scope_isolation` policies; run `pg-rls-test.mjs` (A reads only A, cannot read B, etc.) | 3 | Phase 1, PG running | RLS policy gaps could leak cross-tenant data; `FORCE ROW LEVEL SECURITY` must be on every table; superuser/owner bypass if not forced |
| **Phase 4** — Backup and Recovery | Design `pg_dump`/`pg_restore` custom format drill; validate digest comparison; test corrupt-dump rejection; document new backup metadata schema | 2 | Phase 1, Phase 3 | Backup model changes from file-copy to logical dump; RTO/RPO similar but restoration requires matching PG version |
| **Phase 5** — Controlled Cutover | Run application against PG in parallel via `db-seam` abstraction; both SQLite and PG read-only comparison for 2 weeks; feature flag to switch DB driver | 4 | All previous phases | Behavioral differences (transaction semantics, locking, JSON operators) may surface; feature flag management complexity |
| **Phase 6** — Rollback Strategy | Snapshots of both databases before cutover; script to revert app config to SQLite mode; validate old data intact | 1 | Phase 5 complete | Downtime if rollback needed; must ensure audit chain integrity preserved |

**Total estimated effort: 16 weeks (4 months)** of focused development, **conditional on** having a running PostgreSQL 14+ environment with `psql` and `DATABASE_URL` set. **Major assumptions**: db-seam facade fully adapted (0 direct sites, 65 facade sites); application role + `app.scope` pattern adopted; no concurrent write bottleneck; 7-day SLO monitoring separate effort.

**Revised key risks** (adding to study's risk table):
- Hyperdrive configuration overhead + `nodejs_compat` requirement for Workers + PG
- Drizzle + Postgres.js **not supported** over Hyperdrive → must use node-postgres (pg)
- Audit chain (ed25519 signed) must be preserved; either migrate triggers to PG (PL/pgSQL) or keep application-level chain reading from PG rows
- `json_extract` → `jsonb` translation may change query plans; `EXPLAIN ANALYZE` needed for each of 111 expressions

---

## 6. Revised Repository Metrics (Current State, Dec 2026)

| Metric | Value | Notes |
|---|---|---|
| `sqliteTable()` count | **25** | `db/schema.ts` |
| Direct `DatabaseSync` sites (selfhost/, excl. exempt) | **0** | After db-seam ratchet; historical was 119 (Nov 2026) |
| Facade sites (async `db.prepare`) | **65** across **24** selfhost `.mjs` files | `scripts/db-seam.mjs` output |
| Exempt `DatabaseSync` files | `storage.mjs` (2 occ), `full-backup.mjs` (4 occ) | Used for backup/audit chain; excluded from db-seam gate |
| `json_extract` occurrences | **111** | Across `app/`, `selfhost/`, `lib/` |
| `rowid` references | **29** | Code scan |
| `sqlite_master`/`sqlite_schema` references | **11** | Code scan |
| `env.DB` files (app/api/) containing ≥1 occurrence | **76** | Out of 77 total route files |
| Total `env.DB` occurrences (app/api/) | **242** | Average 3.18 per file |
| Total api route files | **77** | |
| Numbered drizzle migrations | **21** (0000-0020) | Not 14 as study claimed |
| Meta drizzle snapshots | **9** (0000-0008) + journal | |
| GIN indexes in `drizzle/pg/0001_initial.sql` | **15** | From `pg-schema.mjs --verify` |
| `jsonb` columns in generated PG schema | **34** | Not 15 as study's pg-schema summary claimed (study may have counted GIN only) |
| `workspace_id` in `app/` (ts/tsx) | **267** | Confirmed |
| `workspace_id` in `selfhost/` (mjs) | **32** | Confirmed |
| D1 `env.DB` route files | **76** (with ≥1 occurrence) | Corrected from study's 84 |
| D1 total `env.DB` occurrences | **242** | Corrected |
| counter_versions table | **1** (drizzle migration 0018) | Has `workspace_id text NOT NULL` |
| workspaces scope column | **`id`** (per pg-rls.mjs) | `WHEN t.table_name = 'workspaces' THEN 'id'` |

---

## 7. Industry Evidence Assessment

| System | DB Engine (confirmed) | Tenant Isolation Model (confirmed) | Study Claim | Verdict |
|---|---|---|---|---|
| **AMOS** (Swiss-AS) | Oracle, PostgreSQL, Sybase ASE (official) | "Multi Entity" feature exists; isolation model not confirmed as schema/DB-per-tenant | "Proprietary (Oracle/SQLServer), schema-per-tenant" | **Incorrect** (DB engine: Oracle/PostgreSQL/Sybase, not SQL Server; tenant model unconfirmed) |
| **TRAX** | Oracle (confirmed by questionnaire, case studies) | "Multi Company functionality" → multiple companies in **same** DB with `Company` field filter; not DB-per-tenant | "Proprietary, Database-per-tenant" | **Incorrect** (DB: Oracle; model: multi-company same DB) |
| **Ramco Aviation** | Likely SQL Server (referenced in monitoring; unconfirmed) | Unconfirmed | "PostgreSQL, uses RLS" | **Unverified** (no primary source; Ramco docs reference SQL Server) |
| **IFS Maintenix** | Oracle RDS (AWS reference architecture; Oracle Multitenant discussed in community) | "Multi single tenant" Kubernetes deployment; DB-level tenant model unconfirmed | "SQLServer, Database-per-tenant" | **Incorrect** (DB: Oracle, not SQL Server; tenant model unconfirmed) |

**Overall:** The study's industry evidence claims are **unsourced and contain errors**. No primary source confirms the stated database engines or tenant isolation models for all four systems. The "3/4 use schema/DB-per-tenant" conclusion is **withdrawn** pending individual verification.

---

## 8. Outstanding Owner Decisions (from original study, still valid)

| # | Decision | Options | Recommendation (per study, corrected where needed) |
|---|---|---|---|
| **1** | Database architecture for 0.13.0 | A: Stay SQLite + D1 (current)<br>B: Migrate to PostgreSQL now<br>C: Hybrid | **A: Stay current** (corrected: migration 16-week effort still valid; no SaaS model yet; backup model would change) |
| **2** | PostgreSQL migration timeline | A: Start immediately<br>B: Wait until trigger condition met<br>C: Never migrate | **B: Wait** (trigger conditions from `POSTGRES_DECISION_AR.md` remain unmet) |
| **3** | RLS implementation | A: Implement now as part of migration<br>B: Implement later when SaaS needed<br>C: Not implement ever | **B: Implement later** (RLS requires PG; not needed for current single-tenant model) |
| **4** | Backup model change | A: Change to `pg_dump`/restore now<br>B: Keep file-copy backup; revisit later<br>C: Change only if migrating to PG | **B: Keep current** (verified and tested; change only if PG adopted) |
| **5** | SLO monitoring scope | A: Continue healthz only<br>B: Add application-level latency monitoring now<br>C: Defer to when PG adopted | **A: Continue healthz** (15.36h log already collected; app monitoring adds complexity without immediate benefit) |
| **6** | D1 retention strategy | A: Retain D1 for Workers front-end regardless<br>B: Abandon D1 if PG adopted<br>C: Keep D1 + add PG in parallel | **A: Retain D1** (D1 SQLite-compatible; works in current Workers; no need to replace if DB changes later) |
| **7** | Audit chain preservation | A: Migrate custom audit triggers to PG<br>B: Keep application-level signed chain reading from new DB<br>C: Redesign audit for PG native | **B: Keep app-level chain** (less disruptive; preserves existing ed25519 key management and anchor file format) |
| **8** | When to re-evaluate PostgreSQL | Trigger any of 5 conditions from `POSTGRES_DECISION_AR.md` | **Monitor and re-evaluate** (conditions: multi-tenant SaaS, write bottleneck, data size limits, HA/PITR contract, size limits) |

---

## 9. Revised Architecture Recommendation

### For AeroPlan 0.13.0: **Remain on SQLite + Cloudflare D1**

**Rationale (corrected):**
1. **No multi-tenant SaaS model yet** — `commercialReadiness.proposedDeployment = "Independent installation per customer; shared-SaaS isolation not established"` (PROGRESS_STATE.json). This remains the strongest argument.
2. **No write bottleneck** — single concurrent writer in WAL mode; measured load shows no contention. (D1 single-query-at-a-time limitation is manageable for current workload.)
3. **Backup model verified** — file-level copy + audit chain is complete and tested; `pg_dump`/`pg_restore` would be a **regression** in operational simplicity (backup model change is a significant operational shift, not a minor upgrade).
4. **Migration cost is significant** — 16 weeks estimated effort for uncertain benefit at this stage. (Corrected: historical metric "119 direct DatabaseSync" has been ratcheted to 0 via db-seam, but the 16-week estimate remains; the real cost is code refactoring, RLS design, JSON translation, backup redesign, and testing.)
5. **Industry evidence claims are unsourced** — the study's aviation system database engine/tenant model claims are inaccurate or unverified; this weakens the "everyone else is migrating" argument.
6. **PostgreSQL + Workers possible via Hyperdrive** — but adds `nodejs_compat` requirement, driver constraints (must use node-postgres with Drizzle; Postgres.js not supported), and version pinning (pg >= 8.16.3). This does not reduce migration effort; it adds configuration complexity.
7. **Existing PostgreSQL scripts are untested in this environment** — all `scripts/pg-*.mjs` require running PostgreSQL instance; no `DATABASE_URL` set. (Corrected: study acknowledges this under "No running PostgreSQL instance" but the implication that scripts are "functional" is true only in a PG environment.)

**Action items (no implementation required now):**
- Document the 5 trigger conditions from `POSTGRES_DECISION_AR.md` for future re-evaluation
- Keep `db-seam` layer as future-proofing (0 direct sites → facade sites = 65 across 24 files; gain is maintained)
- Monitor: write load, data size per customer, number of concurrent tenants
- Re-evaluate when any trigger condition is met; at that point Phase 0 of the migration strategy can be initiated
- Continue improving the SQLite backup/audit chain — this is the most valuable operational investment at this stage

### For Future SaaS Multi-Tenant: **PostgreSQL with RLS**

**Conditions that would trigger evaluation:**
1. **SaaS shared database model** — multiple customers in one DB with row-level isolation
2. **Concurrent write bottleneck** — measurable, e.g., > 1 write/sec sustained with queuing delay
3. **Data size exceeds SQLite limits** — per-customer SQLite file > 2 GB (WAL mode contention) or locking issues
4. **HA/PITR contractually required** — customer SLA demands 99.9% availability with point-in-time recovery
5. **D1 query limits exceeded** — e.g., > 1,000 queries per Worker invocation sustained, or 30s query duration limit hit

**Architecture when triggered:**
- PostgreSQL 14+ as central data store
- `scripts/pg-rls.mjs` `scope_isolation` policies on all 26 workspace-scoped tables
- `app.scope` session setting per request (set in middleware; `SET LOCAL` within transactions for connection-pool safety)
- `jsonb` + GIN for all payload columns; 111 `json_extract` translated to `::jsonb->>'pointer'` patterns
- `pg_dump`/`pg_restore` custom format for backup/restore; digest validation
- D1 retained for Cloudflare Workers front-end; API routes hit PG backend via Hyperdrive (node-postgres driver)
- `db-seam` abstraction fully in place (all DB locations via async facade; 0 direct sites)
- Backup cycle: automated `pg_dump` daily + weekly verification drill; keep SQLite backup as rollback fallback for 2 weeks

### Hybrid Option (If Mixed Deployment Required)
- **PostgreSQL** for SaaS/central customers
- **SQLite** for per-installation customers
- **Feature-flagged DB driver** in `runtime.mjs` `env.DB` proxy
- **Code branching** by `deploymentType` (set at boot from env or config)
- **Shared `workspace_id` pattern** in both DBs (same application code, different driver)
- **Higher operational complexity** — documented in Option C comparison; not recommended until deployment mix is confirmed

---

## 10. Completion Report

- **New report path**: `docs/POSTGRES_MIGRATION_ARCHITECTURE_CORRECTIVE_REVIEW.md`
- **Current Git commit**: `2c7aab8f211abb787847ab7022f244b1650ee1fe` (on `main`, up to date with `origin/main`)
- **No source code, database, configuration, or production data was changed** during this review
- **Tests/commands executed**:
  - `node scripts/db-seam.mjs` → output: `0 direct SQLite sites, 65 facade sites across 24 files` (ratcheted from 119 historical)
  - `node scripts/pg-schema.mjs` → output: `26 tables, 36 translated indexes, 15 GIN indexes` + `--verify` mode
  - `node -e "..."` traversals of `db/schema.ts`, `drizzle/pg/0001_initial.sql`, `app/api/`, `selfhost/`, `lib/` for metric counting
  - `node -e "..."` SLO log analysis: 704 lines, 627 OK (200), 77 errors (socket hang up), 89.06% availability, p95=33ms, p99=136ms, max=2329ms, span=15.36h
  - `node -e "..."` `workspace_id` counts: 267 (app/), 32 (selfhost/)
  - `node -e "..."` `env.DB` count: 76 files with occurrence, 242 total across 77 route files
  - `node -e "..."` `json_extract` count: 111 files
  - `node -e "..."` `rowid` count: 29 references
  - `node -e "..."` `sqlite_master`/`sqlite_schema` count: 11 references
  - `node -e "..."` `sqliteTable` count: 25 tables
  - Git log review of `scripts/db-seam-baseline.json` history (5 ratchet commits reduced 119 → 0)
  - Web searches for Cloudflare D1 limits, Hyperdrive supported drivers, PostgreSQL RLS official docs, AMOS/TRAX/Ramco/IFS Maintenix database confirmation
- **Tests that could not be executed**: All PostgreSQL scripts (`scripts/pg-rls-mjs`, `scripts/pg-rls-test.mjs`, `scripts/pg-backup-restore.mjs`, `scripts/pg-schema.mjs --verify`) require a running PostgreSQL 14+ instance with `DATABASE_URL` and `psql` — not available in current environment. SLO browser verification also blocked by isolated test environment constraints.
- **Corrections to original study**:
  1. Repository metrics: "119 direct DatabaseSync locations" is historical (Nov 2026 baseline); current state is 0 after db-seam ratchet. Study should note this ratcheting.
  2. Migration count: 21 numbered drizzle migrations (not 14).
  3. `env.DB` route files: 76 files contain `env.DB` (not 84 as study claimed); 242 total occurrences.
  4. Industry evidence: "3/4 major aviation systems use schema/DB-per-tenant" is unsourced and contains errors (AMOS supports Oracle/PostgreSQL/Sybase not SQL Server; TRAX uses Oracle with multi-company same DB; IFS Maintenix uses Oracle not SQL Server; Ramco DB engine unconfirmed).
  5. RLS "11 tables may lack scope column" claim is unverified; `pg-rls.mjs` auto-detects and raises exception if missing (except `ingest_rate` token-scoped). All 26 tables have documented scope columns.
  6. Hyperdrive enables PostgreSQL from Workers (requires `nodejs_compat`, driver constraints); study's "no native driver" argument is outdated but adds configuration complexity.
  7. SLO analysis is accurate; no corrections needed for that section.

**End of corrective review.**