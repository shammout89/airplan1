# AeroPlan — F-01/F-04 Staged Implementation and Recovery Plan

| Field | Value |
|---|---|
| Date | 2026-12-28 |
| Stage | Owner approved D1–D8 and the F-04 rule catalogue on 2026-12-28. **Stage 0 is CI verified (run #993, commit `402079f`). F-01 Stage A (migration `0.76.0`) is implemented and CI verified (run #1000, commit `414d4d4`) on branch `feat/f01-f04-stage-a`; evidence is in `docs/F01_F04_STAGE_A_CORE_FOREIGN_KEYS.md`. F-01 Stage B/C and F-04 stages are not started.** |
| Precondition gates | F-08 migration runner gate accepted (CI run 52113733284, commit `5f04776`); F-09 auth schema baseline `software_verified` (CI run 52152857590 / run #990, commit `cb77fe9a22252a4e51c5401502eaeaea7c594687`) |
| Baseline commit | `cb77fe9a22252a4e51c5401502eaeaea7c594687` |
| Findings covered | F-01 (foreign keys / relationship integrity, P1), F-04 (JSON and domain-data integrity, P2) |
| Supported production runtime | Self-host Docker, Node 24, SQLite. D1 is preview-only. PostgreSQL is a schema-parity candidate only. |
| Phase B | **OPEN** |
| `finalClosure` | `false` |
| Owner approval | D1–D8 and the F-04 rule catalogue approved 2026-12-28; F-01 Stage A implemented on 2026-12-28; later migration stages not started. |

Related reports: `docs/F01_DATA_INTEGRITY_ASSESSMENT.md`, `docs/F04_JSON_INTEGRITY_ASSESSMENT.md`, `docs/MIGRATION_RUNNER_GATE.md`, `docs/AUTH_SCHEMA_BASELINE.md`.

## 1. Current Verified State

- F-08 runner: `selfhost/migrate.mjs` applies Drizzle files `0000`–`0020` then ordered `db/migrations` files from `db/migrations/manifest.json` (`0.73.0`, `0.74.0`, `0.75.0`). It rejects changed SHA-256 digests, unknown/out-of-order ledger rows, unlisted/missing/out-of-order SQL files, transaction/connection statements (`BEGIN`, `COMMIT`, `PRAGMA`, …) inside migration files, and runs each migration in one transaction with its ledger row.
- F-01 verified: 0 foreign keys in SQLite schema and PostgreSQL candidate; `PRAGMA foreign_keys=ON` has no effect today; 27 read-only orphan checks on the local sample returned 0; synthetic temp DB detected 22/22 intentional orphan groups.
- F-04 verified: 15 JSON columns; triggers in `0.73.0`/`0.74.0` cover a subset of kinds; read-only local sample: 0 invalid JSON roots, 0 missing required fields, 0 dangling non-empty references, 1 blank optional `evidenceVersionId`; most extension kinds and tables have no DB-level validation.
- PostgreSQL decision (`docs/POSTGRES_DECISION_AR.md`): stay on SQLite in the current stage; PostgreSQL is not a runtime target; D1 is preview-only.
- Local verification executed this stage: `bun tests/migration-gate.test.mjs` (107 checks), `bun tests/pg-schema.test.mjs` (14 checks), read-only SQLite checks, synthetic temp-DB orphan demo, `git diff --check`.

## 2. Owner Decisions Required Before Coding

| ID | Decision | Recommended option | Why it blocks work |
|---|---|---|---|
| D1 | Deletion/retention matrix (RESTRICT default, any CASCADE exceptions, no SET NULL for evidence) | RESTRICT for all aviation/audit/history parents; CASCADE only for ephemeral rows if owner confirms (`restore_rows` under a purged `restore_runs`, `ingest_rate` under a purged token) | Determines every FK clause; wrong cascade can delete history. |
| D2 | SQLite table-rebuild approach under the F-08 runner | **Option A:** real FKs for non-self-referencing child tables; triggers for self-references (`settings_versions.previous_id`, `counter_versions.reverses`) and JSON refs. **Option B:** add a reviewed runner capability to disable `foreign_keys` outside a transaction for rebuilds (changes the accepted F-08 gate; needs separate approval and tests). | SQLite cannot `ALTER TABLE ADD CONSTRAINT`; the current runner forbids `PRAGMA` and wraps each file in a transaction |
| D3 | Restore engine conflict with FKs | Change `lib/backup-engine.ts` to delete child-first then insert parent-first, **or** use `NO ACTION DEFERRABLE INITIALLY DEFERRED` FKs for restored tables; add restore-drill tests | Current restore loop deletes/reinserts tables one at a time in a fixed order; RESTRICT FKs would fail on existing rows |
| D4 | Legacy JSON shapes to keep accepted | Preserve empty optional strings (`evidenceVersionId:''`), unknown extra keys, legacy `aircraft_certificate` in `records` vs `extension_items`, components in `planning_items` vs legacy `records`, history states such as `recorded`, `ad_compliance` state `applied` | Prevents rejecting valid existing company data. |
| D5 | `_local_users`-based links (`members.user_id`, `workspaces.owner_user_id`, `alert_receipts.user_id`) | Do **not** add a cross-runtime FK: `_local_users` exists only in self-host; D1 preview uses platform user IDs | A portable FK would break D1 preview/local schema parity claims |
| D6 | JSON reference strategy | Stage triggers/app validation for high-value JSON refs; defer column/table normalization | Normalization is a large data-migration project; F-04 can close many gaps without it |
| D7 | F-04 trigger fix for components | Change `trg_component_status_install` to check `planning_items(kind='component')`; add `BEFORE UPDATE` variants; after owner confirms legacy `records` component support | Current trigger checks the wrong table and only INSERT |
| D8 | PostgreSQL candidate parity | Regenerate `drizzle/pg/0001_initial.sql` and extend `tests/pg-schema.test.mjs` when SQLite FKs/rules change; no PG runtime claim | Keeps parity gate honest; PG runtime is not present |

## 3. Implementation Sequence (Proposed)

All stages are documentation/proposal now. Each implementation stage requires the previous stage's checks and a fresh verified backup.

### Stage 0 — Preflight tooling and baseline (no schema change)

- **Status 2026-12-28:** `scripts/f01-f04-preflight.mjs` (read-only, 61 checks, redacted output, exit 0/1/2), `tests/f01-f04-preflight.test.mjs` (105 checks, added to coverage suite), and npm script `preflight:f01-f04` are added. Local dev-copy preflight: 0 blocking findings, 1 warning (blank optional `evidenceVersionId`). A disposable encrypted backup/verify/restore rehearsal and `scripts/restore-drill.mjs` passed; `selfhost/full-backup.test.mjs` 35 checks passed. GitHub Actions run #993 (commit `402079f`, 32/32 steps) passed on `feat/f01-f04-stage0`. Evidence: `docs/F01_F04_STAGE0_PREFLIGHT_AND_BACKUP.md`. No F-01/F-04 migration stage has started.
- Add a read-only preflight script (owner-approved implementation step) that runs the orphan and JSON-quality queries from the two assessment reports against the database file and prints a redacted report. Exit non-zero on blocking findings. Run against a copy of the production DB and upgrade fixtures before each migration stage.
- Capture a fresh full encrypted backup and record its digest/verification; run `npm run drill:restore` (Node/CI) and the backup/restore tests before and after each schema stage.
- Repeatedly run the pre-existing regression suites (see §7).

### F-01 Implementation Stages

#### F-01 Stage A — Core workspace/relational links (lowest risk)

- **Status 2026-12-28:** Implemented and CI verified on branch `feat/f01-f04-stage-a` (GitHub Actions run #1000, id `52266381949`, commit `414d4d4`, conclusion success); merged into `main` via merge commit `9be3f82` and CI verified on `main` (GitHub Actions run #1002, id `52268867563`, conclusion success; branch docs run #1001, id `52267771828`, also success): `db/migrations/0.76.0_f01_foreign_keys_core.sql` rebuilds 13 tables with 15 `RESTRICT` FKs, adds three `settings_versions.previous_id` triggers, and `app/api/data/route.ts` field history now links the previous settings version id. Local 120-check Stage A test, migration gate, auth baseline, preflight, restore drill, full-backup, accounts/MFA/SSO/SCIM, audit-initialization, and PostgreSQL candidate parity checks passed. Disposable local preflight + encrypted backup/restore + 0.74.0→0.76.0 copy upgrade passed; production preflight/backup is still an operator precondition. Evidence: `docs/F01_F04_STAGE_A_CORE_FOREIGN_KEYS.md`. No Stage B/C or F-04 stage started.

New versioned migration file (proposed name `db/migrations/0.76.0_f01_foreign_keys_core.sql`, added to `db/migrations/manifest.json` after `0.75.0`; do not edit any applied file).
Tables (all rebuilt with their exact columns, unique indexes, and existing rows preserved; order chosen so child tables reference existing parents):

| Child table | Constraint proposed |
|---|---|
| `members` | `workspace_id → workspaces(id) ON DELETE RESTRICT ON UPDATE NO ACTION` |
| `settings_versions` | `workspace_id → workspaces(id) RESTRICT`; self `previous_id` → trigger or Option B rebuild (see D2) |
| `ingest_tokens` | `workspace_id → workspaces(id) RESTRICT` |
| `ingest_rate` | `token_id → ingest_tokens(id) RESTRICT` |
| `alert_receipts` | `workspace_id → workspaces(id) RESTRICT` (`user_id` stays runtime-specific per D5) |
| `backup_catalog` | `workspace_id → workspaces(id) RESTRICT` |
| `restore_runs` | `workspace_id → workspaces(id) RESTRICT`; `backup_id → backup_catalog(id) RESTRICT` |
| `restore_rows` | `workspace_id → workspaces(id) RESTRICT`; `run_id → restore_runs(id) RESTRICT` (CASCADE only if D1 approves) |
| `write_leases` | `workspace_id → workspaces(id) RESTRICT` |
| `planning_mutex` | `workspace_id → workspaces(id) RESTRICT` |
| `recovery_control` | `workspace_id → workspaces(id) RESTRICT` |
| `acceptance_checks` | `workspace_id → workspaces(id) RESTRICT` |
| `import_batches` | `workspace_id → workspaces(id) RESTRICT` |

Notes: `members` references `workspaces` (exists, not rebuilt). `settings_versions` self-link and `counter_versions.reverses` are deferred to triggers unless D2 Option B is approved. Do not add `_local_users` FKs (D5). `audit.owner` stays deferred (see F-01 report R23).

#### F-01 Stage B — Restored business tables and records/flights/documents links

New migration file (proposed `db/migrations/0.77.0_f01_foreign_keys_business.sql`) plus restore-engine ordering/deferrable change (D3):

| Child table | Constraint proposed |
|---|---|
| `records` | `owner → workspaces(id) RESTRICT` (if source is not treated as structural; table rebuild preserves rows/indexes) |
| `flights` | `workspace_id → workspaces(id) RESTRICT`; `aircraft_id → records(id) RESTRICT` + trigger that `records.kind='aircraft'` and same workspace (FK cannot include `kind`) |
| `accomplishments` | `workspace_id → workspaces(id) RESTRICT`; `task_id → records(id) RESTRICT` + kind trigger (`kind='task'`) |
| `planning_items` | `workspace_id → workspaces(id) RESTRICT` |
| `extension_items` | `workspace_id → workspaces(id) RESTRICT` |
| `program_revisions` | `workspace_id → workspaces(id) RESTRICT` |
| `corrections` | `workspace_id → workspaces(id) RESTRICT` (target stays polymorphic; app/trigger validation per kind) |
| `effective_values` | `workspace_id → workspaces(id) RESTRICT`; `version → corrections(id) RESTRICT` (target stays polymorphic) |
| `counter_versions` | `workspace_id → workspaces(id) RESTRICT`; `aircraft_id → records(id) RESTRICT`; `correction_id → corrections(id) RESTRICT`; `component_id → planning_items(id) RESTRICT`; `reverses` self-link via trigger or Option B |
| `document_versions` | `workspace_id → workspaces(id) RESTRICT`; do **not** FK `document_id` to `extension_items` as a single parent (certificate/correction/directive/lease attachment version families are exempt per `lib/backup-format.ts`) — enforce via trigger/app or a future `parent_kind` design (D6) |
| `approval_bindings` | `workspace_id → workspaces(id) RESTRICT`; keep polymorphic `entity/target_id` validation in app (never cascade approval evidence) |

If any table is dropped/rebuilt, recreate every trigger on it from `0.73.0`/`0.74.0` and any runtime-created triggers expected by tests. Recreate all indexes and unique constraints exactly. Verify `db/schema.ts` references and PostgreSQL candidate parity (D8).

#### F-01 Stage C — JSON reference triggers (overlaps F-04)

Add new SQL migration (proposed `db/migrations/0.78.0_f01_json_reference_triggers.sql`) with validated `BEFORE INSERT`/`BEFORE UPDATE` triggers for the high-value JSON links approved by the owner (task.aircraftId, task.programRevisionId, aircraft_certificate.aircraftId, planning component installation.aircraftId, component_installation.componentId→planning_items, ad/component compliance directive/component/aircraft/evidence IDs, document active version, evidenceVersionIds in extension kinds). Keep triggers conditional on kind and allow empty optional values. No cascade actions.

### F-04 Implementation Stages

| Stage | Content | Preconditions / notes |
|---|---|---|
| F-04 Analysis (this stage) | Inventory, trigger coverage, read-only data-quality report, rule catalogue | Done in `docs/F04_JSON_INTEGRITY_ASSESSMENT.md`; no code |
| F-04 Stage 1 — Trigger correctness fixes | New migration `db/migrations/0.79.0_f04_trigger_fixes.sql` (or included with F-01 Stage C): add `BEFORE UPDATE` rules for `component_installation` (one active install, overlap, valid dates, status); fix `trg_component_status_install` to check `planning_items` (after D7/legacy decision); add `trg_component_identity_update` for `records` if legacy path retained. Do not edit `0.73.0`/`0.74.0` (checksum history). | Owner confirms legacy dual storage and UPDATE behavior; triggers are CREATE TRIGGER only, no row rewrite |
| F-04 Stage 2 — Structural JSON guards | New migration with `CHECK`/triggers only after preflight shows all existing rows comply; preferred starting points: JSON root validity for the 12 `data` columns, required identity/keys for aircraft/task/aircraft_certificate records, planning component/package/movement/profile/unit_profile, component_installation/compliance/lease/document/approval taskEvent rules that duplicate current application/restore validation. Reject unknown values only where code already rejects them. | Preflight counts must be 0 for blocking rules or owner waived; preserve empty optional strings and unknown keys (D4) |
| F-04 Stage 3 — Shared validation reuse | Reuse existing domain validators (e.g. `lib/aircraft.ts`, `lib/task-validation.ts`, `lib/fleet-compliance.ts`, `lib/lease*.ts`, `lib/backup-format.ts`) in import/ETL/restore paths only where gaps are found; add unit/integration tests. Code change; requires owner approval separately because not documentation-only. | Owner approval; not started |
| F-04 Stage 4 — Rule catalogue documentation | Maintain a kind→rule matrix (required fields, types, enums, refs, trigger/application owner) in docs and keep tests aligned. | Can accompany stages 1–2 |

Overlapping migrations: keep one concern per new migration file, added in increasing manifest order (`0.76.0` → `0.77.0` → …). If a stage adds no table change (triggers only), it is safe for the existing F-08 runner (single transaction, no PRAGMA). All applied files stay byte-identical to preserve checksums. `drizzle/meta` snapshots stop at `0008`; do not use `drizzle-kit generate`; treat migrations as manual per `drizzle/meta/README.md`. `tests/migration-gate.test.mjs` must be updated/extended for new declared triggers/tables/indexes and must keep 107+ checks passing.

## 4. Pre-Migration Validation Queries

Run read-only on a copy before each stage; expected result 0 (or owner waiver documented per group). Use the exact queries from the two assessment documents; core set:

```sql
-- F-01 workspace/members
SELECT 'members->workspaces', count(*) FROM members m WHERE NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id=m.workspace_id);
SELECT 'members->users', count(*) FROM members m WHERE m.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _local_users u WHERE u.id=m.user_id);
SELECT 'workspaces->owner', count(*) FROM workspaces w WHERE NOT EXISTS (SELECT 1 FROM _local_users u WHERE u.id=w.owner_user_id);
SELECT 'records->workspaces', count(*) FROM records r WHERE NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id=r.owner);
SELECT 'extensions->workspaces', count(*) FROM extension_items e WHERE NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id=e.workspace_id);
SELECT 'planning->workspaces', count(*) FROM planning_items p WHERE NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id=p.workspace_id);
-- F-01 records/flights/documents/counters
SELECT 'task->aircraft', count(*) FROM records r WHERE r.kind='task' AND json_extract(r.data,'$.aircraftId') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM records a WHERE a.id=json_extract(r.data,'$.aircraftId') AND a.kind='aircraft');
SELECT 'task->program', count(*) FROM records r WHERE r.kind='task' AND json_extract(r.data,'$.programRevisionId') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM program_revisions p WHERE p.id=json_extract(r.data,'$.programRevisionId'));
SELECT 'cert->aircraft', count(*) FROM records r WHERE r.kind='aircraft_certificate' AND NOT EXISTS (SELECT 1 FROM records a WHERE a.id=json_extract(r.data,'$.aircraftId') AND a.kind='aircraft');
SELECT 'flight->aircraft', count(*) FROM flights f WHERE NOT EXISTS (SELECT 1 FROM records a WHERE a.id=f.aircraft_id AND a.kind='aircraft');
SELECT 'accomplishment->task', count(*) FROM accomplishments c WHERE NOT EXISTS (SELECT 1 FROM records r WHERE r.id=c.task_id AND r.kind='task');
SELECT 'counter->aircraft', count(*) FROM counter_versions c WHERE NOT EXISTS (SELECT 1 FROM records a WHERE a.id=c.aircraft_id AND a.kind='aircraft');
SELECT 'counter->correction', count(*) FROM counter_versions c WHERE NOT EXISTS (SELECT 1 FROM corrections x WHERE x.id=c.correction_id);
SELECT 'counter->component', count(*) FROM counter_versions c WHERE c.component_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM planning_items p WHERE p.id=c.component_id AND p.kind='component');
SELECT 'counter->reverses', count(*) FROM counter_versions c WHERE c.reverses IS NOT NULL AND NOT EXISTS (SELECT 1 FROM counter_versions x WHERE x.id=c.reverses);
SELECT 'effective->correction', count(*) FROM effective_values v WHERE NOT EXISTS (SELECT 1 FROM corrections c WHERE c.id=v.version);
SELECT 'settings->previous', count(*) FROM settings_versions s WHERE s.previous_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM settings_versions x WHERE x.id=s.previous_id);
SELECT 'restore_rows->run', count(*) FROM restore_rows r WHERE NOT EXISTS (SELECT 1 FROM restore_runs x WHERE x.id=r.run_id);
SELECT 'restore_runs->backup', count(*) FROM restore_runs r WHERE NOT EXISTS (SELECT 1 FROM backup_catalog b WHERE b.id=r.backup_id);
SELECT 'ingest_rate->token', count(*) FROM ingest_rate r WHERE NOT EXISTS (SELECT 1 FROM ingest_tokens t WHERE t.id=r.token_id);
-- F-01/F-04 JSON references
SELECT 'component_install->planning', count(*) FROM extension_items e WHERE e.kind='component_installation' AND NOT EXISTS (SELECT 1 FROM planning_items p WHERE p.id=json_extract(e.data,'$.componentId') AND p.kind='component' AND p.workspace_id=e.workspace_id);
SELECT 'document_versions->document', count(*) FROM document_versions d WHERE NOT EXISTS (SELECT 1 FROM extension_items e WHERE e.id=d.document_id AND e.kind='document' AND e.workspace_id=d.workspace_id)
  AND NOT EXISTS (SELECT 1 FROM records r WHERE r.id=d.document_id AND r.kind='aircraft_certificate')
  AND NOT EXISTS (SELECT 1 FROM corrections c WHERE c.id=d.document_id)
  AND NOT EXISTS (SELECT 1 FROM extension_items e2 WHERE e2.id=d.document_id AND e2.kind IN ('ad_directive','lease_contract'));
-- F-04 JSON validity / required fields (sample)
SELECT 'invalid_json_records', count(*) FROM records WHERE json_valid(data)=0 OR json_type(data)<>'object';
SELECT 'invalid_json_extension_items', count(*) FROM extension_items WHERE json_valid(data)=0 OR json_type(data)<>'object';
SELECT 'task_missing_aircraft', count(*) FROM records WHERE kind='task' AND (json_extract(data,'$.aircraftId') IS NULL OR trim(json_extract(data,'$.aircraftId'))='');
SELECT 'task_missing_name', count(*) FROM records WHERE kind='task' AND (json_extract(data,'$.name') IS NULL OR trim(json_extract(data,'$.name'))='');
SELECT 'task_bad_status', count(*) FROM records WHERE kind='task' AND json_extract(data,'$.status') NOT IN ('open','closed');
```

## 5. Existing-Data Compatibility and Remediation Proposal

- Compatibility policy: never rewrite existing rows in an F-01/F-04 migration except the mechanical table rebuild that copies rows unchanged. Add constraints only when the preflight proves every existing row complies; do not tighten a rule that would reject a legacy shape listed in `docs/F04_JSON_INTEGRITY_ASSESSMENT.md` without owner approval. Keep optional empty strings and unknown JSON keys accepted.
- If preflight finds orphans/invalid rows: freeze the migration; produce a redacted report; owner classifies each class as (a) correctable data entry, (b) legacy-supported, or (c) to quarantine; run an explicit, reviewed one-off script after a verified backup; rerun preflight. No automatic delete/backfill/cleanup. Aviation history and evidence rows should be corrected, not deleted, where feasible.
- Upgrade path priority: (1) fresh DB; (2) DB at `0.74.0` (pre-F-09), like the local sample; (3) DB at `0.75.0` (F-09 applied); (4) DB with representative production-like data (all restored business tables + JSON kinds) and a backup/restore round-trip.

## 6. Backup, Restore, Transaction, Failure and Rollback Design

### Backup requirements (every stage)

1. Stop writes / set recovery mode if the owner procedure requires it; run a full encrypted backup with the existing `FullBackupManager` path and verify the digest/snapshot (`validateSnapshot`, audit chain anchor/key verification). Keep the pre-migration backup separate and immutable; record its location and digest.
2. Run `scripts/restore-drill.mjs` (or the project's documented restore drill) on a disposable target with the backup; confirm restore + integrity verification succeeds **before** touching the live DB.
3. For a copy-based rehearsal, restore the backup into a temporary directory; never test restores on production data.

### Transaction and failure behaviour

- F-08 runner executes each migration file in one transaction with its `_local_migrations` insert. Any failed FK/CHECK/trigger during the table rebuild or data copy rolls back the entire file: no partial schema, no ledger row. The pre-existing schema and rows stay intact.
- Migration SQL must not contain `BEGIN`/`COMMIT`/`ROLLBACK`/`SAVEPOINT`/`PRAGMA`/`ATTACH`/`DETACH`/`VACUUM` (runner rejects it).
- A failed migration leaves startup failing closed (`migrate()` throws before server listen); operators must restore the verified backup or fix forward with a new migration, never hand-edit `_local_migrations`.
- Restore engine: implement D3 choice; test delete/insert order inside the restore transaction and verify post-restore table digests (`lib/backup-engine.ts` already verifies table digests; keep that check).

### Rollback / recovery (including unsafe down migrations)

- **Preferred rollback = restore the pre-migration encrypted backup**, verified by digest, schema/ledger check, audit anchor/chain verification, and business-table row/digest comparison. This is the only safe rollback after a table-rebuild migration and after any new writes under constraints.
- SQLite has no general `ALTER TABLE DROP CONSTRAINT`; a down migration would require another table rebuild and can lose rows/constraints. **Down migrations are unsafe/unsupported** after F-01 stages unless proven on a disposable copy and owner-approved; do not ship automatic down scripts for table-rebuild stages.
- Trigger-only F-04 migrations are more reversible (`DROP TRIGGER IF EXISTS <new name>`), but still use a new forward migration to remove them and keep the checksum history; never edit applied files and never drop append-only/history triggers.
- If a post-migration check fails: stop writes, restore backup, verify, and investigate from logs; do not run partial DELETE/repair SQL manually.
- Detailed restore procedure: use the existing full-backup restore path and `npm run drill:restore`; after restore run `tests/full-backup.test.mjs`, `tests/audit-initialization.integration.mjs` (audit/key/anchor checks), the preflight report (0 blocking findings), and login/MFA/SSO/SCIM smoke checks (kept from F-09).

## 7. Test Plan and Acceptance Criteria (per stage)

### Migration / upgrade tests (implementation stage)

- Fresh DB: `migrate()` applies all new files once; second `migrate()` is a no-op; expected tables/indexes/triggers exist; ledger has `sql:<new file>` digest.
- Upgrade from `0.74.0` DB (pre-F-09, like local sample) and `0.75.0` DB: rows preserved byte-for-byte (or table digest equal), new constraints present, `tests/settings-upgrade.test.mjs` and `tests/auth-schema-baseline.test.mjs` pass; checksum/order/manifest guards still fail closed (`tests/migration-gate.test.mjs` updated).
- Orphan failure: an injected orphan makes the migration fail and roll back fully (no new table/ledger); a clean DB succeeds.
- SQLite constraint behaviour: insert/update/delete of referenced parent fails with the intended RESTRICT/trigger; approved child deletes (airports, directive authorities, certificates, stale document versions) still work; append-only history rejects update/delete.
- Backup → restore → integrity: encrypted backup, restore drill, `tests/full-backup.test.mjs` (35 checks), `tests/audit-initialization.integration.mjs` (58 checks), `tests/audit-integrity.test.mjs` (21), `selfhost/accounts/mfa/sso/scim` tests, plus post-restore integrity queries and logger/API smoke.
- F-04 validation matrix: valid/invalid fixtures per approved rule via API and direct SQL; trigger UPDATE cases; unknown legacy shapes still accepted; imports/restore reject invalid records with clear messages.
- PostgreSQL parity: `tests/pg-schema.test.mjs` extended to assert FK/constraint parity with generated `drizzle/pg/0001_initial.sql`; generator parity check passes; no claim of live PostgreSQL runtime.
- D1 preview: explicitly documented as not covered (no runner); no regression to existing D1/worker compilation checks.

### Regression gates

- `git diff --check`
- `npx tsc --noEmit`, `npm run lint:gate`, `npm run check:consistency`, `npm run check:api-spec`, `npm run check:sbom`, `npm run test:i18n`, `npm run check:a11y`, `npm run check:tokens`
- `npm run test:coverage` (selfhost/test.mjs including `tests/migration-gate.test.mjs`, `tests/auth-schema-baseline.test.mjs`, settings-upgrade, etc.), `npm run drill:restore`, `node tests/import-diff.integration.mjs`, `node tests/evidence.test.mjs`
- `npm run build:docker`, `docker build --tag aeroplan:test .`, `node selfhost/http.test.mjs`
- Focused suites: `tests/full-backup.test.mjs`, `tests/audit-initialization.integration.mjs`, `selfhost/accounts.test.mjs`, `selfhost/mfa.test.mjs`, `selfhost/sso.test.mjs`, `selfhost/scim.test.mjs`, `tests/pg-schema.test.mjs`, approval suites affected by `approval_bindings`, operations/flight/counter suites.
- CI run must pass for the final commit; only then record `software_verified` for an implementation stage (implementation, applicable automated regression checks and production build passed). Phase B stays **OPEN** and `finalClosure=false` until separate owner closure/acceptance.

### Acceptance criteria for implementation (not met yet)

1. Owner written approval of D1–D8 and the F-04 rule catalogue.
2. Preflight on representative/production copy: 0 blocking orphans/invalid rows (or documented waivers).
3. New migrations pass fresh/upgrade/rollback/failure tests and CI.
4. Backup→restore→integrity drill passes with audit chain/key verification.
5. No rejection of approved legacy data shapes; existing suites green.
6. Docs and `PROGRESS_STATE.json` / `IMPLEMENTATION_PROGRESS_AR.md` record evidence, limits and the next step.

## 8. Explicit Non-Actions in Stage 0 (Historical)

These non-actions applied to Stage 0 only; F-01 Stage A (migration `0.76.0`) is now implemented separately as recorded above. No Stage B/C, JSON trigger, F-04 trigger, data cleanup, backfill, deletion, or production database change has been executed. `db/migrations/*`, `drizzle/*`, `db/schema.ts`, `selfhost/*`, `lib/*` and `app/*` are unchanged. Only documentation was added/updated. Owner review is required before coding starts.
