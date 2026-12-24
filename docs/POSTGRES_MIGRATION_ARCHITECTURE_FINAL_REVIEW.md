# AeroPlan – PostgreSQL Migration Architecture Final Review

**Type:** Final read-only review. No code, schema, configuration, data, migration, or deployment change was made. This is the last analysis stage for the PostgreSQL migration topic; the next project activity is actual AeroPlan development under the owner's direction.

**Date:** 2026-12-24
**Repository:** `shammout89/airplan1` (branch `main`, HEAD `9350a40`)
**Basis:** `docs/POSTGRES_MIGRATION_ARCHITECTURE_STUDY.md`, `docs/POSTGRES_MIGRATION_ARCHITECTURE_CORRECTIVE_REVIEW.md`, code inspection, official documentation, and runtime verification on a temporary PostgreSQL 18.6 instance (created and removed during this review; no existing database was modified).

---

## 1. Executive Conclusion

PostgreSQL migration is **not recommended now**. AeroPlan should continue on SQLite for self-hosted deployments and Cloudflare D1 for Workers deployments. PostgreSQL remains a future option, to be re-evaluated only when measurable operational or commercial triggers are met. The existing PostgreSQL scripts were verified at runtime where safe (RLS isolation, logical backup/restore, schema translation) and their limits are now documented. No migration or implementation was performed.

Finding labels used: **VERIFIED**, **CORRECTED**, **INCOMPLETE**, **UNVERIFIED**, **NOT APPLICABLE**.

---

## 2. Final Corrections to the Original Study and Corrective Review

| Item | Status | Detail |
|---|---|---|
| Study claims "119 direct DatabaseSync locations across 22 files" | **CORRECTED** | Current state: 0 direct sites across 24 non-exempt selfhost files (ratcheted via 5 commits). Historical baseline was 119 (commit `774832e`, 2026-11-30). Source: `scripts/db-seam.mjs` output on 2026-12-24. |
| Study claims "84 route files use env.DB" | **CORRECTED** | Actual: 76 of 77 route files contain `env.DB` (242 total occurrences). Source: node traverse of `app/api/`. |
| Study claims "14 migrations" | **CORRECTED** | 21 numbered migrations (0000–0020) + 9 meta snapshots. Source: `drizzle/` listing. |
| Study claims "3/4 aviation systems use schema/DB-per-tenant" | **CORRECTED** | Withdrawn. Primary sources: AMOS supports Oracle/PostgreSQL/Sybase (not SQL Server); TRAX uses Oracle with multi-company in one DB; IFS Maintenix uses Oracle RDS; Ramco DB engine unconfirmed. Sources: https://amosng.swiss-as.com/technology-foundations, https://help.trax.aero/WebHelp2/46533.htm, https://docs.aws.amazon.com/reference-architecture-diagrams/latest/maintenix-implementation/maintenix-implementation.html (accessed 2026-12-24). |
| Study claims "11 tables may lack scope column" for RLS | **CORRECTED** | `scripts/pg-rls.mjs` auto-detects scope column from `information_schema.columns` and raises an exception if a non-`ingest_rate` table lacks `workspace_id`/`owner`. All 26 tables in `drizzle/pg/0001_initial.sql` have `workspace_id`, `owner`, or are `workspaces` (keyed on `id`). `ingest_rate` is token-scoped via `ingest_tokens`. |
| Study says "No native PostgreSQL driver in Workers runtime" | **CORRECTED** | Cloudflare Hyperdrive enables PostgreSQL from Workers using `node-postgres` (pg >= 8.16.3) with `nodejs_compat` and compatibility date >= 2024-09-23. Drizzle + Postgres.js pairing is **not** supported over Hyperdrive. Source: https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/ (accessed 2026-12-24). |
| Study "jsonb columns: 15" vs corrective review "34 occurrences" | **CORRECTED** | 15 actual `jsonb`-typed columns (runtime `--verify` confirmed 15). The "34" figure was a string count of `jsonb` tokens in the generated SQL file. Source: `scripts/pg-schema.mjs --verify` output: "15 jsonb columns". |
| Study "json_extract → jsonb" translation | **VERIFIED** | `scripts/pg-schema.mjs` `translate()` converts `json_extract(col, '$.pointer')` to `(col::jsonb->>'pointer')`. Runtime `--verify` passed: 26/26 tables, 77 indexes (36 translated + 15 GIN), 15 jsonb columns. |
| SLO: "89.06% availability, p95 32ms, 15.36h" | **VERIFIED** | Log analysis: 704 lines, 627 status 200, 77 socket-hang-up errors, 89.06% availability, p95 = 33ms, p99 = 136ms, max = 2329ms, span 15.36h (Dec 19 15:44 – Dec 20 07:06 UTC). Source: `docs/proof/operational-acceptance-2026-12-20/slo-monitor.log`. |
| 16-week migration estimate | **CORRECTED** | Classified as a **preliminary planning estimate**, not a committed delivery timeline. No defensible engineering-hours or staffing breakdown exists. Source: `docs/POSTGRES_MIGRATION_ARCHITECTURE_STUDY.md` section A and corrective review section 5. |

