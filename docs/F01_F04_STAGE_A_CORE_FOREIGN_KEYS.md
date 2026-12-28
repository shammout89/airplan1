# AeroPlan — F-01 Stage A: Core Foreign Keys (0.76.0)

| Field | Value |
|---|---|
| Date | 2026-12-28 |
| Stage | **F-01 Stage A only** — core workspace/relational links, migration `0.76.0_f01_foreign_keys_core.sql` |
| Owner decisions applied | D1 RESTRICT default; D2 Option A (real FKs + triggers for self-links); D4 blank optional values preserved; D5 no `_local_users` FK; D8 PostgreSQL candidate parity |
| Implementation status | Implemented and CI verified on branch `feat/f01-f04-stage-a`: GitHub Actions run 52266381949 (run #1000), 2026-12-28, conclusion success; implementation commit `414d4d40cbca618017f163722a310ab337eef391`. Merged into `main` and CI verified on `main`: GitHub Actions run 52268867563 (run #1002), 2026-12-28, conclusion success; merge commit `9be3f82ed6026e3ce9e3c752ffea89df334db35d` |
| Merge to main | Merge commit `9be3f82ed6026e3ce9e3c752ffea89df334db35d` (2026-12-28 12:44:50 +03:00, "Merge F-01 Stage A (0.76.0 core foreign keys) into main") merges implementation `414d4d4` and docs `79e59f9` from `feat/f01-f04-stage-a`; pushed to `origin/main` |
| Phase B | **OPEN** |
| `finalClosure` | `false` |
| Production preflight / backup | **Not available in this environment.** The available local development copy was rehearsed; the operator must run the production preflight and retain a verified production backup before applying the migration to production (see §4). |

Related documents: `docs/F01_F04_STAGED_IMPLEMENTATION_PLAN.md`, `docs/F01_F04_STAGE0_PREFLIGHT_AND_BACKUP.md`, `docs/F01_DATA_INTEGRITY_ASSESSMENT.md`, `docs/F04_JSON_INTEGRITY_ASSESSMENT.md`.

## 1. What Changed

- **`db/migrations/0.76.0_f01_foreign_keys_core.sql`** (new, registered after `0.75.0_auth_baseline.sql` in `db/migrations/manifest.json`):
  - Rebuilds 13 tables with their exact columns, primary keys, unique indexes, and existing rows preserved. No row values are rewritten.
  - Adds 15 real foreign keys, all `ON DELETE RESTRICT ON UPDATE NO ACTION`.
  - Rebuild order puts parents before children: `ingest_tokens` → `ingest_rate`; `backup_catalog` → `restore_runs` → `restore_rows`; `workspaces` is not rebuilt.
  - The migration uses `CREATE TABLE`, `INSERT ... SELECT`, `DROP TABLE`, `ALTER TABLE ... RENAME TO`, `CREATE INDEX`, and `CREATE TRIGGER` only. It contains no transaction, connection, or PRAGMA statements, so the F-08 runner executes it in one transaction with its ledger row.
- **`app/api/data/route.ts`**: field-record history now stores the previous `settings_versions.id` for the same workspace and `field` key in `previous_id`, instead of the record JSON `_revision` value. This keeps the existing safe field-edit path valid under the new `settings_versions.previous_id` trigger.
- **`scripts/pg-schema.mjs` and `drizzle/pg/0001_initial.sql`**: regenerated PostgreSQL schema candidate now carries the same 15 FKs as `ALTER TABLE ... ADD CONSTRAINT ... ON DELETE RESTRICT ON UPDATE NO ACTION` statements. No PostgreSQL runtime is claimed.
- **Tests updated/added**:
  - `tests/f01-foreign-keys-core.test.mjs`: 120 checks; added to `selfhost/test.mjs` coverage list.
  - `tests/pg-schema.test.mjs`: 19 checks; now compares generated PostgreSQL FKs with SQLite `PRAGMA foreign_key_list()` after `migrate()` and checks the checked-in PG file equals the generator output.
  - `tests/auth-schema-baseline.test.mjs`: updated for the manifest now containing a later SQL migration; auth baseline digest/row retention checks remain.
  - `tests/f01-f04-preflight.test.mjs`: dirty-fixture setup disables foreign keys so deliberate orphan rows can still be inserted for preflight detection tests.

### 1.1 Foreign keys added (15)

| Child table | Constraint |
|---|---|
| `members` | `workspace_id → workspaces(id)` RESTRICT; `user_id` stays runtime-specific (D5) |
| `settings_versions` | `workspace_id → workspaces(id)` RESTRICT; `previous_id` enforced by triggers (D2 Option A) |
| `ingest_tokens` | `workspace_id → workspaces(id)` RESTRICT |
| `ingest_rate` | `token_id → ingest_tokens(id)` RESTRICT |
| `alert_receipts` | `workspace_id → workspaces(id)` RESTRICT; `user_id` stays runtime-specific (D5) |
| `backup_catalog` | `workspace_id → workspaces(id)` RESTRICT |
| `restore_runs` | `workspace_id → workspaces(id)` RESTRICT; `backup_id → backup_catalog(id)` RESTRICT |
| `restore_rows` | `workspace_id → workspaces(id)` RESTRICT; `run_id → restore_runs(id)` RESTRICT (D1 kept RESTRICT; no CASCADE) |
| `write_leases` | `workspace_id → workspaces(id)` RESTRICT |
| `planning_mutex` | `workspace_id → workspaces(id)` RESTRICT |
| `recovery_control` | `workspace_id → workspaces(id)` RESTRICT |
| `acceptance_checks` | `workspace_id → workspaces(id)` RESTRICT |
| `import_batches` | `workspace_id → workspaces(id)` RESTRICT |

### 1.2 `settings_versions.previous_id` triggers

- `trg_f01_settings_previous_insert`: rejects a non-empty `previous_id` that does not resolve to a version in the same workspace, or that equals the new row id.
- `trg_f01_settings_previous_update`: applies the same check on updates and also rejects changing a referenced version's `id` or `workspace_id`.
- `trg_f01_settings_previous_delete`: rejects deleting a version referenced by a newer version (RESTRICT behavior).
- Null and empty-string `previous_id` remain accepted per D4 and the preflight `settings_previous` rule.

## 2. Local Verification Executed

Environment: Bun 1.4.2 on Windows; Node, npm, and `node_modules` are not available locally. CI runs Node 24/Linux with the full dependency set.

| Command | Result |
|---|---|
| `bun tests/f01-foreign-keys-core.test.mjs` | PASS — 120 checks |
| `bun tests/migration-gate.test.mjs` | PASS — 107 checks |
| `bun tests/f01-f04-preflight.test.mjs` | PASS — 105 checks |
| `bun tests/auth-schema-baseline.test.mjs` | PASS — 51 checks |
| `bun tests/settings-upgrade.test.mjs` | PASS — 17 checks |
| `bun tests/pg-schema.test.mjs` | PASS — 19 checks (26 tables, 36 indexes, 15 RESTRICT FKs, 15 GIN) |
| `bun scripts/pg-schema.mjs` | PASS — regenerated `drizzle/pg/0001_initial.sql` |
| `bun scripts/restore-drill.mjs` | PASS — `ok=true`, encrypted capture/verify/restore/compare |
| `bun selfhost/full-backup.test.mjs` | PASS — 35 checks |
| `bun selfhost/accounts.test.mjs` | PASS — 98 checks |
| `bun selfhost/rate-limit.test.mjs` | PASS — 38 checks |
| `bun selfhost/mfa.test.mjs` | PASS — 56 checks |
| `bun selfhost/sso.test.mjs` | PASS — 64 checks |
| `bun selfhost/scim.test.mjs` | PASS — 66 checks |
| `bun tests/audit-initialization.integration.mjs` | PASS — 58 checks |
| `bun tests/record-indexes.test.mjs` | PASS — 17 checks |
| `bun scripts/check-consistency.mjs` | PASS — release 0.72.0 consistent |
| `git diff --check` | PASS |

Not run locally: `tsc --noEmit`, lint gate, production build, full coverage suite (needs `node_modules`), Docker build, browser checks, PostgreSQL live runtime, D1 preview, and production acceptance. CI covers the missing build/coverage steps for the final commit.

### 2.1 CI verification

- GitHub Actions run **#1000** (run id `52266381949`, workflow "Docker build and persistence checks", branch `feat/f01-f04-stage-a`, commit `414d4d40cbca618017f163722a310ab337eef391`): **completed successfully** on 2026-12-28. Run page: https://github.com/shammout89/airplan1/actions/runs/52266381949
- The run covers the Linux Node 24 coverage suite (`selfhost/test.mjs` now lists `tests/f01-foreign-keys-core.test.mjs`), build, and Docker persistence checks. This is synthetic CI verification only; production preflight/backup and production acceptance were not run by CI.
- GitHub Actions run **#1001** (run id `52267771828`, workflow "Docker build and persistence checks", branch `feat/f01-f04-stage-a`, docs commit `79e59f9`): **completed successfully** on 2026-12-28. Run page: https://github.com/shammout89/airplan1/actions/runs/52267771828
- GitHub Actions run **#1002** (run id `52268867563`, workflow "Docker build and persistence checks", branch `main`, merge commit `9be3f82ed6026e3ce9e3c752ffea89df334db35d`): **completed successfully** on 2026-12-28. Run page: https://github.com/shammout89/airplan1/actions/runs/52268867563
- The merge of `feat/f01-f04-stage-a` into `main` resolved duplicated Stage 0 history in favor of the Stage A branch while keeping `main` dependabot updates to `package.json` and `package-lock.json`. No code, migration, test, or documentation file changed in that merge relative to `414d4d4` and `79e59f9`.

## 3. Migration Tests Covered

- Fresh database: all migrations apply once, ledger row `sql:0.76.0_f01_foreign_keys_core.sql` exists, second `migrate()` returns 0, 15 exact FKs present, six Stage A indexes and three triggers present, no `_f01_new_*` staging tables remain, `PRAGMA foreign_key_check` is empty, and preflight passes (61 checks, 0 blocking).
- Upgrade from populated 0.75.0 fixture: only 0.76.0 applies; all 13 Stage A tables' rows and index names are preserved exactly; preflight passes before and after.
- Upgrade from populated 0.74.0 fixture (pre-F-09, like the local sample): 0.75.0 and 0.76.0 apply, all Stage A rows preserved, all 15 FKs present, preflight passes after the local user row exists.
- Orphan rollback: injected orphans in `members`, `settings_versions`, `ingest_rate`, `restore_runs`, `restore_rows`, and `import_batches` each fail the migration and roll back every table, index, trigger, row, and the ledger row.
- Constraint behavior: missing-workspace inserts fail for all 12 workspace-scoped tables; missing token/backup/run parent inserts fail; deleting a referenced workspace, token, backup, or restore run fails with RESTRICT; updating a referenced workspace id fails; `members.user_id` and `alert_receipts.user_id` accept runtime-specific identities (D5); `settings_versions.previous_id` rejects dangling, cross-workspace, self-reference, re-key, and referenced-row delete cases while accepting valid links, NULL, and blank optional values.
- Preflight detects an existing dangling `settings_versions.previous_id` before migration (blocking finding `settings_previous`).

## 4. Preflight, Encrypted Backup, Restore and Copy Upgrade Rehearsal

The environment has no production database or production credentials. The pre-migration procedure from `docs/F01_F04_STAGE0_PREFLIGHT_AND_BACKUP.md` §3 was executed on a disposable copy of the local development sample only. This is **not** a production preflight or production backup.

| Item | Value |
|---|---|
| Source sample | `data/aeroplan.sqlite` (local development sample, 23 migrations recorded, source SHA-256 `ddacffe7fabf9ef2913bebddfa0e83d724d3e6d02cb4440c7d8694f4174eb83b`, unchanged before/after) |
| Pre-migration preflight | `ok=true`, 61 checks, 60 passed, 0 blocking findings (0 rows), 1 warning (optional blank `evidenceVersionId`), migrations recorded 23 |
| Backup format | `AeroPlan-full-v1` (AES-256-GCM + gzip) |
| Receipt format / status | `AeroPlan-backup-receipt-v1` / `verified` |
| Receipt id | `b9cbfcf1-3502-486c-85a9-3654a2c6eded` |
| Archive name | `AeroPlan-2026-12-28T09-27-49-875Z-b9cbfcf1-3502-486c-85a9-3654a2c6eded.apbackup` |
| Created / verified | 2026-12-28T09:27:49.875Z / 2026-12-28T09:27:50.396Z |
| Release / key id | 0.72.0 / `ee28a63fef669274` |
| Archive bytes | 65,809 |
| Archive SHA-256 | `3241a4e56053faa1a32f8e65b136541eb14086638476451c3a55f73edb5196f9` |
| Verification | database `ok`, 40 table counts, 5 accounts, 0 objects, 4 files; digest matched capture receipt |
| Restore | new empty target: `sessionsRevoked=true`, `writeMode=maintenance`, 5 accounts, 4 files, 0 objects |
| Comparison | Source and restored counts equal except `_local_sessions` 1 → 0 (expected session revocation); `_local_users` 5, `members` 5, `settings_versions` 11, `extension_items` 142, `records` 8 |
| Restored preflight | `ok=true`, 61 checks, 0 blocking findings, 1 warning |
| Copy upgrade | Applied pending migrations to the disposable source copy: `applied=2` (0.75.0 auth baseline + 0.76.0 Stage A), ledger 25 |
| Post-migration copy preflight | `ok=true`, 61 checks, 0 blocking findings, 1 warning (migrations 25) |
| Row preservation | SHA-256 of ordered rows equal before/after for all 13 Stage A tables |
| Schema after | 15 FKs, 3 `trg_f01_settings_previous_*` triggers, `PRAGMA foreign_key_check` returned 0 rows |
| Cleanup | Temporary copy, key, archive, and restore target deleted after recording |

**Required production action before deploying 0.76.0:** run the read-only preflight on a fresh copy of the production database (`node scripts/f01-f04-preflight.mjs --db <copy> --json`), capture and verify a fresh encrypted production backup outside the project, restore it into a new empty disposable target, confirm preflight has 0 blocking findings, and retain the receipt id/archive SHA-256 in the production change record. Do not apply this migration to production with blocking preflight findings unless the owner records a written waiver per class.

**Operator runbook:** step-by-step procedure, stop conditions, and required record fields are in `docs/F01_F04_STAGE_A_PRODUCTION_OPERATOR_RUNBOOK_AR.md` (Arabic). The runbook was prepared on 2026-12-28 and has not been executed on production.

## 5. Limitations and Boundaries

- Stage A only. F-01 Stage B restored business tables, records/flights/documents links, restore-engine ordering (D3), `counter_versions.reverses` trigger, and F-01 Stage C JSON reference triggers are **not started**. F-04 trigger fixes/stages are not started.
- No data cleanup, backfill, deletion, or row rewrite was performed. No automatic down migration is provided; the supported rollback is restoring the verified pre-migration encrypted backup as described in the plan.
- `settings_versions.previous_id` and PostgreSQL candidate constraints are covered by SQLite triggers/candidate DDL only; no PostgreSQL runtime or D1 path was changed or tested. D1 remains preview-only.
- Local data is a development sample, not company production data. Real production preflight/backup, browser, Windows ACL, and operational acceptance remain open.
- Phase B remains **OPEN** and `finalClosure=false`.
