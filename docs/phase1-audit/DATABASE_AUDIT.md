# AeroPlan — Database Audit

Read-only review at `485ff7707a7cf82a84124b0c42353f73cbb3ca15` (2026-12-27). No SQL was executed against production or development data. Schema evidence comes from `db/schema.ts`, `drizzle/*.sql`, `drizzle/meta/_journal.json`, `drizzle/pg/0001_initial.sql`, `db/migrations/*.sql`, `selfhost/migrate.mjs`, `selfhost/storage.mjs`, `selfhost/auth.mjs`, and the test files listed below.

**Repair status update (2026-12-27):** F-08 migration runner and metadata issues are repaired in commit `5f04776` and CI-verified by run `52113733284`; see `docs/MIGRATION_RUNNER_GATE.md`. F-09 auth schema baseline is implemented and CI verified in GitHub Actions run 52152857590 (run #990, 2026-12-27, commit `cb77fe9a`); F-09 is `software_verified` (see `docs/AUTH_SCHEMA_BASELINE.md`). The audit text below describes the inspected commit `485ff77` and is kept as history. D1 remains preview-only.

## 1. Database Platforms and Schema Layers

| Layer | Location | Purpose | Observed |
|---|---|---|---|
| SQLite application migrations | `drizzle/0000…0020_*.sql` | Drizzle-generated tables/indexes for self-host + D1 | 20 files, 26 tables, 36 indexes |
| SQLite schema objects | `db/migrations/0.73.0_triggers.sql`, `0.74.0_ad_compliance_history.sql` | Triggers/invariants not expressible as Drizzle table diffs | Applied by selfhost runner via `applySqlMigrations` |
| PostgreSQL candidate schema | `drizzle/pg/0001_initial.sql` | Stage B/C parity target | 26 tables, 36 indexes, 15 JSONB/GIN columns; validated by `tests/pg-schema.test.mjs` (14 checks pass) |
| Runtime auth/security tables | `selfhost/auth.mjs`, `mfa.mjs`, `sso.mjs`, `scim.mjs` | Local accounts, sessions, MFA, SSO state, SCIM tokens | `CREATE TABLE IF NOT EXISTS` at runtime; not in migration runner |
| Audit chain | `selfhost/audit-integrity.mjs` | `_local_audit_chain` + `audit_*` triggers + seal function | Created at runtime by `AuditIntegrity.initialize()` |
| Local object metadata | `selfhost/storage.mjs` | `_local_objects` | Created at `LocalBucket` construction |
| Migration ledger | `selfhost/migrate.mjs` | `_local_migrations(name, digest, applied)` | Checksum guard for applied migrations |

**Important:** runtime self-host uses SQLite only (`selfhost/runtime.mjs` → `LocalDatabase` → `node:sqlite`). Drizzle PostgreSQL schema is a parity/design artifact; no PostgreSQL driver/runtime is present (F-14). Cloudflare uses D1 through `db/index.ts` and `env.DB`.

## 2. Application Tables (26, verified)

Grouped by purpose:

- **Core records/audit:** `records` (id PK, owner, kind, data JSON text, updated), `audit` (id PK, owner, action, created).
- **Workspace/membership:** `workspaces` (id PK, name, owner_user_id, created), `members` (id PK, workspace_id, email, user_id, role, state, created, updated).
- **Approval/workflow aggregates:** `program_revisions`, `accomplishments`, `corrections`, `planning_items`, `extension_items`, `approval_bindings`, `acceptance_checks`, `import_batches`, `settings_versions`.
- **Documents/evidence:** `document_versions` (document_id, revision, storage_key, digest, published, …), `effective_values`.
- **Operations/flights:** `flights`, `counter_versions`.
- **Runtime/backup/recovery:** `backup_catalog`, `restore_runs`, `restore_rows`, `recovery_control`, `write_leases`, `planning_mutex`.
- **Ingest/alerts:** `ingest_tokens`, `ingest_rate`, `alert_receipts`.

Runtime-only tables (not in the 26): `_local_auth_audit`, `_local_auth_meta`, `_local_enrollment`, `_local_login_limits`, `_local_sessions`, `_local_users`, `_local_mfa`, `_local_sso`, `_local_sso_state`, `_local_scim_tokens`, `_local_objects`, `_local_migrations`, `_local_audit_chain`.

## 3. Primary Keys, Unique Constraints, Indexes

- **Primary keys:** present on all 26 application tables (`id TEXT PRIMARY KEY`; singleton/state tables use `workspace_id`/`token_id` as PK, e.g. `planning_mutex`, `recovery_control`, `ingest_rate`; `restore_rows`/`alert_receipts`/`approval_bindings`/`document_versions` use `id`).
- **Unique indexes (36 indexes total; unique constraints verified in SQL):**
  - `member_workspace_email(workspace_id,email)`, `member_workspace_user(workspace_id,user_id)` — note SQLite unique indexes treat NULLs as distinct; `user_id` is nullable.
  - `program_workspace_code_revision(workspace_id,code,revision)`
  - `accomplishment_workspace_task(workspace_id,task_id)`
  - `flight_reference(workspace_id,aircraft_id,reference)`, `flight_departure(workspace_id,aircraft_id,departure)`
  - `effective_target(workspace_id,kind,target_id)`
  - `planning_workspace_kind_code(workspace_id,kind,code)`
  - `restore_run_row(run_id,table_name,row_id)`
  - `extension_code(workspace_id,kind,code)`
  - `document_revision(document_id,revision)`
  - `approval_attempt(workspace_id,entity,target_id,source_etag)`
  - `alert_receipt(workspace_id,user_id,fingerprint)`
  - `ingest_token_hash(token_hash)`
  - `counter_version_correction`, `counter_version_asof`, `counter_version_component`, `counter_version_reversal`
  - Other performance indexes: `records_scope_kind`, `extension_scope_state`, `planning_scope_kind`, `flights_scope_departure`, `settings_scope_version`, `aircraft_reference_name`, `aircraft_reference_code`, `corrections_priority`, `corrections_effective_as_of`, `corrections_superseded_by`.
- **Foreign keys:** **0** in all SQLite migrations and **0** in `drizzle/pg/0001_initial.sql` (verified grep counts). Consequently there are **no declared cascading operations** (ON DELETE/UPDATE) anywhere. All relational integrity is application-enforced or stored inside JSON text (F-01).
- `PRAGMA foreign_keys=ON` is set in `LocalDatabase` (`selfhost/storage.mjs`), but without declared FKs it has no effect.

## 4. Data Integrity Constraints and Triggers

`db/migrations/0.73.0_triggers.sql` (SQLite only) adds:
- `trg_component_identity_insert`: component `manufacturer`/`partNumber` required in `records.data`.
- `trg_one_active_install`, `trg_no_overlap_install`, `trg_valid_install_dates`: component installation uniqueness/overlap/date/counter checks in `extension_items` by `kind='component_installation'`.
- `trg_history_immutable_update/delete`: `component_compliance_history` append-only.
- `trg_applicability_invariants` / `_update`: forbidden applicability/status combinations for AD/component compliance.
- `trg_component_status_install`: only serviceable/in-storage component can be installed.
- `trg_evidence_exception_no_update/delete`: evidence migration exception append-only.
- `trg_planning_component_identity_insert`: component identity on `planning_items`.
- Comments explicitly do **not** install audit append-only triggers because `selfhost/audit-integrity.mjs` creates them at runtime.

`0.74.0_ad_compliance_history.sql` adds AD compliance history schema objects (file present; content reviewed for existence via migration runner and tests).

`selfhost/audit-integrity.mjs` creates at runtime:
- `_local_audit_chain(seq PK, source, source_id, payload, previous_hash, hash, signature, key_id, UNIQUE(source,source_id))`.
- `audit_seal_<source>` AFTER INSERT triggers calling deterministic UDF `aeroplan_audit_seal` (Ed25519 signature over hash).
- `audit_no_update_<source>` / `audit_no_delete_<source>` on `audit` and `_local_auth_audit`.
- `audit_chain_no_update` / `audit_chain_no_delete` on `_local_audit_chain`.

**Gap:** these triggers exist only on the self-host SQLite path. D1/Cloudflare has the `audit` table but no chain/anchor triggers (F-02). Historical rows inserted before first `AuditIntegrity` initialization are backfilled and signed as-of initialization time; that does not authenticate their earlier history (documented design limit).

## 5. Migration History and Provenance

- `drizzle/meta/_journal.json`: **9 entries** (`0000_empty_apocalypse` … `0008_redundant_dust`). Snapshots exist for `0000`–`0008` only.
- Actual SQL migration files in `drizzle/`: **20** (`0000`–`0020`). Migrations `0009`–`0020` are not represented in Drizzle journal/meta (verified count). They are applied because `selfhost/migrate.mjs` reads `drizzle/*.sql` directly and sorts filenames.
- `selfhost/migrate.mjs`:
  - Creates `_local_migrations`, applies `drizzle/*.sql` in filename order, splits on `--> statement-breakpoint`, checks SHA-256 digest of applied files and throws `Applied migration checksum changed: <name>` if changed.
  - Then `applySqlMigrations()` reads `db/migrations/*.sql` matching `/^[0-9.]+_.+\.sql$/`, splits on blank lines and `CREATE TRIGGER` lookahead, and only enqueues pieces containing exactly one `CREATE TRIGGER`; records under `sql:<name>` with `INSERT OR REPLACE`.
  - **Risks:** parsing is regex-based and silently ignores pieces that are not single-trigger statements; no migration runner call exists in `worker/index.ts` for D1 (searched repository; only `selfhost/migrate.mjs` and tests reference `db/migrations`). D1 must rely on another deployment mechanism not present in this repo (F-08).
- No migration in this audit was executed; no destructive SQL was run.

## 6. Transaction Management

- `LocalDatabase` (`selfhost/storage.mjs`):
  - `PRAGMA journal_mode=WAL; synchronous=FULL; foreign_keys=ON; busy_timeout=5000`.
  - `transaction(fn)` serialises via an in-process queue (`openTransaction` promise), runs `BEGIN IMMEDIATE`, COMMITs, rolls back on error, and calls `auditIntegrity.checkpoint()` after commit.
  - `AsyncLocalStorage` distinguishes statements belonging to the active transaction from concurrent statements; `awaitTurn()` blocks outsiders until the transaction finishes.
  - `batch(statements)` runs `BEGIN IMMEDIATE`, executes statements sequentially, commits, then checkpoints the audit anchor.
  - `exec(sql)` runs raw SQL and checkpoints after commit when not inside a transaction.
- Audit checkpoint after commit: failure writing `audit.anchor.json` is caught, recorded in `auditIntegrity.lastError`, and the committed DB change is retained; `/readyz` returns 503 while `lastError` is set (availability trade-off, fail-closed readiness).
- Cloudflare D1: statements use D1 batches/prepared statements; transactions are D1's own model; no local WAL/audit-anchor mechanism.

## 7. Audit and Historical Records

- `audit` source table (id, owner, action, created) is append-only on self-host after `AuditIntegrity` initialization; `_local_auth_audit` likewise.
- `_local_audit_chain` stores sequence, source, source_id, payload (`json_array(...)` of source columns), previous hash, hash, signature, key_id.
- Hash = SHA-256 of `JSON.stringify([seq, source, source_id, payload, previous_hash])`; signature = Ed25519 over the hash; key_id = SHA-256 of SPKI public PEM.
- `audit.anchor.json` stores format, seq, hash, signature, keyId, schemaHash; `verifyAuditDirectory()` checks chain order, previous hash, payload match to source rows, signature, key id, unsigned count, and anchor.
- Backup/restore: `FullBackupManager` captures `auditAnchor` from SQL, copies `audit-signing.key` and writes `audit.anchor.json` into snapshot; `selfhost/full-backup.test.mjs` (35 checks pass) and `tests/audit-initialization.integration.mjs` T21 cover identity of key/anchor/chain after restore.
- Audit signing key path: `path.join(path.dirname(db.filename), 'audit-signing.key')` — same data directory as DB/anchor (F-07). File mode 0o600; POSIX permission checks skipped on `win32`.

## 8. Data Consistency Between Related Modules

Evidence of application-level consistency mechanisms:
- Conditional writes guard current ETag/data/mutex version (`lib/domain.ts` `commitDomain`, `lib/record-write.ts`, route `UPDATE ... WHERE etag=?` patterns).
- Dependency proofs (`newDependencies`/`publishedEvidence`) verify referenced rows and publication status inside the same transaction.
- `planning_mutex` serialises planning commits; `write_leases`/`recovery_control` gate writes during recovery.
- Triggers enforce several component/compliance invariants (Section 4).
- Integration tests cover restore, backup integrity, approval chains, counter versions, and more.

**Risks:**
- No FKs/cascades: deleting a `records` row, `planning_items` row, `document_versions` row, or member does not automatically clean related `extension_items`/`approval_bindings`/`effective_values`/`counter_versions`/`flights`; orphaned rows or dangling JSON references are possible if application checks are bypassed or a route forgets cleanup.
- `effective_values`/`counter_versions` reference targets by ID strings only; no DB constraint.
- `members.user_id` nullable unique index: duplicate pending email rows are constrained by `(workspace_id,email)`, but NULL `user_id` uniqueness semantics allow multiple NULLs (expected for pending members).
- `approval_bindings` is appended and updated (signoffs array) on the latest row; duplicate/race protection relies on CAS and unique `(workspace_id,entity,target_id,source_etag)`; Phase B tests cover this.
- `restore_rows` stores full payload copies per run; relies on app cleanup/retention policy.
- `LocalBucket.delete` removes only `_local_objects` metadata; blob files are retained until offline maintenance (F-18). Deleting a `document_versions` row via route can orphan its blob.

## 9. Data Loss / Duplicate / Migration Risks

| Risk | Evidence | Mitigation present | Residual risk |
|---|---|---|---|
| Orphaned/inconsistent rows | 0 FKs, JSON references | App guards, triggers (partial), integration tests | High for direct SQL/manual operations and future code paths (F-01, F-04) |
| Duplicate records | Unique indexes on key natural keys; ETag/CAS guards | Yes for indexed keys | JSON identity fields not indexed except selected triggers; duplicate component identity trigger only for specific kinds (F-04) |
| Migration checksum failure | `migrate.mjs` digest check | Yes — throws on changed applied migration | Journal/meta drift and regex SQL runner (F-08) |
| D1 missing schema objects | No `applySqlMigrations` call in worker | None in repo | Audit/compliance triggers absent on D1 (F-02, F-08) |
| Audit availability | Anchor write after commit; missing anchor fails closed | `lastError` + `/readyz` 503; backup/restore tests | Manual recovery procedure not automated; key/anchor co-located with DB (F-07) |
| Object orphaning | `LocalBucket.delete` leaves blobs | Offline maintenance comment | Storage growth, stale sensitive files (F-18) |
| Restore correctness | Snapshot verification + anchor/key checks | `full-backup.test.mjs` 35 checks, `audit-initialization` T21, CI restore drill | Synthetic tests only; no production restore rehearsal evidence in this audit |

## 10. Database Test Evidence

| Check | Command | Result | Exit |
|---|---|---|---|
| PostgreSQL schema parity | `bun tests/pg-schema.test.mjs` | 14 checks passed: 26 tables, 36 indexes, 15 jsonb/GIN, no SQLite-only syntax | 0 |
| Index planner/performance | `bun tests/record-indexes.test.mjs` | 17 index checks passed (0.04 ms vs 22.10 ms on 20,000 tasks) | 0 |
| Audit chain + backup/restore | `bun selfhost/audit-integrity.test.mjs` | 21 checks passed | 0 |
| Audit initialization T9–T21 | `bun tests/audit-initialization.integration.mjs` | 58 checks passed | 0 |
| Full encrypted backup | `bun selfhost/full-backup.test.mjs` | 35 checks passed | 0 |
| Storage/migration guards | `bun selfhost/storage.test.mjs` | Assertions printed PASS; exit 1 from EBUSY temp cleanup on Windows/Bun | 1 (cleanup) |

## 11. Database Audit Limitations

- No live database files were opened or modified; no production data inspected.
- SQLite and PostgreSQL DDL were parsed textually and via `tests/pg-schema.test.mjs`; no destructive SQL was executed.
- The huge `docs/PROGRESS_STATE.json` and historical reports were not used as proof of schema state; the schema files were inspected directly.