---

## 3. RLS Security Findings

### Verified at runtime (temporary PostgreSQL 18.6 instance, 2026-12-24)
- `scripts/pg-rls-test.mjs` exited with `ok: true`; 26 `scope_isolation` policies created; all checks passed: workspace A reads only A, cannot read/update/insert into B, no-scope reads nothing, workspace B reads only B, superuser sees all rows, `ingest_rate` isolated via `ingest_tokens`. Source: runtime run on 2026-12-24.
- `FORCE ROW LEVEL SECURITY` is applied to every table in `scripts/pg-rls.mjs` (`ALTER TABLE ... FORCE ROW LEVEL SECURITY`). Source: `scripts/pg-rls.mjs`, lines in the `rlsSql` template.

### Code inspection findings
| Finding | Status | Detail |
|---|---|---|
| `FORCE ROW LEVEL SECURITY` applies to table owner | **VERIFIED** | Official docs: `FORCE ROW LEVEL SECURITY` makes policies apply to owner too. Source: https://www.postgresql.org/docs/current/ddl-rowsecurity.html (accessed 2026-12-24). |
| Superuser and `BYPASSRLS` bypass all RLS | **VERIFIED** | Official docs + runtime test (superuser sees all 4 records). Source: https://www.postgresql.org/docs/current/ddl-rowsecurity.html (accessed 2026-12-24). |
| `aeroplan_app` role creation | **INCOMPLETE** | `scripts/pg-rls.mjs` creates the role with `NOLOGIN NOSUPERUSER NOCREATEDB NOBYPASSRLS` only if it does not already exist (`IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}')`). If a role with that name already exists with unsafe attributes (superuser, `BYPASSRLS`, `CREATEDB`), the script does **not** detect or correct them. **Safety gap.** Source: `scripts/pg-rls.mjs`, role-creation `DO $$` block. |
| Table owner behavior under FORCE RLS | **INCOMPLETE** | The runtime test confirms superuser bypass but does not separately test a non-superuser table owner subject to `FORCE ROW LEVEL SECURITY`. Source: `scripts/pg-rls-test.mjs`. |
| `SET` vs `SET LOCAL` | **INCOMPLETE** | The test uses session-level `SET app.scope = 'ws-a'` (and `RESET app.scope`). Production with connection pooling must use `SET LOCAL` inside a transaction to avoid scope leaking across requests on a reused connection. The corrective review notes this; the test does not validate the `SET LOCAL` pattern. Source: `scripts/pg-rls-test.mjs` (`scopeA` string). |
| Transaction boundaries and connection reuse | **UNVERIFIED** | No runtime test of scope isolation across pooled connections or concurrent sessions. Source: `scripts/pg-rls-test.mjs` (single psql session). |
| All 26 tables covered by isolation tests | **INCOMPLETE** | Runtime test created 26 policies but only exercised isolation on 6 tables: `records`, `planning_items`, `audit`, `members`, `ingest_rate`, `workspaces`. The other 20 tables have policies but no data-isolation assertion. Source: `scripts/pg-rls-test.mjs` (seed + `scopeA` assertions). |
| Access paths not covered | **INCOMPLETE** | No tests for views, functions, or additional access paths that could bypass RLS; no per-table UPDATE/DELETE/WITH CHECK coverage beyond `records`. Source: `scripts/pg-rls-test.mjs`. |
| RLS production-ready claim | **NOT APPLICABLE** | RLS is **not** production-ready: isolation verified only on 6 of 26 tables, `SET LOCAL` pattern untested, connection-pool isolation unverified. |

