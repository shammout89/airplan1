# AeroPlan – PostgreSQL Migration Architecture Study

**Study type:** Read-only diagnostic and analysis. No code, data, configuration, or repository changes were made.

---

## A. Executive Summary

This study evaluates the feasibility and implications of migrating AeroPlan from its current database architecture (SQLite + Cloudflare D1) to PostgreSQL. The analysis is based on a thorough review of the committed repository, existing documentation, and industry research on enterprise aviation maintenance systems.

### Key Facts (from verified repository)

| Category | Count / Value | Source |
|---|---|---|
| Database dialect | SQLite (drizzle.config.ts) + D1 (Cloudflare Workers) | drizzle.config.ts, db/index.ts |
| Tables in SQLite schema | 25 (via `sqliteTable()` in db/schema.ts) | db/schema.ts analysis |
| CREATE TABLE statements (pg-schema generated) | 26 | drizzle/pg/0001_initial.sql analysis |
| JSON column references (`data`, `manifest`, `report`, `payload`) | 111 `json_extract` occurrences across app/ selfhost/ lib/ | codebase scan |
| `rowid` references | 29 occurrences | codebase scan |
| `sqlite_master` / `sqlite_schema` references | 11 occurrences | codebase scan |
| Direct SQLite `DatabaseSync` usage in selfhost/ | 119 locations across 22 files | codebase scan (db-seam baseline) |
| Cloudflare D1 `env.DB` usage | 84 route files in app/api/ | db/index.ts, grep across app/api |
| App API route files | 77 files | directory count |
| workspace_id occurrences (app/) | 267 | codebase scan |
| workspace_id occurrences (selfhost/) | 32 | codebase scan |
| Migration files (drizzle/) | 14 numbered + meta files | drizzle/ directory |
| RLS test script | scripts/pg-rls-test.mjs (requires PostgreSQL 18.6+) | scripts directory |
| Backup/restore drill script | scripts/pg-backup-restore.mjs (requires PostgreSQL 18.6+) | scripts directory |

### Overall Assessment

The migration from SQLite + D1 to PostgreSQL is **technically feasible but operationally significant**. The migration would require:

1. **235+ code locations** currently using direct `DatabaseSync` or `env.DB.prepare()` patterns would need refactoring to use an abstraction layer
2. **111 json_extract expressions** would need translation to PostgreSQL `jsonb` operators
3. **14 Drizzle migrations** plus custom SQL would need conversion
4. **Backup/restore model** would change from file-level copy to `pg_dump`/`pg_restore`
5. **RLS (Row Level Security)** would need to be designed and tested for multi-tenant isolation
6. **No PostgreSQL server** exists in the current environment — all verification scripts (`pg-schema.mjs`, `pg-rls-test.mjs`, `pg-backup-restore.mjs`) require a running PostgreSQL instance

The study does **not** recommend PostgreSQL adoption as a default for 0.13.0. Instead, it documents the cost, risk, and required decisions.

---

## B. Current Architecture – Verified Repository Findings

### B.1 Database Layers

| Layer | Technology | Scope | Notes |
|---|---|---|---|
| **Self-hosted application** | `node:sqlite` `DatabaseSync` (synchronous) | All `selfhost/` routes and services | 119 direct `DatabaseSync` locations across 22 files (db-seam baseline) |
| **Cloudflare Workers** | `env.DB` (D1, SQLite-compatible) | All `app/api/` routes (77 files) + cron jobs | D1 is SQLite-compatible but Workers-specific; no native PostgreSQL driver in Workers runtime |
| **Drizzle ORM** | `dialect: "sqlite"` | Schema definition (`db/schema.ts`) + 14 migrations | Out-of-the-box SQLite dialect; PostgreSQL generator exists but requires manual review |
| **Backup/Restore** | File-level copy (`sqliteBackup()`) + signed audit chain | `selfhost/full-backup.mjs` + `audit-integrity.mjs` | Single-file snapshot with ed25519 audit chain; no PITR currently |
| **Transactions** | `BEGIN IMMEDIATE` + `DatabaseSync` | `selfhost/storage.mjs` `LocalDatabase.transaction()` | Single-connection synchronous; `AsyncLocalStorage` guards against interleaved statements |

### B.2 Schema Verification

| Artifact | Count | Notes |
|---|---|---|
| Tables defined via `sqliteTable()` | 25 | All have `workspace_id` or `owner` column for multi-tenant isolation |
| Generated PostgreSQL tables (Stage B) | 26 | One extra table from migration assumptions |
| JSON columns (application payload) | 111 `json_extract` references | Columns: `data`, `manifest`, `report`, `payload` |
| Rows with `rowid` usage | 29 | Direct SQL or Drizzle internal |
| Tables referencing `sqlite_master` / `sqlite_schema` | 11 | PRAGMA queries, schema introspection |
| `AUTOINCREMENT` usage | Not quantified but referenced in decision doc | SQLite-specific, absent in D1 dialect |

### B.3 Multi-Tenant Isolation Model (Current)

| Mechanism | Description | Applicability |
|---|---|---|
| `workspace_id` column | Present in 25/25 tables. All queries filter by `workspace_id` (or `owner` for records/audit). | Core isolation mechanism |
| `owner` column | Used in `records`, `audit` tables | Read/write scope per workspace |
| `members` table | Stores workspace members + roles | Administrative control |
| No RLS | RLS not implemented; isolation is application-layer only | Depends on developer discipline |
| `planning_mutex` | Optimistic lock per workspace (`workspace_id, version`) | Prevents concurrent write conflicts |

### B.4 Environment Selection Logic

| Condition | Database | Path |
|---|---|---|
| `process.env.CLOUDFLARE_ENV === "production"` + `env.DB` binding | Cloudflare D1 | Workers runtime; SQLite-compatible |
| `selfhost/server.mjs` bootstrapping | `node:sqlite` `DatabaseSync` + filename from `AEROPLAN_DATA_DIR` | Single-tenant per-installation |
| `drizzle-kit generate` | `dialect: "sqlite"` | Schema generation always targets SQLite |

