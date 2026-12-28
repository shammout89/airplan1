# AeroPlan — F-04 JSON and Domain-Data Integrity Assessment

| Field | Value |
|---|---|
| Date | 2026-12-28 |
| Stage | Analysis and evidence only. No schema, trigger, migration, source, or data change. |
| Finding | F-04 (P2): JSON-blob domain model lacks comprehensive DB-level validation |
| Baseline commit | `cb77fe9a22252a4e51c5401502eaeaea7c594687` (F-09 CI verified; run 52152857590 / run #990, success) |
| Supported production target | Self-host Docker, Node 24, SQLite. D1 is preview/development only. PostgreSQL is a schema-parity candidate only. |
| Phase B | **OPEN** |
| `finalClosure` | `false` |
| Implementation status | **Not approved and not started.** |

## 1. Evidence Basis and Limitations

Sources read: `db/schema.ts`, all `drizzle/*.sql`, `drizzle/pg/0001_initial.sql`, `db/migrations/0.73.0_triggers.sql`, `0.74.0_ad_compliance_history.sql`, `0.75.0_auth_baseline.sql`, `lib/payload.ts`, `lib/record-write.ts`, `lib/aircraft.ts`, `lib/task-validation.ts`, `lib/backup-format.ts`, `lib/approval-policy.ts`, `lib/extensions.ts`, `lib/flight-post.ts`, `app/api/**` JSON queries/validators, and the trigger list in a read-only copy of `data/aeroplan.sqlite`.

Executed read-only checks: SQLite queries on a copy of the local workspace DB (12 JSON data tables, required-field/enum checks, 14 JSON-reference checks); synthetic temporary DB via `bun` + `selfhost/migrate.mjs` (16 invalid inserts attempted, 1 existing trigger blocked an invalid component record, 1 overlap trigger blocked a duplicate installation). Also `bun tests/migration-gate.test.mjs` (107 checks) and `bun tests/pg-schema.test.mjs` (14 checks) passed.

Limits: local development sample only (small, synthetic-marked data; not a company database). No production data, no browser/Docker/Node runtime, no live PostgreSQL. The full product persistence is spread across 77 API routes and ~160 `lib/` modules; this assessment covers the schema, triggers, validators and read paths inspected, not an exhaustive line-by-line audit of every route.

## 2. JSON-Backed Data Inventory (Verified)

Schema columns that store JSON documents (15, matching `tests/pg-schema.test.mjs`):

| Table.column | Shape / kind | Existing validation (verified) | Trigger coverage today |
|---|---|---|---|
| `records.data` | `kind` = aircraft, task, field (local sample also has legacy `aircraft_certificate` rows) | Zod envelope `recordWriteSchema` (`lib/payload.ts`); `prepareAircraftRecord` → `normalizeAircraft` + `aircraftIssues`; `prepareTaskRecord` → `taskLimits`, `requireAircraftReady`; `prepareFieldRecord` → `normalizeField`; restore `validateSnapshot` checks task/aircraft shapes | `trg_component_identity_insert` only (for `kind='component'`, INSERT only, not UPDATE); no triggers for aircraft/task/field/aircraft_certificate fields |
| `extension_items.data` | ~49 distinct kind literals found in code (e.g. airport, directive_authority, ad_directive, ad_compliance, component_compliance, component_installation, component_compliance_history, ad_compliance_history, ad_evidence_migration_exception, document, lease_contract, lease_invoice, lease_settlement, defect, deferral, deferral_rule, defect_extension, rectification, schedule_variation, technical_revision, applicability, technical_execution, unit_*, stock, material, stock_move, stock_lot, user_notification, notification_job, alert_incident, notification_read, access_grant, oooi_partial, oooi_alias, webhook_subscription, webhook_delivery, integration_event, field_report, field_device, damage_finding, repair_order, repair_receipt, component_pool, pool_loan, component_reserve, redelivery_settlement, lessor_portal_token, aircraft_certificate, planner_assignment, aircraft_reference, opening_status, program_definition, acars_stream, etc.) | Kind-specific normalizers/validators in routes and `lib/` (e.g. `fleet-compliance.ts`, `lease.ts`, `lease-billing.ts`, `lease-settlement.ts`, `component-reserve.ts`, `redelivery-settlement.ts`, `damage.ts`, `repair-orders.ts`, `component-pools.ts`, `effectivity.ts`, `scheduling.ts`, `webhooks.ts`, `airports.ts`, `directive-authorities.ts`, `evidence.ts`); full restore validation in `lib/backup-format.ts` | Install/status invariants, applicability invariants, append-only history/exceptions, planning component identity (see §3); **no coverage for the majority of kinds** |
| `planning_items.data` | component, package, movement, profile, unit_profile, resource | Route/normalizer guards; restore validates component installation aircraft, package aircraft/taskIds/resources, movement component/aircraft, unit_profile; expression index `planning_component_aircraft` | `trg_planning_component_identity_insert` and `_update` (kind='component': partNumber + serialNumber required); no trigger for package/movement/profile/unit_profile/resource |
| `corrections.data` | correction kinds (`counters`, `identity`, `configuration`, `independent_counters`, `flight`, `completion`, plus settings-added kinds with `baseKind`) | Operations/approval routes; `backup-format.ts` validates target by `baseKind` and unknown-kind rejection; meta columns have indexes | None |
| `program_revisions.data` | program definition, tasks, effective date, task storage | `normalizeProgram` (restore), program routes; definitions indexed in extension_items; `backup-format.ts` validates definitions/v1 index | None |
| `accomplishments.data` | execution/completion records | Execution routes, `validateTaskApproval` on restore, task/nextTaskId refs validated on restore | None |
| `flights.data` | normalized flight (departure, durationMinutes, cycles, reference, flightNumber, landings, tah/tac) | `postActualFlight` → `normalizedFlight`, `ledgerTotals`, cross-flight time checks; restore checks flight→aircraft link | None |
| `effective_values.data` | override payload for flight/completion | `domain.ts` hydration, `technicalContext`; restore checks target kind refs and correction version | None |
| `acceptance_checks.data` | acceptance case data | Acceptance route validators | None |
| `import_batches.data` | import batch payload | Import route validators | None |
| `settings_versions.data` | approval policies, company profile, ad_feed/ad_feed_state, lessors, etc. | Settings route; restore normalizes `approval`/`company`; approval module normalizer | None |
| `approval_bindings.data` | frozen policy, approvers, signoffs, taskEvent | `approval-policy.ts` writes and reads; `backup-format.ts` validates `taskEvent` (version/sequence/actor/event/hash) and task snapshots | None (deliberately: signoffs are appended to the latest row by update) |
| `backup_catalog.manifest` | backup manifest | `backup-engine`/restore | None |
| `restore_rows.payload` | snapshot row copy | `validateSnapshot` before apply | None |
| `restore_runs.report` | restore report | restore engine | None |

Additional non-JSON text columns: `document_versions` has no `data` column; its file metadata (`storage_key`, `digest`, `published`) is validated by `backup-format.ts` and routes. File blobs are retained after metadata delete (F-18).

## 3. Existing Trigger Coverage and Gaps (Verified)

Triggers in `db/migrations/0.73.0_triggers.sql` and `0.74.0_ad_compliance_history.sql`:

| Trigger | Table / event | Rule | Gap (verified from source and local trigger list) |
|---|---|---|---|
| `trg_component_identity_insert` | `records`, BEFORE INSERT, `kind='component'` | `manufacturer` and `partNumber` non-empty | No UPDATE variant; `kind='component'` records are a legacy storage path; the live registry is `planning_items` |
| `trg_planning_component_identity_insert` / `_update` | `planning_items`, INSERT/UPDATE, `kind='component'` | `partNumber` and `serialNumber` non-empty | OK for identity; no other component fields |
| `trg_one_active_install` | `extension_items`, BEFORE INSERT, `kind='component_installation'` | One active installation per component per workspace | **INSERT only**; no UPDATE variant |
| `trg_no_overlap_install` | `extension_items`, BEFORE INSERT, `kind='component_installation'` | No overlapping `installedAt`/`removedAt` periods per component | **INSERT only**; no UPDATE; NULL `installedAt` comparisons cannot block |
| `trg_valid_install_dates` | `extension_items`, BEFORE INSERT, `kind='component_installation'` | `installedAt<=removedAt`; hours/cycles at install <= removal | **INSERT only**; no UPDATE |
| `trg_component_status_install` | `extension_items`, BEFORE INSERT, `kind='component_installation'` | Component must be `records` kind='component' with status `serviceable`/`in_storage` | **Checks `records`, not the live `planning_items` registry**; INSERT only. Synthetic demo: installation referencing a `records` component row passed while no `planning_items` component existed |
| `trg_history_immutable_update` / `_delete` | `extension_items`, UPDATE/DELETE, `kind='component_compliance_history'` | Append-only | OK |
| `trg_ad_compliance_history_immutable_update` / `_delete` | `extension_items`, UPDATE/DELETE, `kind='ad_compliance_history'` | Append-only | OK |
| `trg_evidence_exception_no_update` / `_delete` | `extension_items`, UPDATE/DELETE, `kind='ad_evidence_migration_exception'` | Append-only | OK |
| `trg_applicability_invariants` / `_update` | `extension_items`, INSERT/UPDATE, `kind IN ('component_compliance','ad_compliance')` | Forbids applicable+not_applicable, not_applicable+non-not_applicable, pending+non-pending | Partial rule set; other kind-specific fields unchecked |

Not covered by any `db/migrations` trigger:
- JSON validity of `data` for all kinds not touched by the triggers above (SQLite TEXT accepts arbitrary text; no `CHECK(json_valid(data))` exists — verified from schema; no invalid row was found in the local sample).
- Required fields/types/enums for `records` aircraft/task/field/aircraft_certificate; `planning_items` non-component kinds; `corrections`, `program_revisions`, `accomplishments`, `flights`, `effective_values`, `acceptance_checks`, `import_batches`, `settings_versions`, `approval_bindings`, `backup_catalog.manifest`, `restore_rows.payload`, `restore_runs.report`.
- The majority of `extension_items` kinds: lease, documents, defects/deferrals/extensions/rectifications, inventory/stock, technical revisions/applicability/execution, OOOI partial/alias, notifications, webhooks, field reports/devices, damage/repair, pools/loans, reserves, redelivery, planner assignment, access grants, program definitions, references, etc.
- Referential existence inside JSON (`aircraftId`, `directiveId`, `componentId`, `evidenceVersionId(s)`, `contractId`, `documentId`, `taskId`, `entity/targetId`, etc.).
- Audit append-only triggers are **runtime-created** by `selfhost/audit-integrity.mjs` (`audit_no_update_audit`, `audit_no_delete_audit`, `audit_seal_*`, `_local_auth_audit`) and are not part of `db/migrations`; they are outside F-04 trigger scope.

## 4. Read-Only Data-Quality Report (Local Workspace Copy)

Source: read-only copy of `data/aeroplan.sqlite` (local development sample, 26 application tables). No data was modified or cleaned.

Row distribution: `records` 8 (aircraft 3, task 3, aircraft_certificate 2); `extension_items` 142 (airport 105, directive_authority 18, notification_job 8, lease_settlement 2, lease_invoice 2, alert_incident 2, ad_directive 2, lease_contract 1, ad_compliance_history 1, ad_compliance 1); `planning_items` 0; `corrections` 0; `flights` 0; `document_versions` 0; `effective_values` 0; `accomplishments` 0; `program_revisions` 0; `acceptance_checks` 0; `import_batches` 0; `settings_versions` 11; `approval_bindings` 1; `restore_rows`/`restore_runs`/`backup_catalog` 0.

| Check | Result |
|---|---|
| Invalid JSON or non-object JSON root in the 12 `data` tables | **0** (all tables: records 8, extension_items 142, settings_versions 11, approval_bindings 1, others 0) |
| `records` kind='aircraft' missing `name` | 0 |
| `records` kind='task' missing `aircraftId` | 0 |
| `records` kind='task' missing `name` | 0 |
| `records` kind='task' invalid `status` (allowed open/closed) | 0 |
| `records` kind='aircraft' invalid `fleetStatus` / `profileStatus` | 0 / 0 |
| Extension states observed | ad_compliance `applied`; ad_compliance_history `recorded`; ad_directive/airport/directive_authority `active`; alert_incident `open`/`resolved`; lease_contract `approved`; lease_invoice/lease_settlement `approved`/`draft`; notification_job `cancelled`/`queued` — no invalid state found |
| JSON reference checks (14 checks: directive/compliance/aircraft/evidence/history/lease contract/incident/document active version/evidenceVersionIds/document activeLinks) | 13 returned **0**; 1 flagged row (see below) |
| Dangling JSON references with a non-empty ID | **0** |

Representative redacted example of the single flagged row (no company/person data): `{id:<redacted UUID>, kind:'ad_compliance', state:'applied', evidenceVersionId:'', aircraftId:<present>, directiveId:<present>, applicability:'applicable', status:'compliant'}`. The empty string is an unset optional field, not a missing document version. Empty optional strings must remain accepted unless the owner decides otherwise.

Synthetic temp DB proof: 22 intentional orphan groups inserted across both relational and JSON references (e.g. `task.data.aircraftId`, `task.data.programRevisionId`, `component_installation.data.componentId`, `ad_compliance.directiveId/aircraftId/evidenceVersionId`, `document_versions.document_id`, approval/effective/counter links); all 22 were detected by the read-only queries. The only trigger-blocked invalid write was `records` component without `manufacturer` (`manufacturer required`); an overlapping active installation was blocked (`overlapping installation period`). These results confirm triggers cover only a small subset and that existing valid data is shape-compatible with preservation.

Legacy shapes to preserve (owner confirmation):
- Extra keys not rejected (Zod `.loose()`, normalizers preserve unknown fields where designed); e.g. local aircraft rows include `_revision`, `_synthetic`, `counterSnapshot`, `counterSource`.
- `aircraft_certificate` rows exist in `records` in the local sample, while current route code manages certificate rows in `extension_items` + `document_versions`; do not reject the legacy location silently.
- `evidenceVersionId` / optional IDs may be `''` (empty string).
- Components exist in `planning_items` (`kind='component'`) in the live model, while `0.73.0` trigger still checks `records` (`kind='component'`) — legacy dual storage must be classified before changing rules.
- History rows are append-only and can carry states such as `recorded`; ad_compliance can be `applied`.
- The local DB ledger has 23 migrations (pre-F-09), so upgrades from pre-0.75 DBs must remain supported.

## 5. Rule Placement Proposal (Application vs Database)

| Rule class | Proposed location | Why |
|---|---|---|
| Structural invariants that must hold for every write path (JSON object root, required identity fields, append-only, closed enum sets with owner-confirmed values, install uniqueness/overlap, cross-row reference existence for high-value IDs) | SQLite `CHECK`/triggers in new versioned migrations (F-04 stages), plus matching application validation | Direct SQL, imports, restore and future routes bypass route-only checks; triggers cover all writers. Must be validated against all existing rows first (no retroactive rejection of valid legacy data). |
| Business/workflow rules (approval order, submitter independence, dates, counter calculations, cross-field consistency, actor permissions, file digest matching, policy freezing) | Application/domain layer (`lib/*`, existing normalizers, `lib/backup-format.ts` for restore) | These depend on workflow state, actor and multi-entity context that SQL triggers cannot express well; keep single source of truth in shared validators and reuse them in import/restore. |
| Polymorphic or open-ended kind-specific JSON shapes (extensions, JSON fields added by settings, dynamic kinds) | Application validation first; DB triggers only after a stable, closed rule list is agreed; restore validation remains authoritative | Avoid freezing evolving schema or rejecting legacy shapes. Preserve backward compatibility. |
| File metadata/digests, object storage keys | Application + restore validation | Blob storage is outside SQL; F-18 handles unreferenced blobs. |
| Audit chain/signatures | Existing `selfhost/audit-integrity.mjs` runtime (not `db/migrations`) | Signed/anchored append-only layer; do not duplicate in F-04 triggers. |

Proposed F-04 rule catalogue for the owner to approve before implementation:
1. JSON-valid object root for the 12 `data` tables (preflight proves 0 violations in local sample; production must be checked).
2. Required-field rules for the highest-value existing kinds: aircraft/task/aircraft_certificate records; planning component/package/movement/profile/unit_profile; component_installation/compliance/directive/history; lease contract/invoice/settlement; document active version; corrections/effective_values; approval_bindings taskEvent. Only rules already enforced by current application/restore validators, to avoid changing accepted data.
3. Closed enum rules where the current code already restricts values (e.g. task status open/closed, aircraft fleetStatus/profileStatus, compliance applicability/status matrix, extension history states).
4. Install trigger completeness: add `BEFORE UPDATE` variants and fix `trg_component_status_install` to use `planning_items` (after owner confirms legacy records component support).
5. Reference-existence triggers only for the narrow high-value JSON refs approved by the owner; otherwise keep in application + restore validation.
6. Import/ETL/restore reuse of the same validators (code implementation later; not started).

## 6. Data-Quality Actions Not Executed

No data cleanup, normalization, backfill, or deletion was performed. The single blank optional `evidenceVersionId` needs no change under the current model. Any future remediation (if a preflight finds real invalid/orphan rows) must follow the owner-approved flow in `docs/F01_F04_STAGED_IMPLEMENTATION_PLAN.md`: report first, explicit correction mapping, verified backup, rerun preflight, then migrate. Never auto-delete aviation history.

## 7. Decisions Requested from the Owner

1. Confirm which legacy shapes must remain accepted (list in §4 and the legacy component/certificate locations).
2. Confirm the F-04 rule catalogue scope and whether triggers may reject future direct-SQL writes that bypass application validators.
3. Confirm whether empty optional strings and unknown keys stay accepted.
4. Confirm the trigger fix for `trg_component_status_install` (`records` vs `planning_items`) and the UPDATE-variant triggers.
5. Confirm PostgreSQL parity treatment for F-04 rules (PostgreSQL candidate only; no runtime claim) and that D1 remains preview-only.

**No F-04 implementation, trigger, migration, validator change, or cleanup is approved or completed. Phase B remains OPEN and `finalClosure=false`.**