---

## 4. Backup, Restore and PITR Findings

### Verified at runtime (temporary PostgreSQL 18.6 instance, 2026-12-24)
- `scripts/pg-backup-restore.mjs` exited with `ok: true`: 26 tables, 37 rows, custom-format dump (46,251 bytes), restore succeeded, row-count and MD5 digest matched for every table, truncated dump rejected by `pg_restore`. Source: runtime run on 2026-12-24.

### Findings
| Finding | Status | Detail |
|---|---|---|
| `pg_dump` custom format + `pg_restore` logical backup/restore | **VERIFIED** | Runtime test passed (row count + MD5 per table, corrupt dump rejected). Source: `scripts/pg-backup-restore.mjs`. |
| Incremental physical backup (`pg_basebackup --incremental` + `pg_combinebackup`) | **NOT APPLICABLE** (script scope) | The script does **not** use incremental physical backups. `pg_basebackup --incremental` and `pg_combinebackup` exist in PostgreSQL 18.6 (verified via `--help`), but the drill uses logical `pg_dump`/`pg_restore` only. Source: `scripts/pg-backup-restore.mjs`; `pg_basebackup --help` (accessed 2026-12-24). |
| PITR via WAL archiving (`wal_level`, archive mode, base backup) | **UNVERIFIED** | No runtime test of continuous WAL archiving or point-in-time recovery. The drill is a logical dump/restore, not a physical base backup + WAL replay. Source: `scripts/pg-backup-restore.mjs`. |
| SQLite file-level backup + restore | **VERIFIED** | `selfhost/full-backup.mjs` + `validateFullDirectory()`; restore + verify < 5 minutes. Source: corrective review section B and `selfhost/full-backup.mjs`. |
| Cloudflare D1 Time Travel | **VERIFIED** | Restore to any minute within 7 days (Free) or 30 days (Paid); always on; no extra cost; replaces snapshot backups for production storage subsystem. Source: https://developers.cloudflare.com/d1/reference/time-travel (accessed 2026-12-24). |
| D1 read replication + consistency | **VERIFIED** | Asynchronously replicated read replicas; writes go to primary; Sessions API required for sequential consistency; replica lag possible; `withSession("first-primary")` for latest data; bookmarks for continuity. Source: https://developers.cloudflare.com/d1/best-practices/read-replication (accessed 2026-12-24). |
| Do not equate logical dump/restore with incremental backup or PITR | **CORRECTED** | The drill proves logical backup/restore only. Incremental physical backup and PITR remain unverified. |

---

## 5. SQLite and Cloudflare D1 Findings