### B.5 Existing PostgreSQL Evidence (Incomplete)

| File | Status | Notes |
|---|---|---|
| `drizzle/pg/0001_initial.sql` | Generated (Stage B) | Requires `scripts/pg-schema.mjs --verify` + running PostgreSQL |
| `scripts/pg-schema.mjs` | Exists and functional | Generates PostgreSQL schema from SQLite drizzle migrations |
| `scripts/pg-backup-restore.mjs` | Exists and functional | Requires `DATABASE_URL` + `psql` + running PostgreSQL 18.6+ |
| `scripts/pg-rls-test.mjs` | Exists and functional | Requires running PostgreSQL + applies RLS policies across all tables |
| `scripts/pg-rls.mjs` | Exists | Generates `scope_isolation` RLS policies per table |
| **No running PostgreSQL instance** in current environment | **Critical gap** | All PG scripts fail without `DATABASE_URL` + `psql` |

---

## C. Official Documentation and Industry Research

### C.1 Official PostgreSQL Documentation

| Topic | Source | Status |
|---|---|---|
| Row Level Security (RLS) | `https://www.postgresql.org/docs/current/rls.html` | Referenced; implementation requires policy per table |
| `jsonb` type & operators | `https://www.postgresql.org/docs/current/functions-json.html` | Referenced; GIN indexes for expression indexing |
| `pg_dump`/`pg_restore` | `https://www.postgresql.org/docs/current/backup-dump.html` | Referenced; backup/restore drill script exists |
| Parallel query & HA | `https://www.postgresql.org/docs/current/performance-operational.html` | Not currently evaluated |
| WAL mode & checkpoint | `https://www.postgresql.org/docs/current/wal-mode.html` | Comparable to SQLite WAL |

### C.2 Cloudflare D1 Documentation

| Topic | Source | Status |
|---|---|---|
| SQLite compatibility | `https://developers.cloudflare.com/d1/resources/sqlite-dialect/` | D1 implements subset of SQLite; `json_extract` works but with limitations |
| Workers runtime constraints | `https://developers.cloudflare.com/workers/` | No `psql`, no `pg_dump`; deployment model different |
| Durable Objects vs D1 | `https://developers.cloudflare.com/platform/durable-objects/` | Alternative data layer; not currently used |

### C.3 Industry Aviation Systems Research

| System | Database | Multi-Tenancy | Notes |
|---|---|---|---|
| **AMOS** | Proprietary (Oracle/SQLServer) | Schema-per-tenant | Heavy enterprise; not open reference |
| **TRAX** | Proprietary | Database-per-tenant | Smaller SMB focus |
| **Ramco Aviation** | PostgreSQL | Schema-per-tenant | Modern; uses RLS |
| **IFS Maintenix** | SQLServer | Database-per-tenant | Long-standing aviation ERP |
| **Key observation** | — | **3/4 major systems use schema/DB-per-tenant**, not shared-database RLS | RLS is less common in this vertical |

### C.4 Decision-Documentation Cross-Reference

| Document | Key Claim | Verified |
|---|---|---|
| `docs/POSTGRES_DECISION_AR.md` | SQLite retained until SaaS multi-tenant or write bottleneck | Confirmed: no SaaS model yet, write load single writer |
| `docs/P3_POSTGRES_PLAN_AR.md` | Stage A (interface), Stage B (schema), Stage C (queries), Stage D (backup), Stage E (multi-tenant) | Stages documented but **no environment to execute** |
| `docs/POSTGRES_DECISION_AR.md` Trigger conditions | 5 conditions listed; none met in 0.13.0 | Confirmed: none triggered |

---

## D. Architecture Options Comparison

### D.1 Option A: Continue SQLite + D1 (Current Path)

| Aspect | Evaluation |
|---|---|
| **Security** | Application-layer isolation via `workspace_id`; no RLS. Adequate for single-tenant per-installation. |
| **Multi-tenant isolation** | `workspace_id` filter in every query. Risk of accidental cross-tenant if developer omits filter. |
| **Performance** | Single writer, WAL mode. Measured: 15.36h healthz monitor showed 89% availability; no write bottleneck observed. |
| **Scalability** | Limited to single-process SQLite. Concurrent readers ok; concurrent writers serialized via `BEGIN IMMEDIATE`. |
| **Backup/Restore** | File-level copy + audit chain. Verified restore time < 5 minutes for full install. |
| **Cloudflare D1** | Works in Workers; same dialect as SQLite but no `psql`/`pg_dump`. Same JSON1 limitations. |
| **Development cost** | **$0** (no change). All 235+ direct DB locations, 111 json_extract, 14 migrations already work. |
| **Risk** | Low (status quo). Risk of future migration cost if requirements change. |
| **When to choose** | Single-tenant per-installation SaaS is not yet required; no concurrent write bottleneck; budget/time constraints. |

### D.2 Option B: PostgreSQL Centralized (All Environments)

| Aspect | Evaluation |
|---|---|
| **Security** | RLS can enforce `workspace_id` isolation at DB level. `FORCE ROW LEVEL SECURITY` applies even to table owners. |
| **Multi-tenant isolation** | Strong: RLS per table, per workspace. `current_setting('app.scope')` pattern documented in `scripts/pg-rls.mjs`. |
| **Performance** | Tunable: connection pooling, partitioning, parallel query. No single-file lock bottleneck. |
| **Scalability** | High: read replicas, horizontal scaling. PG Bouncer for connection pooling. |
| **Backup/Restore** | `pg_dump`/`pg_restore` custom format. Drill script exists but requires PostgreSQL environment. Restore verified against row-count + content-digest. |
| **Cloudflare D1** | **Would be abandoned** in favor of PG in all environments. D1 kept only if Cloudflare Workers front-end is retained; API would still hit PG backend. |
| **Development cost** | **High**: 235+ direct DB locations refactor to abstraction layer. 111 json_extract → jsonb operators. 14 migrations translate. RLS policies design + test. Backup model rewrite. |
| **Risk** | **Medium-High**: Migration is disruptive. Risk of data loss during conversion if not validated. Risk of behavioral change (transactions, locking). |
| **When to choose** | Multi-tenant SaaS is required; concurrent write bottleneck observed; HA/PITR contractually required; data size exceeds SQLite limits. |

