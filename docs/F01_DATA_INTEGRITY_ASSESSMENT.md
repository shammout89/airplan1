# AeroPlan — F-01 Foreign Keys and Relationship Integrity Assessment

| Field | Value |
|---|---|
| Date | 2026-12-28 |
| Stage | Analysis and evidence only. No schema, trigger, migration, source, or data change. |
| Finding | F-01 (P1): no foreign key constraints or cascading rules in SQLite or the PostgreSQL candidate schema |
| Baseline commit | `cb77fe9a22252a4e51c5401502eaeaea7c594687` (F-09 CI verified; run 52152857590 / run #990, success) |
| Supported production target | Self-host Docker, Node 24, SQLite (`node:sqlite`). D1 is preview/development only. PostgreSQL is a schema-parity candidate only (no runtime). |
| Phase B | **OPEN** |
| `finalClosure` | `false` |
| Implementation status | **Not approved and not started.** Owner approval is required before any constraint, trigger, cleanup, or migration is implemented. |

## 1. Evidence Basis

Read-only sources inspected in this stage:

- `db/schema.ts`, `drizzle/0000…0020_*.sql`, `drizzle/meta/_journal.json`, `drizzle/meta/README.md`
- `drizzle/pg/0001_initial.sql`, `scripts/pg-schema.mjs`, `tests/pg-schema.test.mjs`
- `db/migrations/0.73.0_triggers.sql`, `db/migrations/0.74.0_ad_compliance_history.sql`, `db/migrations/0.75.0_auth_baseline.sql`, `db/migrations/manifest.json`
- `selfhost/migrate.mjs`, `selfhost/storage.mjs`
- Write/delete paths in `app/api/**`, `lib/**`, `selfhost/**`
- `docs/MIGRATION_RUNNER_GATE.md`, `docs/AUTH_SCHEMA_BASELINE.md`, `docs/POSTGRES_DECISION_AR.md`
- Read-only copy of the local workspace database `data/aeroplan.sqlite` (26 application tables; local development data, not production data)
- A fresh temporary SQLite database created with `migrate()` and seeded with synthetic rows (intentional orphans) to test detection queries and trigger behavior

Commands executed:

| Command | Result |
|---|---|
| `grep -rn "FOREIGN KEY\|REFERENCES" drizzle db --include=*.sql --include=*.ts` | 0 matches (no declarations) |
| Read-only SQLite queries on a copy of `data/aeroplan.sqlite` (27 orphan checks, JSON checks) | Executed; results in sections 3 and 4 |
| Fresh temp DB via `bun` + `selfhost/migrate.mjs` + 22 intentional synthetic orphan groups | 22/22 groups detected; 1 trigger blocked an invalid component insert; 1 trigger blocked an overlapping installation |
| `bun tests/migration-gate.test.mjs` | PASS — 107 checks, exit 0 |
| `bun tests/pg-schema.test.mjs` | PASS — 14 checks, exit 0 |
| `git diff --check` | PASS |

Limitations: this is not production data, not a real company database, and not a live PostgreSQL or D1 run. Node, Docker, browser and external acceptance were not run. The existing local database is at the pre-F-09 ledger (23 migrations; `sql:0.75.0_auth_baseline.sql` is not yet applied there); no migration was run against it.

## 2. Verified Schema Facts

- 26 application tables; 36 indexes; 15 JSON document columns (`records.data`, `extension_items.data`, `planning_items.data`, `corrections.data`, `program_revisions.data`, `accomplishments.data`, `flights.data`, `effective_values.data`, `acceptance_checks.data`, `import_batches.data`, `settings_versions.data`, `approval_bindings.data`, `backup_catalog.manifest`, `restore_rows.payload`, `restore_runs.report`).
- `FOREIGN KEY` / `REFERENCES` count: **0** in `drizzle/*.sql`, **0** in `drizzle/pg/0001_initial.sql`, and no `references()` calls in `db/schema.ts`. `drizzle/meta/*_snapshot.json` records `"foreignKeys": {}`.
- `selfhost/storage.mjs` sets `PRAGMA foreign_keys=ON`; with no declared constraints it currently has no effect.
- All relationship integrity today comes from application guards (`lib/domain.ts` dependency guards, `lib/record-write.ts`, `lib/approval-policy.ts`, route checks) and from backup-restore validation (`lib/backup-format.ts`). Those checks are skipped by direct SQL, imports that do not call them, or future routes that forget them.
- PostgreSQL candidate schema is generated from `drizzle/*.sql` by `scripts/pg-schema.mjs` and checked for 26 tables / 36 indexes / 15 jsonb columns by `tests/pg-schema.test.mjs`. The PostgreSQL decision document keeps production on SQLite; there is no PostgreSQL runtime driver. D1 is preview-only and has no runner for `db/migrations`.
- Existing delete paths found in application source:
  - `DELETE FROM extension_items` for `airport`, `directive_authority`, `aircraft_certificate` and `program_definition` (registration/update paths).
  - `DELETE FROM document_versions` in `aircraft-certificates`, `aircraft-opening-balance`, `component-documents`, and `operations` (replaced/stale revision cleanup); object blobs are retained (F-18).
  - `DELETE FROM write_leases` on lease release.
  - Restore engine (`lib/backup-engine.ts`) deletes and reinserts every table in `restoredBusinessTables`, in this order: `extension_items`, `document_versions`, `import_batches`, `approval_bindings`, `records`, `program_revisions`, `accomplishments`, `flights`, `corrections`, `effective_values`, `planning_items`.
  - **No application route was found that deletes** `workspaces`, `records`, `planning_items`, `corrections`, `flights`, `accomplishments`, `program_revisions`, `effective_values`, `counter_versions`, `approval_bindings`, `members`, or `_local_users`. Members/accounts are disabled or unlinked instead of deleted.
- Triggers installed by `0.73.0`/`0.74.0` (SQLite only) are listed in `docs/F04_JSON_INTEGRITY_ASSESSMENT.md`. Two verified trigger gaps affect relationships:
  1. `trg_component_status_install` checks `records` with `kind='component'`; the live component registry is `planning_items` with `kind='component'`. A synthetic installation referencing a `records` component row passed the trigger while no `planning_items` component existed (orphan detected by the relationship query).
  2. Installation rules (`trg_one_active_install`, `trg_no_overlap_install`, `trg_valid_install_dates`, `trg_component_status_install`) are `BEFORE INSERT` only; there are no `BEFORE UPDATE` variants for them.

## 3. Orphan / Dangling-Reference Results

### 3.1 Read-only copy of local workspace database (`data/aeroplan.sqlite`)

Row counts (redacted): `records` 8 (aircraft 3, task 3, aircraft_certificate 2), `extension_items` 142 (airport 105, directive_authority 18, notification_job 8, lease_settlement 2, lease_invoice 2, alert_incident 2, ad_directive 2, lease_contract 1, ad_compliance_history 1, ad_compliance 1), `members` 5, `workspaces` 1, `settings_versions` 11, `approval_bindings` 1, `audit` 9, `planning_mutex` 1, `recovery_control` 1, `_local_audit_chain` 51, `_local_auth_audit` 42, `_local_users` 5, `_local_sessions` 1, `_local_login_limits` 2, `_local_migrations` 23. All other application tables have 0 rows.

Orphan checks executed (all returned **0**):

| Group | Checks (count result 0 each) |
|---|---|
| Workspace / membership | members→workspaces; members.user_id→_local_users; workspaces.owner_user_id→_local_users; records.owner→workspaces; extension_items.workspace_id→workspaces; planning_items.workspace_id→workspaces; audit.owner→workspaces |
| Records / aircraft / tasks | task.data.aircraftId→aircraft record (missing and blank/null); task.data.programRevisionId→program_revisions; aircraft_certificate.data.aircraftId→aircraft record; planning component installation.aircraftId→aircraft record |
| Components / documents | component_installation.data.componentId→planning_items(kind=component); same check against records(kind=component); document_versions.document_id→extension_items(kind=document) |
| Operations | flights.aircraft_id→aircraft record; accomplishments.task_id→task record; counter_versions.aircraft_id→aircraft record; counter_versions.component_id→planning_items component; counter_versions.correction_id→corrections; counter_versions.reverses→counter_versions |
| Approvals / effective values / settings | approval_bindings.target_id→any supported target table; effective_values.target_id→supported target table; settings_versions.previous_id→settings_versions |
| Ingest / alerts / restore | ingest_rate.token_id→ingest_tokens; alert_receipts.user_id→_local_users; restore_rows.run_id→restore_runs; restore_runs.backup_id→backup_catalog |

Total F-01 orphan rows in the local sample: **0**.

### 3.2 Synthetic temporary database (detection proof)

A fresh temporary DB migrated with the current project (`migrate()`) was seeded with valid minimal rows and 22 intentional orphan rows. All 22 groups were detected with the same read-only queries (each returned 1; total 22). The invalid inserts were accepted by SQLite because no FK exists; the only blocked inserts were the ones covered by existing F-04 triggers:
- component record without `manufacturer` → blocked: `manufacturer required`;
- second active installation for the same component with an overlapping period → blocked: `overlapping installation period`.

This confirms both the detection queries and the current gap: 16 of 17 synthetic orphan inserts were accepted without error.

## 4. Relationship Inventory

Legend: key columns and nullability are from the actual SQLite schema; "orphans" is local read-only / synthetic; "proposed" is a design proposal awaiting owner approval, not implemented.

| ID | Parent → Child | Key columns / nullability | Required? | App-level validation today | Indexes / uniqueness today | Orphans local / synthetic | Current delete/update behavior | Proposed enforcement and rationale |
|---|---|---|---|---|---|---|---|---|
| R1 | `workspaces` → `members` | `members.workspace_id` NOT NULL → `workspaces.id` | Mandatory | Team/access routes, `bootstrapWorkspace`, backup scope | Unique `member_workspace_email(workspace_id,email)`, `member_workspace_user(workspace_id,user_id)` (NULL user_id allowed); no FK | 0 / 1 | No route deletes a workspace; members are disabled, not deleted; restore deletes/reinserts members per workspace | `ON DELETE RESTRICT`, `ON UPDATE NO ACTION`. Workspace deletion would destroy aviation records; require an explicit owner-only procedure if ever needed. |
| R2 | `workspaces` → workspace-scoped tables (`program_revisions`, `accomplishments`, `corrections`, `effective_values`, `flights`, `acceptance_checks`, `planning_items`, `extension_items`, `settings_versions`, `import_batches`, `approval_bindings`, `alert_receipts`, `backup_catalog`, `restore_runs`, `restore_rows`, `write_leases`, `ingest_tokens`) | `workspace_id` NOT NULL → `workspaces.id` | Mandatory | Access context scope, `bootstrapWorkspace`, restore scope checks | Table-specific unique indexes; no workspace FK | 0 / 0 (checked subset) | No workspace delete route; restore deletes rows inside the workspace, not the workspace | `RESTRICT`. Guarantees no cross-workspace orphan rows; workspace IDs are fixed (`maintenance-department`). |
| R3 | `_local_users` → `members.user_id`, `workspaces.owner_user_id`, `alert_receipts.user_id` | `members.user_id` NULL; `workspaces.owner_user_id` NOT NULL; `alert_receipts.user_id` NOT NULL | Member link optional (pending invite); owner and receipt user mandatory | LocalAuth/team routes; owner provisioning; backup-format validates members in snapshot | Unique `member_workspace_user`; no FK | 0 / 1 (synthetic) | No `DELETE FROM _local_users` in app; accounts are disabled; D1 uses platform identity headers, no `_local_users` table | **No cross-runtime FK.** `_local_users` is self-host only; D1 preview uses platform user IDs. Keep as validated text; optionally self-host-only check/trigger after owner decision. Defer. |
| R4 | `workspaces` → `records` (via `owner`) | `records.owner` NOT NULL → `workspaces.id` | Mandatory | Every record route scopes by `owner`; backup-format checks workspace scope | `records_scope_kind(owner,kind,id)`, partial expression indexes on aircraft/task JSON; no FK | 0 / 0 | No record delete route; restore deletes/reinserts `records` inside guard | `RESTRICT` on `owner`. Note: `owner` is a workspace ID, not a user ID. |
| R5 | `records(kind='aircraft')` → `records(kind='task').data.aircraftId` | JSON text (`data` NOT NULL); effective `aircraftId` is required by `prepareTaskRecord` and backup validation | Mandatory for tasks | `lib/record-write.ts` requires an aircraft in scope; task routes; `backup-format.ts` `ref(planeIds, r.data.aircraftId)` | Expression index `records_task_aircraft(owner, json_extract(data,'$.aircraftId')) WHERE kind='task'` | 0 / 1 | Tasks are closed/withdrawn by status, not deleted; no task delete route | JSON field cannot be a direct FK. Propose application validation + a `BEFORE INSERT/UPDATE` trigger that checks `records(id,kind='aircraft',owner)` in F-04 stage; consider normalized column only after owner decision. `RESTRICT` retention (no cascade). |
| R6 | `records(kind='aircraft')` → `records(kind='aircraft_certificate').data.aircraftId` | JSON text | Mandatory in practice | Certificate route validates aircraft; backup-format `normalizeCertificate` | No dedicated JSON index | 0 / 0 | Certificate route deletes `extension_items` rows and `document_versions`; no records delete found. Local sample stores certificates in `records`, which is a legacy shape note for owner confirmation | Trigger/app validation; no direct FK possible on JSON. |
| R7 | `program_revisions` → `records(kind='task').data.programRevisionId` | JSON text, nullable | Optional | `prepareTaskRecord` checks approved/superseded retained revision; backup-format `ref(programIds, ...)` | No dedicated index on `programRevisionId` | 0 / 1 | Program revisions become `superseded`, not deleted; no delete route | Application validation, optional trigger; no JSON FK. |
| R8 | `records(kind='aircraft')` → `planning_items(kind='component').data.installation.aircraftId` | JSON text, nullable | Optional | `record-write.ts` (managed counters), `backup-format.ts` `ref(planeIds, installation.aircraftId)`, route validations | Expression index `planning_component_aircraft` | 0 / 0 | No planning delete route; components become superseded/updated | Trigger/app validation in F-04; no JSON FK. |
| R9 | `planning_items(kind='component')` → `extension_items(kind='component_installation').data.componentId` | JSON text; required for installations | Mandatory in practice | Route guards; `backup-format.ts` checks component/records; existing trigger checks **records** (legacy), not planning_items | Unique `extension_code(workspace_id,kind,code)`; no index on `componentId` | 0 / 1 (planning), 0 / 0 (records) | Installations change status/lifecycle; no delete route found | Fix trigger to check `planning_items` (kind='component', same workspace) and add `BEFORE UPDATE` variants; no JSON FK. Verified trigger gap. |
| R10 | `extension_items(kind='ad_directive' / 'ad_compliance' / 'component_compliance')` JSON links: `directiveId`, `aircraftId`, `componentId`, `evidenceVersionId(s)`, `complianceId` | JSON text; required/optional per kind | Mandatory for compliance/directive links; evidence optional | `normalizeCompliance` in `fleet-compliance.ts`, route guards, `backup-format.ts` refs | Unique `extension_code`; `evidenceVersionIds` / `directiveId` not indexed | 0 / 1 each (synthetic); local sample has 1 blank optional `evidenceVersionId` (`''`) | Compliance records/history are append-only (`history` triggers); no compliance delete route found | Application validation + targeted triggers for kind-specific refs; keep append-only history. No cascade. |
| R11 | `document_versions.document_id` → `extension_items(kind='document')` **or** one of the version families | `document_id` NOT NULL | Mandatory parent for library documents; **polymorphic family** for certificates, corrections, directives, lease attachments | `backup-format.ts` explicitly exempts `aircraft_certificate` fileVersionIds, correction `fileVersionId`, `ad_directive.fileVersionId`, lease-contract attachment versionIds; otherwise `ref(docIds, v.document_id)` | Unique `document_revision(document_id, revision)` | 0 / 1 | `document_versions` rows are deleted by certificate/opening-balance/component-document/operations cleanup; object blobs retained (F-18) | **Do not add a single FK to `extension_items`**: it would break valid certificate/correction/directive/lease attachment versions. Propose documenting the family rule and enforcing via trigger/app validation; owner decision on adding a `parent_kind` column later. |
| R12 | `workspaces` → `document_versions` | `document_versions.workspace_id` NOT NULL → `workspaces.id` | Mandatory | Route scope and restore scope | No dedicated workspace index beyond unique doc revision | 0 / 0 | Rows deleted in explicit cleanup routes (see R11) | `RESTRICT` on workspace. |
| R13 | `records(kind='aircraft')` → `flights` | `flights.aircraft_id` NOT NULL → `records.id`; `flights.workspace_id` NOT NULL → `workspaces.id` | Mandatory | `postActualFlight` looks up aircraft record and checks readiness; `backup-format.ts` `ref(planeIds, f.aircraft_id)`; unique reference/departure per workspace+aircraft | Unique `flight_reference(workspace_id,aircraft_id,reference)`, `flight_departure(workspace_id,aircraft_id,departure)`; index `flights_scope_departure` | 0 / 1 | No flight delete route found; restore deletes/reinserts `flights` | FK `aircraft_id → records(id)` with `ON DELETE RESTRICT` plus a kind check trigger (`kind='aircraft'` and same workspace; the FK alone cannot carry `kind`). Workspace FK `RESTRICT`. Retention: flights are aviation usage history. |
| R14 | `records(kind='task')` → `accomplishments` | `accomplishments.task_id` NOT NULL → `records.id`; `workspace_id` NOT NULL → `workspaces.id` | Mandatory | Execution routes; `backup-format.ts` `ref(taskIds, e.task_id)`; unique per workspace+task | Unique `accomplishment_workspace_task(workspace_id, task_id)` | 0 / 1 | No delete route; restore deletes/reinserts `accomplishments` | FK `task_id → records(id)` `RESTRICT` + kind trigger; workspace FK `RESTRICT`. |
| R15 | `corrections` (polymorphic target by `kind` / `baseKind`) | `corrections.kind` NOT NULL, `target_id` NOT NULL, `workspace_id` NOT NULL | Mandatory | Operations/approval guards; `backup-format.ts` `correctionTargets`: `counters`/`identity`→aircraft records, `configuration`/`independent_counters`→planning components, `flight`→flights, `completion`→accomplishments; unknown kinds rejected | Indexes `corrections_priority`, `corrections_effective_as_of`, `corrections_superseded_by`; no FK | 0 / 1 | No delete route; corrections are `superseded_by` chains, history retained; restore deletes/reinserts `corrections` | No single FK possible. Propose workspace FK `RESTRICT`, app/trigger validation per kind; retain correction rows (audit trail). |
| R16 | `effective_values` | `kind` / `target_id` NOT NULL; `version` NOT NULL (correction ID); `workspace_id` NOT NULL | Mandatory | `lib/domain.ts` hydration, `technicalContext`; `backup-format.ts` refs (`flight`→flights, `completion`→accomplishments, `version`→corrections) | Unique `effective_target(workspace_id,kind,target_id)` | 0 / 1 each | Values are overridden/updated; no delete route found; restore deletes/reinserts | No polymorphic FK on `(kind,target_id)`. Propose FK `version → corrections(id)` `RESTRICT`, workspace FK `RESTRICT`, trigger/app check for target by kind. |
| R17 | `counter_versions` | `aircraft_id` NOT NULL → `records(id)`; `correction_id` NOT NULL → `corrections.id`; `component_id` NULL → `planning_items(id)`; `reverses` NULL → `counter_versions.id`; `workspace_id` NOT NULL | Aircraft/correction mandatory; component/reversal optional | Created by operations route from approved corrections; route cascades and checks; no dedicated generic validator found | Unique `counter_version_correction(workspace_id,correction_id)`, unique partial `counter_version_reversal(workspace_id,reverses)`; indexes `counter_version_asof`, `counter_version_component` | 0 / 1 each | No delete route; reversal creates a new row; tests delete rows directly (not production) | FKs `aircraft_id`, `correction_id`, `component_id` `RESTRICT`; self-FK `reverses` is a SQLite rebuild hazard — propose trigger or a reviewed runner rebuild capability. Workspace FK `RESTRICT`. |
| R18 | `approval_bindings` | `entity` / `target_id` NOT NULL (polymorphic); `workspace_id` NOT NULL; `source_etag` NOT NULL | Mandatory | `approval-policy.ts` policyWrites/routePolicy mapping; `backup-format.ts` validates `taskEvent` and approvals; no FK | Unique `approval_attempt(workspace_id,entity,target_id,source_etag)` | 0 / 1 | Rows are appended on submit; signoffs are added in place on the latest row; no delete route; restore deletes/reinserts; task bindings carry `taskEvent` | **Never cascade-delete approval evidence.** Workspace FK `RESTRICT`; keep polymorphic target validation in app/trigger; target deletion must not silently remove bindings (`RESTRICT` on target tables). |
| R19 | `settings_versions` self history | `previous_id` NULL → `settings_versions.id` | Optional | Settings route supplies previousId; seed rows use NULL; no FK | Index `settings_scope_version(workspace_id,kind,code,created)`; PK id | 0 / 1 | Versions are immutable history; no delete route | Self-FK `previous_id → id` `RESTRICT` is a SQLite table-rebuild hazard (see §6); propose trigger or reviewed rebuild. Workspace FK `RESTRICT`. |
| R20 | `backup_catalog` / `restore_runs` / `restore_rows` | `restore_runs.backup_id` NOT NULL → `backup_catalog.id`; `restore_rows.run_id` NOT NULL → `restore_runs.id`; `restore_rows.workspace_id` NOT NULL → `workspaces.id` | Mandatory | Restore engine creates rows; `backup-format.ts` validates snapshot; no FK | Unique `restore_run_row(run_id,table_name,row_id)`; index restore? PKs | 0 / 1 | Restore flow creates rows; no general delete route found; restore run report is operational history | FK `restore_rows.run_id → restore_runs.id` `RESTRICT` (or `CASCADE` only if owner confirms runs are purged together); `restore_runs.backup_id → backup_catalog.id` `RESTRICT`; workspace FK `RESTRICT`. Owner decision on ephemeral retention. |
| R21 | `ingest_tokens` / `ingest_rate` | `ingest_rate.token_id` PK → `ingest_tokens.id`; `ingest_tokens.workspace_id` → `workspaces.id` | Mandatory | Ingest auth uses token hash; rate row upsert; no FK | PK `token_id`; unique `ingest_token_hash` | 0 / 1 | Tokens are revoked via `revoked_at`, not deleted; rate is upserted | FK `ingest_rate.token_id → ingest_tokens.id` `RESTRICT` (or `CASCADE` on token deletion; tokens are not deleted today); workspace FK `RESTRICT`. |
| R22 | `alert_receipts` | `workspace_id` NOT NULL → `workspaces.id`; `user_id` NOT NULL (runtime identity) | Mandatory | Notification routes; unique receipt key | Unique `alert_receipt(workspace_id,user_id,fingerprint)` | 0 / 0 | No delete route found | Workspace FK `RESTRICT`; `user_id` is runtime-specific (defer, same as R3). |
| R23 | `audit.owner` | `audit.owner` NOT NULL → `workspaces.id` | Mandatory | Audit writes are scoped; append-only triggers and signed chain (`selfhost/audit-integrity.mjs`); backup scope | `audit_owner_created(owner,created DESC)` | 0 / 0 | Append-only; never updated or deleted | **Defer** in first F-01 wave: audit integrity is signed/appended and workspace is never deleted; an FK is compatible in principle but touches the integrity-critical table. Re-evaluate with F-07/F-02. |

## 5. Delete / Update Policy Proposal (Owner Decision Required)

Verified domain behaviour: aviation records, approvals, compliance history, corrections, counter versions, audit and document metadata are retained for traceability. Deletion routes exist only for reference/registration rows (`airport`, `directive_authority`, `aircraft_certificate`) and stale document versions/replaced program definitions. Workspaces, records, tasks, planning items and approvals are not deleted by the application.

Proposed policy, evaluated per relationship (not a blanket cascade):

| Policy | Use | Rationale |
|---|---|---|
| `RESTRICT` / `NO ACTION` (default) | All parent records that carry aviation/traceability meaning: `workspaces`, `records`, `planning_items`, `program_revisions`, `corrections`, `accomplishments`, `flights`, `counter_versions`, `approval_bindings`, `document_versions`, `settings_versions`, `ingest_tokens`, `backup_catalog`, `restore_runs` | Prevent silent loss of history and dangling references. A delete must be an explicit owner-approved procedure, never a side effect. |
| `CASCADE` (candidate only) | Ephemeral operational children such as `restore_rows` when a `restore_runs` row is purged, or `ingest_rate` when a token is purged | These are derived/operational rows, not audit evidence. No application route deletes these parents today, so this has no current behavioural effect. Owner must confirm before use. |
| `SET NULL` | Not proposed for mandatory evidence links | Would erase provenance (aircraft, task, correction, approver, document). Not appropriate for aviation history. |
| Soft delete | Not in current schema for parent entities; members/accounts already use `state='disabled'` / `revoked_at` | Keep existing soft-disable fields; do not introduce soft delete in F-01 without a separate design. |

`ON UPDATE` is `NO ACTION` everywhere: primary IDs are immutable UUID/text keys; no route changes them.

## 6. SQLite and PostgreSQL Parity Implications

- Production runtime is SQLite self-host (`docs/POSTGRES_DECISION_AR.md`: stay on SQLite in this phase; PostgreSQL is a future stage; D1 is preview-only). PostgreSQL has no runtime driver and no live integration test; `drizzle/pg/0001_initial.sql` is a generated parity artifact checked by `tests/pg-schema.test.mjs` (14 checks).
- Adding FKs on SQLite requires a **table rebuild** (SQLite cannot add a table constraint with `ALTER TABLE`). The F-08 runner executes each migration in one transaction and rejects `PRAGMA`/`BEGIN`/`COMMIT` statements. A rebuild that creates a new child table referencing an old table, or a self-referencing rebuild (`settings_versions.previous_id`, `counter_versions.reverses`), can be blocked when dropping the old table with `foreign_keys=ON`. This must be validated and decided before implementation:
  - Option A (no runner change): add real FKs only on child tables that are not self-referencing and only where parent tables are not being dropped in the same step; enforce self-references and JSON references with validated triggers. Order parent-first among rebuilt tables.
  - Option B (runner change, needs owner approval): add a reviewed migration mode that safely rebuilds tables with `foreign_keys` disabled outside the transaction, with explicit tests and checksum coverage. This changes the accepted F-08 gate and needs its own review.
- Restore engine order conflict: `lib/backup-engine.ts` deletes and reinserts `restoredBusinessTables` one table at a time in a single batch, in the order `extension_items → document_versions → import_batches → approval_bindings → records → program_revisions → accomplishments → flights → corrections → effective_values → planning_items`. With `RESTRICT` FKs, deleting `records` before `accomplishments`/`flights` would fail when rows exist. Resolution must be chosen and tested:
  - change the restore loop to delete all tables child-first and insert parent-first, or
  - use `NO ACTION DEFERRABLE INITIALLY DEFERRED` FKs for restored tables (checks run at commit; supports the existing batch order), or
  - temporarily defer FK checks in the restore transaction (would need explicit, tested support).
  The restore engine change is code, not documentation; therefore this report only proposes it.
- PostgreSQL parity: if SQLite FKs are added, `scripts/pg-schema.mjs` and `tests/pg-schema.test.mjs` must translate FKs into `drizzle/pg/0001_initial.sql` and assert parity (and `db/schema.ts` should declare the same references). PostgreSQL runtime verification would still be unavailable; the owner decision remains "SQLite production, PostgreSQL candidate".
- D1/Cloudflare: preview-only, no runner for `db/migrations`; no F-01/F-04 guarantee is claimed for D1.

## 7. Existing Data Compatibility and Remediation Proposal

- The local representative sample has **0 orphan rows** across 27 checks, so the F-01 constraints can be enabled without data cleanup on that sample. This is not a guarantee for a real company database; a production preflight must run first.
- No cleanup, deletion, backfill, or data rewrite was performed in this stage.
- Proposed remediation flow (not executed):
  1. Run the preflight orphan queries (read-only) on the production copy and on the upgrade-test fixture.
  2. If any orphan exists: do not auto-delete. Produce a report (table, row ID, missing parent, kind/state, age) for owner review; define an explicit correction or quarantine script per row class; require a verified backup before applying it.
  3. Rerun the preflight until all blocking groups are 0 or explicitly waived in writing by the owner.
  4. Only then apply the F-01 migration, in one transaction per file through the F-08 runner.
- Legacy compatibility notes: empty/optional JSON values, legacy component ownership (`records` vs `planning_items`), legacy certificate location (`records` rows vs `extension_items`/`document_versions`), and the document-version family exemptions in `backup-format.ts` must be respected. Details are in `docs/F04_JSON_INTEGRITY_ASSESSMENT.md`.

## 8. Adoption Blockers / Decisions for the Owner

1. Confirm the deletion matrix (RESTRICT default; whether any `CASCADE` exceptions are approved).
2. Confirm the SQLite rebuild approach (Option A with triggers for self/JSON refs, or Option B runner capability).
3. Confirm the restore-engine change (child-first deletes / parent-first inserts, or deferrable FKs).
4. Confirm whether `_local_users` identity links stay runtime-specific text (no FK) because D1 preview has no `_local_users`.
5. Confirm the workspace-scope FK scope and whether `audit.owner` stays deferred.
6. Confirm PostgreSQL parity treatment for FKs (generated candidate + unit checks only, no runtime claim).

**No F-01 implementation, schema change, trigger, or cleanup is approved or completed. Phase B remains OPEN and `finalClosure=false`.**

## 9. Stage 0 Addendum (2026-12-28)

Owner approved D1–D8 and the F-04 rule catalogue on 2026-12-28. Stage 0 added a read-only preflight tool (`scripts/f01-f04-preflight.mjs`) and a disposable backup/restore rehearsal log (`docs/F01_F04_STAGE0_PREFLIGHT_AND_BACKUP.md`); no migration or schema change was made.

Additional verified document-version families were found in route code while building the preflight: component release documents (`document_id = 'component|' + componentId`), aircraft opening-balance documents (`aircraftId + '|opening_balance'`), aircraft certificate composite IDs (`aircraftId + '|' + certificateType + '|' + recordId`), and record attachments (`document_id = record id`). The preflight `document_versions_parent` check accepts these families in addition to library documents, directives, lease contracts, and corrections. This corrects the narrower family list in R11 for preflight purposes only; the decision not to add a single FK to `extension_items` is unchanged. Migration stages had not started in Stage 0.

## 10. F-01 Stage A Addendum (2026-12-28)

F-01 Stage A was implemented as `db/migrations/0.76.0_f01_foreign_keys_core.sql` per approved D1–D8: 13 core tables rebuilt with 15 `RESTRICT` foreign keys, `settings_versions.previous_id` enforced by insert/update/delete triggers, `members.user_id` and `alert_receipts.user_id` left without `_local_users` FK (D5), and field history in `app/api/data/route.ts` fixed to reference the previous settings version id. PostgreSQL schema candidate and parity tests now include the same 15 FKs. A disposable local preflight, encrypted backup/restore, and 0.74.0→0.76.0 copy upgrade rehearsal passed with all 13 Stage A tables' rows unchanged; production preflight/backup remains an operator precondition. Details and CI evidence: `docs/F01_F04_STAGE_A_CORE_FOREIGN_KEYS.md`. Stage A CI run #1000 (id `52266381949`, commit `414d4d4`) completed successfully. The Stage A branch was merged into `main` as merge commit `9be3f82ed6026e3ce9e3c752ffea89df334db35d`; branch docs CI run #1001 (id `52267771828`, commit `79e59f9`) and main merge CI run #1002 (id `52268867563`, commit `9be3f82`) also completed successfully. F-01 Stage B/C, JSON reference triggers, F-04 stages, and data cleanup are not started; Phase B remains **OPEN** and `finalClosure=false`.