| Finding | Status | Detail |
|---|---|---|
| Self-hosted SQLite backup is file-level snapshot + ed25519 audit chain | **VERIFIED** | `selfhost/full-backup.mjs`, `selfhost/audit-integrity.mjs`. Source: repository inspection. |
| Cloudflare D1 max DB size 10 GB (Paid) / 500 MB (Free) | **VERIFIED** | Source: https://developers.cloudflare.com/d1/platform/limits/ (accessed 2026-12-24). |
| D1 query duration 30 s, max row 2 MB, 100 bound params | **VERIFIED** | Source: https://developers.cloudflare.com/d1/platform/limits/ (accessed 2026-12-24). |
| D1 single-threaded per database | **VERIFIED** | Source: https://developers.cloudflare.com/d1/platform/limits/ (accessed 2026-12-24). |
| SQLite WAL: one writer at a time | **VERIFIED** | Source: https://www.sqlite.org/wal.html (accessed 2026-12-24). |
| Generic 2 GB SQLite threshold as mandatory migration trigger | **CORRECTED** | Not a mandatory trigger. Any size threshold must be supported by measured workload and documented operational constraints. Source: task requirement D. |
| D1 read replication consistency requires Sessions API | **VERIFIED** | Without Sessions API, reads go to primary only; sequential consistency requires `withSession`. Source: https://developers.cloudflare.com/d1/best-practices/read-replication (accessed 2026-12-24). |
| D1 Time Travel retention (7/30 days) | **VERIFIED** | Source: https://developers.cloudflare.com/d1/reference/time-travel (accessed 2026-12-24). |

---

## 6. db-seam and PostgreSQL Compatibility Findings

| Finding | Status | Detail |
|---|---|---|
| Zero direct `DatabaseSync` count | **VERIFIED** (scope limited) | Measures only `selfhost/*.mjs` excluding `storage.mjs` and `full-backup.mjs`. Counts patterns `\.sqlite\.prepare\(`, `this\.sql\.prepare\(`, `(?:^|[^.\w])sql\.prepare\(`. Output on 2026-12-24: 0 direct sites, 65 facade sites across 24 files. Source: `scripts/db-seam.mjs`. |
| Exempt files | **VERIFIED** | `storage.mjs` (2 `DatabaseSync`), `full-backup.mjs` (4 `DatabaseSync`). These use `DatabaseSync` directly for backup/audit chain. Source: `scripts/db-seam.mjs` (`EXEMPT` set) and file inspection. |
| D1 `env.DB` covered by db-seam | **NOT APPLICABLE** | db-seam scans only `selfhost/*.mjs`. It does not scan `app/`, `lib/`, or `env.DB` usage in `app/api/` (76 files, 242 occurrences). Source: `scripts/db-seam.mjs` (file list = `readdirSync(selfhost)`). |
| Abstraction supports PostgreSQL semantics | **NOT APPLICABLE** (current) | The facade (`.db.prepare().bind().first()/all()/run()`) mirrors the D1/SQLite API shape. It does not implement a PostgreSQL driver. A PG migration would require re-implementing the facade behind `pg`/Hyperdrive. The seam isolates current SQLite access only. Source: `scripts/db-seam.mjs` comments; `selfhost/storage.mjs`. |
| Remaining SQLite-specific constructs | **VERIFIED** | 111 `json_extract`, 29 `rowid`, 11 `sqlite_master`/`sqlite_schema` references across `app/`, `selfhost/`, `lib/`. Source: code scan (corrective review section 2). |
| `pg-schema.mjs` transformations cover all query patterns | **INCOMPLETE** | `pg-schema.mjs` translates DDL (CREATE TABLE, CREATE INDEX, ALTER TABLE ADD COLUMN, `json_extract` in index predicates) into PostgreSQL DDL. It does **not** translate runtime SQL queries (the 111 `json_extract` in application code). Source: `scripts/pg-schema.mjs` (regex matchers for CREATE TABLE/INDEX/ALTER only). |
| Passing db-seam gate equals PostgreSQL compatibility | **CORRECTED** | No. The gate measures SQLite-direct-site ratchet only. It does not verify PG compatibility. Source: `scripts/db-seam.mjs`. |

---

## 7. Destructive Verification Safety Warning

**Warning: `scripts/pg-schema.mjs --verify` is destructive.**