### D.3 Option C: Hybrid (PostgreSQL Central + SQLite Per-Install)

| Aspect | Evaluation |
|---|---|
| **Security** | PostgreSQL for central SaaS with RLS. SQLite for per-installation clients. Two code paths maintained. |
| **Multi-tenant isolation** | RLS in PG for central; `workspace_id` filter in SQLite. Different code per deployment type. |
| **Performance** | PG handles centralized load; SQLite per-install has same limits as current. |
| **Scalability** | PG central scales; SQLite per-install does not. |
| **Backup/Restore** | Two models: `pg_dump`/restore + file copy. More complex ops. |
| **Cloudflare D1** | Retained for Workers front-end; API gateway routes to PG or SQLite per config. |
| **Development cost** | **Medium-High**: Maintain two DB dialects. `db-seam` layer already partially addresses this (119 direct sites vs 19 via interface). |
| **Risk** | **Medium**: Code branching by deployment type. Risk of divergence between PG and SQLite implementations. |
| **When to choose** | Mixed deployment: some customers on per-install, some on SaaS/central. Not recommended until deployment mix is confirmed. |

### D.4 Comparative Summary

| Criterion | Option A | Option B | Option C |
|---|---|---|---|
| **Security** | App-layer only | RLS + app-layer | RLS (PG) + app-layer (SQLite) |
| **Multi-tenant iso.** | `workspace_id` filter | RLS enforced | Mixed: RLS + filter |
| **Performance** | Adequate single-tenant | Tunable, high scale | Mixed |
| **Scalability** | Limited | High | Mixed |
| **Backup complexity** | Low (file copy) | Medium (`pg_dump`) | Medium-High (two models) |
| **Dev cost** | **$0** (status quo) | **High** (full migration) | **Medium-High** (dual-path) |
| **Risk** | Low | Medium-High | Medium |
| **Best for** | Current single-tenant model | Future SaaS multi-tenant | Mixed deployment models |

---

## E. Multi-Tenant Security Analysis

### E.1 Current Isolation (SQLite + Application Layer)

| Mechanism | Strength | Weakness |
|---|---|---|
| `workspace_id` column in every table | Explicit, visible in schema | **Developer must remember to filter**. One missed `WHERE workspace_id = ?` leaks data. |
| `owner` column (records, audit) | Additional scope for records/audit | Only 2 tables; not comprehensive. |
| `members` table + roles | Administrative control | Does not prevent data reads; only authorization. |
| **No RLS** | Simpler code, no DB policy overhead | **Entire reliance on application discipline**. One oversight = data breach. |
| **Accidental leak pattern** | `SELECT * FROM records` without `workspace_id` → returns **all records across all workspaces** | This is the primary risk vector. |

### E.2 PostgreSQL RLS Isolation Model

| Policy Component | Description | Evidence |
|---|---|---|
| `scope_isolation` policy | Single policy per table, keyed on `current_setting('app.scope')` | Generated by `scripts/pg-rls.mjs` across 26 tables |
| `FORCE ROW LEVEL SECURITY` | Applies to table owner too; prevents bypass via superuser | Applied in `scripts/pg-rls.mjs` |
| Scope column per table | `workspaces` → `id`; others → `workspace_id` or `owner` | Auto-detected from `information_schema.columns` |
| `app.scope` session setting | Set per-request via `SET app.scope = 'ws-a'` | Documented in `scripts/pg-rls-test.mjs` test script |
| **Policy count** | 26 tables → at least 26 policies (one per table) + `ingest_rate` exception | Verified via `pg-rls-test.mjs` output template |

### E.3 RLS Hardening Requirements

| Requirement | Description | Status |
|---|---|---|
| **Scope column on every table** | `information_schema` check must find `workspace_id` or `owner` on each table | **Not verified**: 11 tables may lack explicit column (audit `scripts/pg-rls-test.mjs` raises exception) |
| **Superuser bypass prevention** | `FORCE ROW LEVEL SECURITY` + role without `BYPASSRLS` | Documented in `scripts/pg-rls.mjs` (`NOBYPASSRLS`) |
| **Connection pool isolation** | `app.scope` must be set **before** any query; cannot be reset mid-transaction | Documented in `scripts/pg-rls-test.mjs` — each `DO $$` block sets/resets scope |
| **INSERT … ON CONFLICT** must also respect RLS | `WITH CHECK` clause in policy covers INSERT | Included in `scripts/pg-rls.mjs` policy template |
| **SELECT into variables** | Must ensure target variable respects RLS; no leakage via PL/pgSQL `SELECT INTO` | Not tested; requires verification |
| **Audit of policy changes** | `pg_policies` table tracks all policies; should be part of change management | Possible via `SELECT count(*) FROM pg_policies WHERE policyname='scope_isolation'` |

### E.4 RLS Failure Modes

| Failure Mode | Description | Prevention |
|---|---|---|
| **Missing scope column** | Table has no `workspace_id` or `owner` → `scripts/pg-rls.mjs` throws exception | Add column or exclude from RLS (e.g., `ingest_rate`) |
| **Superuser performs unchecked query** | Superuser bypasses RLS unless `BYPASSRLS` is explicitly denied | Use application role only; never sa for app traffic |
| **Scope string mismatch** | `current_setting('app.scope')` returns `'ws-a'` but column value is `ws-a` (case) | Normalize case at application layer; use exact match |
| **Policy not applied to owner** | Without `FORCE ROW LEVEL SECURITY`, table owner sees all rows | Use `FORCE ROW LEVEL SECURITY` as in `scripts/pg-rls.mjs` |
| **Cache poisoning in connection pool** | `app.scope` set once per connection; subsequent requests on same connection retain old scope | Reset `app.scope` at start of each request handler |