- The `--verify` branch executes: `run([], 'DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');` then applies `drizzle/pg/0001_initial.sql`. Source: `scripts/pg-schema.mjs`, `--verify` branch.
- This **drops every object in the `public` schema** (tables, indexes, views, functions) of the database pointed to by `DATABASE_URL`.
- Guard check: only verifies `DATABASE_URL` is set (`if (!url) throw Error(...)`). There is **no guard** against production or non-disposable databases, no confirmation prompt, and no database-name allowlist. Source: `scripts/pg-schema.mjs`, `--verify` branch.
- Condition: executes whenever `--verify` is passed with `DATABASE_URL` set. No dry-run mode.
- **Do not run this command against any existing database.** Use only on a database created solely for verification (as done in this review on `aeroplan_verify`, then dropped). Source: task requirement E and this review's runtime practice.

---

## 8. SLO Monitoring Recommendation

The monitoring scope must not remain limited to `/healthz`. Minimum useful measurements for the current SQLite/D1 architecture:

**Self-hosted SQLite:**
- Health endpoint availability and latency.
- Actual application read latency (p50/p95/p99).
- Actual application write latency (p50/p95/p99).
- Database errors and connection failures.
- SQLite busy/locked errors and write contention (count, retry rate).
- Transaction duration.
- Relevant resource and infrastructure signals (CPU, memory, disk I/O).

**Cloudflare D1 (Workers):**
- Health endpoint availability and latency.
- Actual application read latency.
- Actual application write latency.
- D1 query latency and failures (from `D1Result.meta`).
- D1 rows read/written (billing + contention signal).
- Read replication: `served_by_region`, `served_by_primary`, replica lag (if replication enabled).
- Worker errors and timeout rates.

**Rules:**
- Separate measurements by Self-hosted SQLite and Cloudflare D1 (do not aggregate).
- Do not claim SQLite caused the historical outage without evidence (the 89.06% figure came from `/healthz` only; root cause of the 77 socket-hang-up errors is undetermined).
- The 7-day continuous monitoring target is not yet met (only 15.36h collected). Source: `docs/proof/operational-acceptance-2026-12-20/slo-monitor.log`.

---

## 9. Final Architecture Decision

Working decision (unless evidence reveals a critical contradiction):

1. **Continue SQLite for self-hosted deployments.**
2. **Continue Cloudflare D1 for Workers deployments.**
3. **Do not begin PostgreSQL migration now.**
4. **Preserve PostgreSQL as a future architectural option** (scripts, generated schema, RLS design retained).
5. **Re-evaluate only when measurable operational or commercial triggers are met** (multi-tenant SaaS model, concurrent write bottleneck, data size limits, HA/PITR contract, D1 query limits exceeded).
6. **Improve current reliability and read/write observability now**, without waiting for a database migration.

No new database alternatives are introduced. The architecture comparison is not reopened.

---

## 10. Remaining Risks and Explicit Items Not Runtime-Verified

- RLS isolation verified on only 6 of 26 tables; 20 tables have policies but no data-isolation test.
- `SET LOCAL` transaction-scoped pattern not tested; connection-pool isolation not tested.
- Role-attribute safety check missing for pre-existing `aeroplan_app` role.
- PITR (WAL archiving + base backup + replay) not tested.
- Incremental physical backup (`pg_basebackup --incremental`) not tested.
- D1 read replication not exercised in this application.
- Write p95 not measured (only `/healthz` monitored).
- 7-day continuous SLO monitoring not achieved.
- Company data sign-off pending (`docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md`).
- NVDA acceptance incomplete (5 dialogs blocked).
- 62 acceptance cases untested.
- 16-week migration estimate is preliminary (no staffing/hours breakdown).

---

## 11. Closure Statement

No database migration, implementation, schema change, configuration change, production data change, deployment, commit, or push was performed during this review. The only artifact created is this document: `docs/POSTGRES_MIGRATION_ARCHITECTURE_FINAL_REVIEW.md`. Runtime verification used temporary PostgreSQL instances and scratch databases that were removed after verification. The working tree was not modified except for this new untracked file.

**End of final review.** The next project activity moves to actual AeroPlan development under the owner's direction.