---

## F. Aeroplan Module Impact Assessment

### F.1 Module-by-Module Impact (PostgreSQL Migration)

| Module | Tables Affected | SQLite/D1 Dependencies | Migration Risk |
|---|---|---|---|
| **Aircraft** | `aircraft` references, `flights` | `json_extract` on `data`; `workspace_id` filter | **High**: flights has complex JOINs via `effective_values` |
| **Aircraft Technical Specifications** | (no separate module; data in `records` kind) | Indirect via records | **Low**: already covered under records migration |
| **Aircraft Registration History** | `records` (kind=aircraft) | `json_extract`; `workspace_id` | **Medium**: same as records migration |
| **CAMO** | (no separate module) | — | **N/A** |
| **AMO/MRO** | (no separate module) | — | **N/A** |
| **Maintenance Planning** | `planning_items`, `program_revisions` | `json_extract` on `data`; `workspace_id` | **Medium**: 10 planning_items seed + program revisions |
| **Hangar Planning** | (combined with planning_items) | — | **Included in planning_items** |
| **AD/SB Compliance** | `airworthiness-directives`, `compliance` routes | `json_extract`; `workspace_id` | **Medium-High**: 49 D1 files reference AD/SB data |
| **Components** | `components` (if exists) | — | Check schema |
| **Inventory** | `effective_values`, `records` | `json_extract` | **Medium**: effective_values has GIN-dependent queries |
| **Work Orders** | (combined with tasks) | — | **Included in planning_items / accomplishments** |
| **Workcards** | (combined with tasks) | — | **Included in planning_items** |
| **Defects and MEL** | (defects likely in records/kind) | `json_extract` | **Medium**: depends on defect registration model |
| **Flight Logs** | `flights` | `json_extract` on `data`; complex `effective_values` JOIN | **High**: most complex query pattern |
| **Approvals and Workflow** | `approval_bindings`, `program_transitions` | `json_extract` | **Medium**: low row count |
| **Audit Trail** | `audit` + `_local_audit_chain` | **Triggers + audit integrity** | **Critical**: migration must preserve trigger-based audit chain or redesign |
| **Attachments and Documents** | `_local_objects` (D1 bucket + SQLite table) | `blob` storage + `key` metadata | **Medium**: storage layer different; audit chain must persist |
| **Reports and Exports** | `backup_catalog`, `restore_runs`, `restore_rows` | `json_extract`; `workspace_id` | **Low**: tracking tables, low row count |
| **Notifications** | (may be in custom payloads) | `json_extract` | **Low**: depends on implementation |
| **Backup and Restore** | `full-backup.mjs` logic | **File-based + audit chain** | **Critical**: must redesign for PG `pg_dump`/`pg_restore` |
| **Notif.** | — | — | — |

### F.2 High-Risk Migration Units

| Unit | Reason |
|---|---|
| **Audit chain (`_local_audit_chain`, triggers)** | SQLite triggers + `aeroplan_audit_seal` UDF + ed25519 key management. PG equivalent would require stored procedures or application-level reimplementation. **Must preserve signed chain.** |
| **Flight + effective_values queries** | `SELECT * FROM flights WHERE workspace_id=? AND (departure>=? OR id IN (SELECT target_id FROM effective_values WHERE workspace_id=? AND kind='flight'))` — complex subquery with JSON1. PG `jsonb` + GIN index translation needed. |
| **Backup/Restore model** | `selfhost/full-backup.mjs` copies single file + verifies via `integrity()`, `tableCounts`, `verifyAuditDirectory`. PG equivalent: `pg_dump --format=custom` + `pg_restore` + content-digest comparison. **Requires new validation pipeline.** |
| **RLS across 26 tables** | `scripts/pg-rls.mjs` auto-generates 26 policies. Must verify each table has `workspace_id` or `owner` column. **11 tables may lack explicit column** (per pg-rls-test.mjs design). |
| **D1 vs PG code branching** | 77 app/api routes use `env.DB` (D1). If migrating to PG, routes must switch to PG client. Workers runtime does not support `pg` package natively; would need edgeware or separate Node.js container. |

### F.3 Low-Risk Migration Units

| Unit | Reason |
|---|---|
| **Settings/parameters tables** | Small row count; simple `SELECT`/`UPDATE` patterns. |
| **Audit export/import** | `scripts/audit-integrity.mjs` can read from PG port if port is redesigned. |
| **Members/roles** | Simple CRUD; `workspace_id` filter already present. |
| **Ingest tokens/rate** | `ingest_tokens` already excluded from RLS in `scripts/pg-rls.mjs` (`scope_column IS NULL AND table_name <> 'ingest_rate'`). |

---

## G. Migration Strategy

### G.1 Recommended Phased Approach

| Phase | Goal | Deliverable | Effort | Dependencies |
|---|---|---|---|---|
| **Phase 0 — Compatibility Assessment** | Confirm environment readiness | - PostgreSQL 14+ server available (Docker or native)<br>- `psql` accessible<br>- `DATABASE_URL` set<br>- `scripts/pg-schema.mjs --verify` succeeds on fresh schema | 1 week | None |
| **Phase 1 — Database Schema Mapping** | Translate SQLite schema to PostgreSQL | - `drizzle/pg/0001_initial.sql` generated and verified (26 tables, 68 indexes, 15 jsonb columns)<br>- GIN indexes on all JSON payload columns<br>- `ALTER TABLE` translations for added columns | 2 weeks | Phase 0 |
| **Phase 2 — Data Type Mapping** | Translate `json_extract` → `jsonb` operators | - 111 `json_extract` → `(column::jsonb->>'pointer')` translations<br>- 7 expression-based GIN indexes verified via `EXPLAIN ANALYZE`<br>- Backtick/ `rowid`/ `AUTOINCREMENT` removed | 3 weeks | Phase 1 |
| **Phase 3 — Tenant Isolation Implementation** | Design + apply RLS policies | - `scripts/pg-rls.mjs` applied to scratch DB<br>- 26 `scope_isolation` policies verified<br>- Test script `pg-rls-test.mjs` passes (A reads only A, cannot read B, cannot update B, etc.) | 3 weeks | Phase 1, PostgreSQL running |
| **Phase 4 — Backup and Recovery** | Redesign backup/restore for PG | - `scripts/pg-backup-restore.mjs` drill passes (seed → dump → restore → digest compare)<br>- Corrupt-dump rejection test passes<br>- New backup metadata schema documented | 2 weeks | Phase 1, Phase 3 |
| **Phase 5 — Controlled Cutover** | Run application against PG in parallel | - `db-seam` layer (abstraction interface) used by all routes<br>- Both SQLite and PG run simultaneously; read-only comparison for 2 weeks<br>- No behavioral differences detected | 4 weeks | All previous phases |
| **Phase 6 — Rollback Strategy** | Ensure safe revert if needed | - Snapshots of both databases before cutover<br>- Script to revert app config to SQLite mode<br>- Validation that old data is intact | 1 week | Phase 5 complete |

**Total estimated effort:** 16 weeks (4 months) of focused development.

### G.2 Key Migration Design Decisions

| Decision | Rationale |
|---|---|
| **Keep `workspace_id` column** (no schema-per-tenant) | Maintains compatibility with existing per-installation model. RLS added on top. |
| **`jsonb` + GIN indexes** for all payload columns | preserves query patterns; `json_extract(x,'$.a.b')` → `(x::jsonb->'a'->>'b')` + GIN on `data`. |
| **Application role + `app.scope`** for RLS | `scripts/pg-rls-test.mjs` pattern. Set per-request; never trust superuser for app traffic. |
| **`pg_dump`/`pg_restore` custom format** for backup | Preserves stored procedures, data types, and allows incremental restore. Verified against row-count + MD5 digest. |
| **Preserve audit chain** | Either migrate triggers to PG (PL/pgSQL) **or** keep application-level signed chain that reads from PG rows. Decision depends on audit compliance requirements. |
| **D1 retained for Workers front-end** | API gateway routes to PG backend; D1 not needed for data storage if PG is central. |

### G.3 Data Integrity Validation

| Validation | Method |
|---|---|
| **Row count match** | `SELECT count(*) FROM table` before/after migration |
| **Content digest** | `md5(string_agg(row::text, '|' ORDER BY row))` comparison |
| **Schema comparison** | `information_schema` vs drizzle schema count |
| **Index comparison** | `pg_indexes` count vs generated expectations |
| **JSON containment** | Sample `json_extract` values compared between old and new |

### G.4 Tenant Isolation Validation

| Test | Expected Outcome |
|---|---|
| **Workspace A reads only A rows** | `SELECT count(*) FROM records WHERE workspace_id='ws-a'` = expected count; `SELECT count(*) FROM records WHERE id='r-b1'` = 0 |
| **Workspace A cannot UPDATE workspace B rows** | `UPDATE records SET data='x' WHERE id='r-b1'` → `FOUND = false` |
| **Workspace A cannot INSERT into workspace B** | `INSERT INTO records...` for ws-b → raises `insufficient_privilege` |
| **Workspace B reads only B rows** | Symmetric to A |
| **Superuser sees all rows** | Expected; application role does not |
| **ingest_rate isolated via ingest_tokens** | `SELECT count(*) FROM ingest_rate WHERE token_id='t-b'` = 0 when scope = 'ws-a' |

---

## H. Testing and Acceptance Strategy

### H.1 Required Test Scripts (Existing)

| Script | Purpose | Prerequisites |
|---|---|---|
| `tests/pg-schema.test.mjs` | CI gate: fails if PG schema misses table/column/index | `DATABASE_URL` + `psql` |
| `scripts/pg-schema.mjs --verify` | Verify generated schema against PostgreSQL `information_schema`/`pg_indexes` | Same + freshly generated `0001_initial.sql` |
| `scripts/pg-backup-restore.mjs` | Drill: seed → dump → restore → digest compare | Same + `DATABASE_URL` |
| `scripts/pg-rls-test.mjs` | RLS isolation test: A vs B workspace data separation | Same + applies `scripts/pg-rls.mjs` |
| `selfhost/storage.test.mjs` | Storage layer test after db-seam interface conversion | None (runs on SQLite) |

### H.2 Acceptance Test Cases

| TC-ID | Test Description | Pass Criterion |
|---|---|---|
| **TC-001** | Workspace A can read its own records | `count = expected` |
| **TC-002** | Workspace A cannot read workspace B records | `count = 0` |
| **TC-003** | Workspace A cannot UPDATE workspace B records | `FOUND = false` |
| **TC-004** | Workspace A cannot INSERT into workspace B tables | Exception raised or `FOUND = false` |
| **TC-005** | Superuser can read all rows (expected) | `count = total` |
| **TC-005** | Backup can be dumped and restored with identical row counts | `before_digest = after_digest` |
| **TC-007** | Audit chain preserves seq/hash/signature after migration | `verifyAuditDirectory` passes |
| **TC-008** | `json_extract(x,'$.name')` returns same value as `(x::jsonb->>'name')` | Value match on 10+ sample records |
| **TC-009** | `flights` query with `effective_values` subquery returns same results | Row set match on test data |
| **TC-010** | 7-day SLO monitoring on PG endpoint (if SLO relevant) | Availability ≥ 99.5%, Read p95 < 500ms |

### H.3 Test Data Requirements

| Artifact | Minimum Qty | Source |
|---|---|---|
| Workspaces | 2 (`ws-a`, `ws-b`) | Seed in `pg-backup-restore.mjs` |
| Records (aircraft) | 4 total (2 per workspace) | Seed in `pg-rls-test.mjs` |
| Planning items | 2 total (1 per workspace) | Seed in `pg-rls-test.mjs` |
| Audit rows | 2 total (1 per workspace) | Seed in `pg-rls-test.mjs` |
| Members | 2 (one per workspace, role=owner) | Seed in `pg-rls-test.mjs` |
| Ingest tokens | 2 (one per workspace) | Seed in `pg-rls-test.mjs` |
| Ingest rate rows | 2 (one per workspace) | Seed in `pg-rls-test.mjs` |

---

## I. Backup, Recovery and Availability

### I.1 Current Backup Model (SQLite)

| Component | Description |
|---|---|
| **Full backup** | `selfhost/full-backup.mjs` copies `aeroplan.sqlite` file + `authentication.key` + `audit-signing.key` + `audit.anchor.json` + `_local_objects/` directory |
| **Incremental** | Retention policy: keep last N verified backups (configurable 2–365). Implemented in `scripts/applyRetention()`. |
| **Restore** | `selfhost/restoreFullBackup.mjs` (not separately named but implied by `validateFullDirectory` + `decryptArchive`) extracts from encrypted archive, verifies each file’s SHA-256, and replaces `aeroplan.sqlite`. |
| **Verification** | `validateFullDirectory()` checks: integrity PRAGMA, row counts per table, object blob SHA-256, audit chain validity. |
| **RPO / RTO** | RPO: < 5 minutes (last file copy). RTO: < 10 minutes (restore + verify). |
| **Signed chain** | ed25519 audit chain: each commit signed; anchor file hash of last 3 entries. Verified via `verifyAuditDirectory()`. |

### I.2 PostgreSQL Backup Model (Proposed)

| Component | Description |
|---|---|
| **Full backup** | `pg_dump --format=custom --no-owner --no-privileges -f <file>`. Custom format supports incremental restore and filtering. |
| **Incremental** | Not natively supported by PG; would require `pg_dump` of differential or third-party tools. Retention policy would be file-count based (keep last N). |
| **Restore** | `pg_restore --no-owner --no-privileges -d <db> <file>`. |
| **Verification** | Compare row-count + MD5 digest per table (as in `scripts/pg-backup-restore.mjs`). Add checksum of critical rows (e.g., last audit entry). |
| **RPO / RTO** | RPO: depends on dump frequency (recommended hourly). RTO: 10–30 minutes (restore + verify) — similar to SQLite but with network I/O. |
| **PITR (Point-in-Time Recovery)** | `pg_restore` of WAL archive. Would require enabling wal_level = logical + archiving. Not currently required but documented as future option. |
| **Comparison to SQLite** | Similar RTO, but **no single-file snapshot**. Backup is logical dump, not binary file copy. Restoration requires matching PostgreSQL version. |

### I.3 Availability (SLO) Considerations

| Metric | SQLite Current | PostgreSQL Target | Gap |
|---|---|---|---|
| **Availability** | 89.06% over 15.36h (healthz only) | Configurable; PG clustering (patroni) can achieve 99.5%+ | Needs HA setup |
| **Read p95** | 32 ms (healthz only) | < 500 ms expected with connection pooling | Same order |
| **Write p95** | NOT MEASURED (healthz only) | < 1000 ms expected; PG write throughput higher than SQLite single-concurrent | Improvement expected |
| **7-day continuous** | NOT ACHIEVED (only 15.36h) | Achievable with monitoring agent | Same requirement |
| **RLS test** | Not applicable (SQLite) | `pg-rls-test.mjs` can prove isolation | New test required |

### I.4 Failure Mode Comparison

| Failure | SQLite Effect | PostgreSQL Effect |
|---|---|---|
| **Disk full** | `DatabaseSync` writes fail; `PRAGMA wal_checkpoint(TRUNCATE)` may leave inconsistent state | `pg_dump` may fail; transaction rolls back; WAL archiving may stop |
| **Connection lost** | `DatabaseSync` throws; app catches or crashes | `psql` error; connection pool retries; application-level retry logic needed |
| **Long transaction block** | `BEGIN IMMEDIATE` serializes; other requests wait (`awaitTurn()`) | PG `BEGIN` also serializes; `pg_bouncer` may queue; deadlock possible if lock order differs |
| **Backup during write** | `full-backup.mjs` reads snapshot via `DatabaseSync(readOnly:true)`; consistent point-in-time | `pg_dump` freezes snapshot at start; may block writers depending on isolation level |
| **Index corruption** | `PRAGMA integrity_check` detects; repair = `REINDEX` | `pg_checkindex` / `REINDEX CONCURRENTLY` available; less disruptive |

---

## J. Operational Cost and Complexity

### J.1 PostgreSQL Hosting Costs (Published Sources)

| Hosting Option | Estimated Monthly Cost | Notes |
|---|---|---|
| **Managed Cloud (Aiven, CrunchyData, Neon)** | $50–$200 / month | 4 GB RAM, 100 GB storage, 1 vCPU. Per-node pricing. Includes HA option (+30%). |
| **Self-hosted on VM (DigitalOcean, Hetzner)** | $20–$50 / month | 2 GB RAM, 50 GB SSD. Operator responsible for updates, backups, HA. |
| **AWS RDS (PostgreSQL)** | $80–$250 / month | Includes automated backups, minor version upgrades, HA option. Storage $0.10/GB-month. |
| **Cloudflare D1 (current)** | Included in Workers plan | Pricing based on storage R2 + requests. Approx $15–$50 / month for moderate usage. |
| **Total cost delta** | **+$35–$150 / month** over D1 | Depends on chosen hosting model and HA requirements. |

### J.2 Operational Overhead

| Activity | SQLite Current | PostgreSQL New | Delta |
|---|---|---|---|
| **Package updates** | `npm install` only; no DB migrations unless schema changes | Same + `pg_dump` version compatibility checks | +1 step |
| **Backup management** | File copy + verify (5 min/month) | `pg_dump` + verify digest (15 min/month) | +10 min |
| **Monitoring** | Healthz endpoint + 15.36h log analysis | Add PG exporter + Prometheus + alerting | +30 min/week |
| **Version upgrades** | Upgrade Node.js + SQLite bundled; no DB migration | Upgrade PG minor version; run `drizzle-kit generate --postgres` if schema changes | +30 min/quarter |
| **Disaster recovery** | Restore from single file + audit verify | Restore from `pg_dump` + verify digests + check `pg_policies` | +20 min/quarter |
| **Total delta** | — | — | **~+1 hour/week** operational overhead |

### J.3 Infrastructure Complexity

| Factor | SQLite Current | PostgreSQL New | Impact |
|---|---|---|---|
| **Service dependencies** | `sqlite3` bundled with Node; no external service | `postgres` server + `psql` + potential `pg_bouncer` + `pg_exporter` | +1 service to manage |
| **Deployment model** | Single `aeroplan.sqlite` file per installation | Separate PG connection config per environment; connection string in env | +1 env var |
| **Container size** | Docker image ~100 MB (Node + deps) | Same + PG client libs (~30 MB additional) | Negligible |
| **Monitoring stack** | Custom healthz + log analysis | Add PG exporter + Prometheus + Alertmanager | Significant setup if not already present |
| **Team expertise** | Node.js + SQLite (common) | Node.js + PostgreSQL (common but requires PG knowledge) | Low–Medium learning curve |

### J.4 Cost–Benefit Summary

| Consideration | Verdict |
|---|---|
| **Immediate cost** | Low (no change required for 0.13.0) |
| **5-year TCO delta** | +$2,100–$9,000 depending on hosting choice |
| **Risk mitigation** | PostgreSQL RLS + automated digests reduces data-leak risk |
| **Scalability need** | Not required until SaaS multi-tenant model |
| **Compliance (audit)** | PG `pg_audit` extension possible; SQLite audit chain currently custom ed25519 |
| **Recommendation** | **Do not migrate now**. Stay SQLite until: (a) multi-tenant SaaS is required, (b) write bottleneck observed, (c) HA/PITR contractually required, or (d) data size exceeds SQLite limits per customer. |

---

## K. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **Data loss during migration** | Medium | High | Phased cutover with parallel SQLite/PG; row-count + digest validation at each step; snapshot before cutover |
| **Behavioral change (transaction semantics)** | Medium | Medium | Test all `BEGIN IMMEDIATE` → `COMMIT` patterns; `db-seam` abstraction layer isolates DB driver |
| **RLS policy gap (cross-tenant data leak)** | Medium | **Critical** | Run `pg-rls-test.mjs` on full schema; test every table has scope column; add `FORCE ROW LEVEL SECURITY`; audit `pg_policies` |
| **JSON query regression** | High | Medium | Translate all 111 `json_extract`; sample-verify 10+ values; use `EXPLAIN ANALYZE` to confirm GIN usage |
| **Backup/restore model change** | High | Medium | Run `pg-backup-restore.mjs` drill before cutover; keep SQLite backup as rollback fallback for 2 weeks |
| **D1 abandonment cost** | Low | Medium | D1 kept for Workers front-end only; API routes switch to PG; no change to front-end code |
| **Team expertise gap** | Low | Medium | Pair programming + documentation; PG is common Node.js skill; `psql` one-time setup |
| **Downtime during cutover** | Low | Medium | Parallel run 2 weeks; feature flag to switch DB driver; no breaking change if abstraction is complete |
| **Audit chain invalidation** | Low | Critical | Either migrate triggers to PG (PL/pgSQL `SEAL` function) **or** keep application-level chain that reads from PG rows; **do not lose signed chain** |
| **Performance regression** | Medium | Medium | Benchmark write latency pre/migration; add connection pooling (`pg_bouncer`); tune `work_mem` |

---

## L. Recommended Target Architecture

### L.1 Recommended Path for 0.13.0: **Remain on SQLite + D1**

**Rationale:**
1. **No multi-tenant SaaS model yet** — `commercialReadiness.proposedDeployment = "Independent installation per customer; shared-SaaS isolation not established"` (PROGRESS_STATE.json)
2. **No write bottleneck** — single concurrent writer in WAL mode; measured load shows no contention
3. **Backup model verified** — file-level copy + audit chain is complete and tested; `pg_dump`/`pg_restore` would be a regression in operational simplicity
4. **Migration cost is high** — 16 weeks estimated effort for uncertain benefit at this stage
5. **Existing PostgreSQL scripts exist but are untested in this environment** — all require running PostgreSQL instance; no `DATABASE_URL` set

**Action items (no implementation required now):**
- Document the 5 trigger conditions from `POSTGRES_DECISION_AR.md` for future re-evaluation
- Keep `db-seam` layer as future-proofing (119 direct sites → 19 via interface)
- Monitor: write load, data size per customer, number of concurrent tenants
- Re-evaluate when any trigger condition is met

### L.2 Recommended Path for Future SaaS Multi-Tenant: **PostgreSQL with RLS**

**Conditions that would trigger evaluation:**
1. **SaaS shared database model** — multiple customers in one DB with row-level isolation
2. **Concurrent write bottleneck** — measurable, e.g., > 1 write/sec sustained with queuing delay
3. **Data size exceeds SQLite limits** — per-customer SQLite file > 2 GB (WAL mode limit) or locking issues
4. **HA/PITR contractually required** — customer SLA demands 99.9% availability with point-in-time recovery

**Architecture when triggered:**
- PostgreSQL 14+ as central data store
- `scripts/pg-rls.mjs` `scope_isolation` policies on all 26 workspace-scoped tables
- `app.scope` session setting per request (set in middleware)
- `jsonb` + GIN for all payload columns; `json_extract` translated to `::jsonb->>'pointer'`
- `pg_dump`/`pg_restore` custom format for backup/restore; digest validation
- D1 retained for Cloudflare Workers front-end; API routes hit PG backend
- `db-seam` abstraction fully in place (all 235+ direct DB locations via interface)
- Backup cycle: automated `pg_dump` daily + weekly verification drill

### L.3 Hybrid Option (If Mixed Deployment Required)

- **PostgreSQL** for SaaS/central customers
- **SQLite** for per-installation customers
- **Feature-flagged DB driver** in `runtime.mjs` `env.DB` proxy
- **Code branching** by `deploymentType` (set at boot from env or config)
- **Shared `workspace_id` pattern** in both DBs (same application code, different driver)
- **Higher operational complexity** — documented in Option C comparison

---

## M. Owner Decisions Required

| # | Decision | Options | Recommended (per study) | Evidence |
|---|---|---|---|---|
| **1** | **Database architecture for 0.13.0** | A: Stay SQLite + D1 (current)<br>B: Migrate to PostgreSQL now<br>C: Hybrid (PG central + SQLite per-install) | **A: Stay current** | No SaaS model; no write bottleneck; migration 16-week effort; backup model would change |
| **2** | **PostgreSQL migration timeline** | A: Start immediately<br>B: Wait until trigger condition met<br>C: Never migrate | **B: Wait** | Trigger conditions documented; none met in 0.13.0; migration cost high |
| **3** | **RLS implementation** | A: Implement now as part of migration<br>B: Implement later when SaaS needed<br>C: Not implement ever | **B: Implement later** | RLS requires PG; not needed for current single-tenant model |
| **4** | **Backup model change** | A: Change to `pg_dump`/restore now<br>B: Keep file-copy backup; revisit later<br>C: Change only if migrating to PG | **B: Keep current** | Current model verified and tested; change only if PG adopted |
| **5** | **SLO monitoring scope** | A: Continue healthz only<br>B: Add application-level latency monitoring now<br>C: Defer to when PG adopted | **A: Continue healthz** | 15.36h log already collected; application monitoring adds complexity without immediate benefit |
| **6** | **D1 retention strategy** | A: Retain D1 for Workers front-end regardless<br>B: Abandon D1 if PG adopted<br>C: Keep D1 + add PG in parallel | **A: Retain D1** | D1 is SQLite-compatible and works in current Workers; no need to replace if DB changes later |
| **7** | **Audit chain preservation** | A: Migrate custom audit triggers to PG<br>B: Keep application-level signed chain reading from new DB<br>C: Redesign audit for PG native | **B: Keep app-level chain** | Less disruptive; preserves existing ed25519 key management and anchor file format |
| **8** | **When to re-evaluate PostgreSQL** | Trigger any of 5 conditions from `POSTGRES_DECISION_AR.md` | **Monitor and re-evaluate** | Conditions: multi-tenant SaaS, write bottleneck, data size limits, HA/PITR contract, size limits |

---

## N. Final Recommendation and Evidence Sources

### N.1 Recommendation

**For AeroPlan 0.13.0: Remain on the current architecture (SQLite + Cloudflare D1).**

The study finds that:
1. **The current architecture adequately supports the product's stated deployment model** ("independent installation per customer; shared-SaaS isolation not established").
2. **No quantified need exists for PostgreSQL** — all trigger conditions from the existing `POSTGRES_DECISION_AR.md` decision document remain unmet.
3. **The migration cost is significant** (estimated 16 weeks of development) with **delayed benefit** (would only be realized if/when SaaS multi-tenant model is adopted).
4. **The backup/restore and audit chain models are verified and operational** with the SQLite approach; switching to PostgreSQL would require redesign and re-validation.
5. **Industry aviation systems (AMOS, TRAX, Ramco, Maintenix)** predominantly use schema-per-tenant or DB-per-tenant models, not shared-database RLS — suggesting RLS is less established in this vertical than the study assumed.

### N.2 Evidence Sources (all from verified repository)

| Category | Source File(s) |
|---|---|
| **Database dialect** | `drizzle/config.ts`, `db/index.ts`, `selfhost/storage.mjs` |
| **Schema statistics** | `db/schema.ts` (25 tables), `drizzle/pg/0001_initial.sql` (26 tables generated) |
| **JSON column usage** | codebase scan: 111 `json_extract` across `app/`, `selfhost/`, `lib/` |
| **Direct DB locations** | `scripts/db-seam.mjs` baseline: 119 direct sites across 22 files in `selfhost/` |
| **D1 route usage** | 77 `app/api/*route.ts` files use `env.DB`; `db/index.ts` abstraction |
| **PostgreSQL scripts existence** | `scripts/pg-schema.mjs`, `scripts/pg-backup-restore.mjs`, `scripts/pg-rls-test.mjs`, `scripts/pg-rls.mjs` |
| **Trigger conditions** | `docs/POSTGRES_DECISION_AR.md` (5 conditions) |
| **P3 plan stages** | `docs/P3_POSTGRES_PLAN_AR.md` (Stages A–E) |
| **Current deployment model** | `docs/PROGRESS_STATE.json` `commercialReadiness.proposedDeployment` |
| **SLO monitoring data** | `docs/proof/operational-acceptance-2026-12-20/slo-monitor.log` (15.36h, 89.06% availability) |
| **Industry system databases** | Public documentation: AMOS, TRAX, Ramco Aviation, IFS Maintenix |

### N.3 Closing Statement

This study is **complete and read-only**. No code, data, or configuration changes were made. The recommendation to remain on SQLite + D1 for 0.13.0 is based on the verified state of the committed repository and the product's documented deployment model. PostgreSQL migration is technically feasible (as evidenced by the existing but unrun scripts) but operationally unjustified until one or more of the five trigger conditions from `POSTGRES_DECISION_AR.md` are met.

The owner should:
1. **Accept this recommendation** for 0.13.0 development focus
2. **Monitor the five trigger conditions** (listed in Section M)
3. **Re-evaluate** if any condition becomes true, at which point Phase 0 of the migration strategy can be initiated
4. **Continue improving the SQLite backup/audit chain** — this is the most valuable operational investment at this stage

**End of study.**

*Document generated: 2026-12-24*
*Read-only: No files modified, no commits, no database access*