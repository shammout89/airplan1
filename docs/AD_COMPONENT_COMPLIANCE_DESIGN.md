# AD/SB Component-Level Compliance - Architecture & Data Design (proposed 0.73.0)

Status: **DRAFT (revision 8) - awaiting review and approval before any code change.**
This revision closes the twenty points raised in the Revision 6 review: applicability trigger mechanism clarified (service-layer correction + trigger verification), idempotency keys for history events, complete applicability re-evaluation event list, non-serialized identity key format, opening baseline/counter policy, removal of invalid component-vs-aircraft counter comparison, default workflow state for auto-created compliance obligations, workflow history fields, handling of missing baseline with flights, trigger normalization boundary, workspace match across relations, evidence exception log storage, due-change history events, calendar/counter-only directive validation, dueEvaluationMethod confirmation in apply gate, compliance_evidence re-activation, append-only protection for approval_bindings/audit, sourceEtag concurrency, workspace-match tests, and the §11 compliance history row correction. It also adds explicit referential-integrity and workspace-match rules.
Source of decisions: user-approved requirements (multi-limit OR, 5 phases per approved execution plan, component-level compliance, approval workflow, multiple evidence files).

This document answers the eight items requested before programming: ERD, DB schema, migration strategy, applicability rules, aggregation rules, due/counter calculation, approval workflow, and test plan with acceptance criteria.

---

## 0. Decisions adopted (from user approvals)

1. Multi-limit semantics = **OR** by default, but directive-governed (any/all/calendar_only/counter_only). Applies to initial and recurring compliance.
2. Component-level compliance is a **core architectural requirement**, not a future enhancement.
3. Approval workflow is **real** (Draft -> Submit -> Review -> Approve -> Apply), no self-approval, no auto-apply.
4. Evidence = **multiple files** per compliance record, with version history; `COMPLIANCE_EVIDENCE` is the single source of truth after migration.
5. Backward compatibility + canonical matching must be preserved.
6. No programming until this design + schema + migration are approved.
7. `manage_components` is a first-class permission, auto-granted to roles holding `manage_technical` for compatibility.

Resolved: "Compliance threshold" maps to the existing `initialComplianceDays/Hours/Cycles` (initial compliance limit). Grace period is a separate buffer supporting **calendar days, flight hours, and cycles**, with mandatory `value + unit + source` (regulatory reference), stored as an array with at most one entry per unit. Grace is added only to the matching dimension and only when the directive or an approved reference explicitly permits it. See §9 decisions #1, #2, #19 and §6.2.

Revision 8 (this version) additionally resolves: open-obligation visibility vs accomplishment (§5.1, §5.2, §7.4, decision #55); fleet summary counter definitions (§5.2, decision #56); transfer history single-row behavior with previous/new context (§4.4, §2.2, decision #57); DB-level idempotency via unique expression index + operation id (§2.2, §4.5, decision #58); baseline formula removes first-install fallback (§6.6, decision #59); audit exception storage in extension_items (no table alteration) (§3, §7.3, decision #60); trigger decisions unified across §8/§9 (decision #61); expanded re-evaluation events (§4.5, decision #62); batch-vs-unit coexistence rule (§2.2, decision #63); sourceEtag conditional update (§7.2, decision #64); due fields in history shape + directive-limit recompute (§2.2, §4.6, decision #65); approvalAttemptId + complianceKind integrity in §2.6 (decision #66); component status install constraints (§4.4, decision #67); trigger normalization SQL algorithm (§2.4, decision #68); install-overlap boundary rule (§2.4, decision #69); legacy approved-not-applied handling (§3, decision #70); 'all' method degenerate case (§6.1, decision #71).

Revision 7 (this version) additionally resolves: applicability trigger mechanism (§2.4, §4.0.1, decision #34); idempotency keys for history (§2.2, §4.5, decision #35); complete re-evaluation event list (§4.5, decision #36); non-serialized identity key format (§2.2, decision #37); opening baseline/counter policy (§6.4, §6.6, decision #38); removal of invalid component-vs-aircraft counter comparison (§2.2, §2.4, §6.4, decision #39); default workflow state for auto-created obligations (§4.5, §5.1, §7.4, decision #40); workflow history fields (§2.2, §4.6, decision #41); missing baseline with flights (§6.6, decision #42); trigger normalization boundary (§2.4, decision #43); workspace match across relations (§2.4, §2.6, decision #44); evidence exception log storage (§3, §7.3, decision #45); due-change history events (§4.6, decision #46); calendar/counter-only validation (§6.1, decision #47); dueEvaluationMethod confirmation in apply gate (§6.1, §7.4, decision #48); compliance_evidence re-activation (§2.1, §3, decision #49); append-only protection (§7.2, §7.3, decision #50); sourceEtag concurrency (§7.2, decision #51); workspace-match tests (§8, decision #52); §11 compliance history row correction (§11, decision #53); referential-integrity and workspace-match rules (§2.6, decision #54).

---

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
  WORKSPACE ||--o{ RECORD : owns
  WORKSPACE ||--o{ EXTENSION_ITEM : owns
  WORKSPACE ||--o{ DOCUMENT_VERSION : owns

  RECORD ||--o{ AIRCRAFT : "kind=aircraft"
  RECORD ||--o{ COMPONENT : "kind=component"
  RECORD ||--o{ FLIGHT : "flights table"

  EXTENSION_ITEM ||--o{ AD_DIRECTIVE : "kind=ad_directive"
  EXTENSION_ITEM ||--o{ AD_COMPLIANCE_AIRCRAFT : "kind=ad_compliance (aircraft)"
  EXTENSION_ITEM ||--o{ COMPONENT_INSTALLATION : "kind=component_installation (historical)"
  EXTENSION_ITEM ||--o{ COMPONENT_COMPLIANCE : "kind=component_compliance (current state)"
  EXTENSION_ITEM ||--o{ COMPONENT_COMPLIANCE_HISTORY : "kind=component_compliance_history (immutable evaluations)"
  EXTENSION_ITEM ||--o{ COMPLIANCE_EVIDENCE : "kind=compliance_evidence (intermediary)"

  AD_DIRECTIVE ||--o{ AD_COMPLIANCE_AIRCRAFT : "directiveId"
  AD_DIRECTIVE ||--o{ COMPONENT_COMPLIANCE : "directiveId"
  AD_DIRECTIVE }o--o| AD_DIRECTIVE : "supersedesId (replaces)"
  AD_DIRECTIVE }o--o| AD_DIRECTIVE : "revisesId (new revision)"

  COMPONENT ||--o{ COMPONENT_INSTALLATION : "componentId"
  COMPONENT ||--o{ COMPONENT_COMPLIANCE : "componentId (current)"
  COMPONENT ||--o{ COMPONENT_COMPLIANCE_HISTORY : "componentId (evaluations)"
  AIRCRAFT ||--o{ COMPONENT_INSTALLATION : "aircraftId (installed on)"
  COMPONENT_INSTALLATION ||--o{ COMPONENT_COMPLIANCE_HISTORY : "installationContextId"

  AD_COMPLIANCE_AIRCRAFT ||--o{ COMPLIANCE_EVIDENCE : "complianceId"
  COMPONENT_COMPLIANCE ||--o{ COMPLIANCE_EVIDENCE : "complianceId"
  DOCUMENT_VERSION ||--o{ COMPLIANCE_EVIDENCE : "documentVersionId"

  EXTENSION_ITEM ||--o{ APPROVAL_BINDING : "entity/targetId"
```

Key cardinalities:
- One directive x many aircraft compliance records (existing).
- One directive x many component compliance records (new).
- One component x many installations over time (history retained; never deleted on transfer).
- One component x many compliance records (one per directive that applies).
- Evidence: many document versions per compliance record via intermediary `COMPLIANCE_EVIDENCE`. A single document version may be referenced by more than one compliance record.
- One compliance record may be linked to the installation context in which it was assessed (optional FK).
- Component identity uniqueness enforced at DB level: unique (workspace, manufacturer, partNumber, serialNumber), with a sentinel for non-serialized components (serialNumber nullable -> use lotOrBatchId/unitIndex or record id).
- At most one active installation per component at any time (DB constraint + app validation).

---

## 2. Database schema (additions only - no existing table altered)

### 2.1 Reuse existing tables (no schema change)

- `records` (id, owner, kind, data, updated) - add new `kind='component'`. Aircraft already uses this table.
  Note: `records.owner` holds the **workspace id** (same concept as `workspaceId` in extension_items); both refer to the workspace. Triggers use `owner` as the workspace scope for component identity uniqueness.
- `extension_items` (workspaceId, kind, code, state, data, etag, modifiedBy, submittedBy, reviewedBy, approvedBy, created, updated) - add new kinds:
  Note: `extension_items` has **no** `*At` timestamp columns. Transition timestamps are stored inside `data` JSON under the canonical `workflowStageTimestamps` object `{ submittedAt, reviewedAt, approvedAt, appliedAt, modifiedAt, rejectedAt }` (see §2.3 and §7.2), plus `rejectedBy`/`rejectedReason` as sibling keys. `created`/`updated` are row-level timestamps only.
  - `component_installation` (code = `{componentId}:{seq}`)
  - `component_compliance` (code = `{directiveId}|{componentId}`) - **current state** (one row per directive x component).
  - `component_compliance_history` (code = `{directiveId}|{componentId}:{seq}`) - **immutable evaluation records** (one per assessment/transfer/review), carrying installation context and status snapshot. Never updated; new rows appended.
  - `ad_evidence_migration_exception` (code = `{complianceId}:{documentVersionId}`) - append-only log of skipped evidence-migration pairs (missing document version), state='recorded'.
  - `ad_migration_report` (code = `{runId}`) - append-only migration report (Class D review list and counts).
- `compliance_evidence` (code = `{complianceId}:{documentVersionId}`) - intermediary between a compliance record and a document version (many-to-many), with metadata (evidence type, attached date, attached by, description, sort order).
  - **Re-activation rule:** a `compliance_evidence` row is never hard-deleted; removal sets `state='removed'` (soft delete). If the same document version is attached again later, the existing row is re-activated (`state='active'`, `attachedAt`/`attachedBy` updated) instead of inserting a duplicate; the code-based uniqueness prevents a second row. A different document version creates a new row. Reactivation is recorded in `audit` (action `ad.compliance_evidence.reactivated`).
- `document_versions` - reused for evidence files. A document version may be referenced by more than one compliance record via multiple `compliance_evidence` rows.
- `approval_bindings` - reused for workflow tracking.
- `audit` - reused for audit trail.

### 2.2 New logical kinds and their `data` JSON shape

**Component master (`records`, kind='component'):**
```
{
  id, name,
  componentType,        // engine, apu, landing_gear, propeller, avionics, other
  manufacturer,
  partNumber,           // P/N
  serialNumber,         // S/N (nullable)
  lotOrBatchId,         // for non-serialized components (part of alternate key; required if serialNumber is null)
  unitIndex,            // position within a lot/batch (part of alternate key; required if serialNumber is null)
  identityStatus,       // 'confirmed' | 'provisional' (provisional = legacy/incomplete identity, quarantined)
  identityReviewRequired // boolean; true while identity is provisional or under review
  description,
  status,               // serviceable, unserviceable, in_storage, scrapped
  currentAircraftId,    // null if in storage
  currentInstallationId,// FK to active component_installation
  hours,                // component hours (accumulated projection)
  cycles,               // component cycles (accumulated projection)
  countersLastSyncedAt, // ISO date
  counterSyncStatus,    // ok | stale | error | incomplete
  counterSyncError,     // text, nullable
  openingHours,         // FH at registration baseline
  openingCycles,        // FC at registration baseline
  openingReadingDate,   // ISO date of the baseline reading
  openingSource,        // text: where the baseline came from
  openingEvidenceRef,   // document version id supporting the baseline
  openingEnteredBy,     // userId
  openingApprovedBy,    // userId (independent approval)
  catalogRefs: { type, variant }  // optional, mirrors aircraft catalog pattern
}
```
Natural key for records = `id` (UUID). Uniqueness enforced at **DB level** (trigger) on the **normalized** tuple `(workspace/owner, manufacturer_norm, partNumber_norm, serialKey)`, where identity fields are normalized before comparison (trim, collapse internal whitespace to one space, uppercase; null/empty become null) and `serialKey` is:
- `SERIAL:` + `serialNumber_norm` if `serialNumber` is present (serialized component),
- `BATCH:` + `lotOrBatchId_norm` if `serialNumber` is null and `unitIndex` is null but `lotOrBatchId` is present (whole-batch logical component),
- `UNIT:` + `lotOrBatchId_norm` + `:` + `unitIndex` if both `lotOrBatchId` and `unitIndex` are present (one physical unit within a lot),
- `UNIT:` + `unitIndex` if `serialNumber` is null and `lotOrBatchId` is null but `unitIndex` is present (standalone unit; uniqueness is then enforced within (workspace, manufacturer, partNumber) so two such records cannot share the same unitIndex),
- `'PROVISIONAL:' || record.id` for legacy/incomplete records, which sets `identityStatus='provisional'` and `identityReviewRequired=true`.

Each case is mutually exclusive and produces a non-null string in SQLite (no concatenation of NULL). `manufacturer` and `partNumber` are mandatory and non-empty for all cases (see mandatory identity fields below); a NULL or empty value is rejected by the trigger because it would break comparison. A non-serialized component with neither `lotOrBatchId` nor `unitIndex` is rejected (not quarantined), unless it is a migrated legacy record, which is quarantined as provisional.

Mandatory identity fields (hard rule for **new** components):
- `manufacturer` and `partNumber` are **required and non-empty** (NULL or empty string rejected) for every component, serialized or not. The uniqueness trigger relies on these; a NULL value would break comparison in SQLite.
- If `serialNumber` is present (serialized component): `serialNumber` alone is the per-unit key; `lotOrBatchId`/`unitIndex` are optional context only.
- If `serialNumber` is null (non-serialized component): at least one of `lotOrBatchId` or `unitIndex` is required.

Batch-level vs unit-level records (must be distinguished explicitly):
- A record with `lotOrBatchId` set but `unitIndex` null represents the **whole batch/lot** (one logical component covering the entire lot). It cannot be split later without creating new records.
- A record with `unitIndex` set represents **one physical unit** within a lot (unit 1 of lot X, unit 2 of lot X, ...). Each physical unit is its own component record with its own counters and compliance.
- A system that tracks individual physical units MUST use `unitIndex` (or another per-unit discriminator) for every non-serialized unit. `lotOrBatchId` alone is permitted only when the whole lot is tracked as a single logical component.
- Two records sharing `lotOrBatchId` but differing in `unitIndex` are distinct components and do not collide on the uniqueness key.
- **Coexistence rule (Revision 8):** for a given (workspace, manufacturer, partNumber, lotOrBatchId), the lot may be represented **either** as one batch record (`unitIndex` null) **or** as unit records (`unitIndex` set), never both at the same time. A batch record and any unit record sharing the same lot are mutually exclusive; the trigger rejects creation of the second form while the first exists. This prevents the same physical stock from being counted twice in the registry and in compliance. Converting a batch record into unit records (or vice versa) requires retiring the old record (status='scrapped' or 'in_storage' with a closure note) and creating new records; the trigger does not perform the conversion.

Provisional identity is reserved for migrated legacy data and is quarantined: a provisional component cannot be installed, transferred, or used in compliance aggregation until its identity is completed and confirmed. Application-level checks are a convenience only; the trigger is the authority.

**Installation event (`extension_items`, kind='component_installation'):** - historical record, never deleted on transfer.
```
{
  componentId, aircraftId,
  installedAt,          // ISO date
  removedAt,            // ISO date or null (active)
  hoursAtInstall, cyclesAtInstall,
  hoursAtRemoval, cyclesAtRemoval,
  installWorkOrderRef,
  removalWorkOrderRef,
  installationStatus,   // active / closed / transferred
  installedBy, removedBy,
  notes
}
```
code = `{componentId}:{seq}`. State = 'active' while installed, 'closed' after removal. Never deleted (audit). On transfer: set removedAt/hoursAtRemoval on the old record (status='transferred') and create a new record for the new aircraft.

Constraints (DB trigger + app):
- At most one row with `installationStatus='active'` per `componentId` at any time.
- No overlapping periods: new `installedAt` must be > prior `removedAt` (strictly after; equality is an overlap) (or prior must be closed first). See §2.4 boundary rule.
- `installedAt` <= `removedAt` when both present.
- `hoursAtInstall` <= `hoursAtRemoval` when both present; same for cycles.
- **Component status install constraint (Revision 8):** a component may be installed only when its `status` is `serviceable` or `in_storage`. A component with status `unserviceable` or `scrapped` cannot be installed; the install request is rejected. Removal sets status to `in_storage` (or `scrapped` if retired). Transfer requires the component to be currently installed and serviceable.
- Install/removal counter readings are **component readings**, not aircraft readings. They are NOT compared against the aircraft's total counters as a rejection rule (a used component can legitimately have more hours than its current host aircraft). They are validated only for internal sequence (install <= removal) and are reconciled against flights during the install interval (§6.4, §6.6); mismatches raise `counterSyncStatus='incomplete'` and are recorded as gaps, never as a hard rejection.

**Component compliance (`extension_items`, kind='component_compliance'):**
```
{
  directiveId, componentId,
  installationContextId,
  inScopeAtInstall,
  complianceBeforeTransfer,
  applicability,        // applicable / not_applicable / pending
  applicabilityReason,
  assessedBy, assessedAt,
  status,               // compliant / partially_complied / in_progress / overdue / not_applicable / pending
  complianceDate,
  complianceHours,
  complianceCycles,
  complianceMethodUsed,
  accomplishedParts,
  workOrderReference,
  crsReference,
  verifiedBy,
  approvedBy, approvedAt,
  plannedDate, dueDate,
  evidenceVersionIds,   // legacy
  notes
  // workflowState is NOT stored here. extension_items.state is the single source of truth (see §7.2).
}
```
code = `{directiveId}|{componentId}`.

**Component compliance history (`extension_items`, kind='component_compliance_history'):** - immutable evaluation log.
```
{
  directiveId, componentId,
  installationContextId,
  evaluatedAt,
  evaluatedBy,
  applicability,
  applicabilityReason,
  statusSnapshot,        // new status
  previousStatus,        // old status (null on first assessment)
  changeReason,          // text: why the change happened
  countersSnapshot: { hours, cycles },
  aircraftIdAtTime,
  notes,
  // due tracking (Revision 8):
  dueDate,                 // computed due date at evaluation time (null if not applicable)
  dueFH,                   // computed due FH at evaluation time (null if none)
  dueFC,                   // computed due FC at evaluation time (null if none)
  // transfer context (Revision 8): populated only when changeReason starts with 'transfer';
  // a transfer produces exactly ONE history row capturing both contexts (see §4.4).
  previousInstallationContextId, // install context before the transfer (null otherwise)
  previousAircraftIdAtTime,      // aircraft before the transfer (null otherwise)
  // (installationContextId / aircraftIdAtTime hold the NEW context after the transfer)
  // workflow tracking (Revision 7):
  previousWorkflowState,  // workflow state before the transition (null if unchanged/not applicable)
  workflowStateSnapshot,   // workflow state after the transition
  workflowStage,           // which stage moved: submit | review | approve | apply | reject | none
  approvalAttemptId,       // FK to approval_bindings row when the transition is an approval one; null otherwise
  // idempotency (Revision 7/8):
  idempotencyKey,          // stable event id; see §4.5. Unique within (directiveId, componentId).
  operationId              // id of the triggering operation (UUID for user actions; flight id + action for system events); used to regenerate idempotencyKey on retry without collision (Revision 8)
}
```
code = `{directiveId}|{componentId}:{seq}`. Append-only (no update/delete; enforced by trigger).

**Idempotency rule (mandatory, Revision 8):** a history row is inserted only if no row with the same `(directiveId, componentId, idempotencyKey)` already exists. Re-running an event with the same key is a no-op for history insertion. The sequence counter alone does not prevent duplicates; the idempotency key is the authority. `idempotencyKey` is required (non-null) for every history row.

Enforcement has two layers:
- **Application layer:** check-then-insert inside a transaction; on conflict, skip insertion and return the existing row.
- **Database layer:** a unique expression index `UNIQUE INDEX ... ON extension_items (workspaceId, json_extract(data,'$.directiveId'), json_extract(data,'$.componentId'), json_extract(data,'$.idempotencyKey')) WHERE kind='component_compliance_history'`. A concurrent insert with the same key fails with a constraint violation, which the application treats as a no-op (not an error). The index is a schema object created by the migration runner; no table alteration is required.

**Idempotency key generation (Revision 8):** the key is a stable identifier for the *operation*, not a hash of the resulting values. The application generates an `operationId` (UUID) for each user action or system event and persists it with the request; retries reuse the same `operationId`. For system-triggered events, the key derives from the triggering entity id + action (e.g., `flight:{flightId}:update`). The earlier `identity:{componentId}:{fieldHash}` form is withdrawn because a hash of values can collide when identity returns to a previous value; it is replaced by `identity:{componentId}:{operationId}`.

**Compliance evidence (`extension_items`, kind='compliance_evidence'):** - intermediary.
```
{
  complianceKind,       // 'aircraft' | 'component'
  complianceId,
  documentVersionId,
  evidenceType,         // work_order / crs / photo / report / other
  attachedAt,
  attachedBy,
  description,
  sortOrder
}
```
code = `{complianceId}:{documentVersionId}`. State = 'active' / 'removed' (soft delete keeps history).

**Migration helper kinds (append-only, created by the migration runner):**
- `ad_evidence_migration_exception` (code = `{complianceId}:{documentVersionId}`): data JSON = { complianceId, missingDocumentVersionId, legacyField, reason, priorState, acceptedBy, acceptedAt, workspaceId }. State = 'recorded'.
- `ad_migration_report` (code = `{runId}`): data JSON = { runId, counts {classA, classB, classC, classD}, classDRecordIds[], skippedEvidencePairs, evidence_migration_completed_at }. State = 'recorded'.

### 2.3 New fields on existing kinds (additive, optional)

**ad_directive `data` additions (Phase 1):**
- `adCategory`: 'emergency' | 'non_emergency'
- `mandatoryLevel`: 'mandatory' | 'recommended' (with `mandatoryBasis` text)
- `gracePeriod`: array of { value, unit: 'days'|'hours'|'cycles', source: text }. At most one entry per unit (no duplicate unit). Empty array = no grace. (See §6.2 for the multi-grace shape.)
- `gracePeriodDays`/`gracePeriodBasis` retained as legacy (calendar days); readers prefer `gracePeriod`.
- `applicabilityDetails`: text
- `effectivityReference`: text
- `terminatingAction`: text
- `relationshipType`: 'revises' | 'supersedes' | 'cancels' | 'none'
- `revisesId`: string
- `revisionDate`: ISO date
- `revisionImpact`: text (Phase 2)
- `applicabilityScope`: 'aircraft' | 'engine' | 'component' | 'all' (default 'aircraft')
- `dueEvaluationMethod`: 'any' | 'all' | 'calendar_only' | 'counter_only' (default 'any')
- `dueEvaluationMethodSource`: text
- `dueEvaluationMethodReviewedBy`: userId
- `dueEvaluationMethodReviewedAt`: ISO date
- `dueEvaluationMethodConfirmed`: boolean (default false)
- `applicableComponentTypes`: string[]
- `applicablePartNumbers`: string[]
- `applicableSerialNumbers`: string[]

**ad_compliance `data` additions (Phase 1):**
- `complianceMethodUsed`, `workOrderReference`, `crsReference`, `verifiedBy`
- Stage timestamps (stored in `data` because `extension_items` has no `*At` columns). The **canonical shape** is a dedicated `workflowStageTimestamps` object inside `data` (see §7.2): `{ submittedAt, reviewedAt, approvedAt, appliedAt, modifiedAt, rejectedAt }`, plus `rejectedBy` and `rejectedReason` as sibling keys in `data`. `approvedBy`/`approvedAt` are retained as backward-compat mirrors of the same values.
- `accomplishedParts`: string[] (Phase 2)
- `evidenceVersionIds`: string[] (Phase 2). Keep `evidenceVersionId` for backward compat.

**component_compliance `data` additions (Phase 1, workflow):** same `workflowStageTimestamps` object as above (see §7.2), plus `rejectedBy`/`rejectedReason` and `submittedBy`/`reviewedBy` (actors already tracked via columns, but mirrored in `data` for snapshot safety).

**component `data` additions (Phase 2):**
- `countersLastSyncedAt`, `counterSyncStatus`, `counterSyncError`
- opening counters (see §2.2)

### 2.4 DB-level enforcement (given JSON storage)

Most fields live inside `records.data` / `extension_items.data` (JSON). D1 (SQLite) cannot put a UNIQUE constraint directly on a JSON path. Enforcement is done with **SQLite triggers** (schema objects, not table alterations) plus optional expression indexes:

- **Component identity uniqueness:** a `BEFORE INSERT/UPDATE` trigger on `records` (when `kind='component'`) raises `ABORT` if `manufacturer` or `partNumber` is null/empty after normalization (mandatory fields; see §2.2), raises `ABORT` if a non-serialized component has neither `lotOrBatchId` nor `unitIndex` (unless `identityStatus='provisional'` for legacy), and raises `ABORT` if another non-provisional row has the same `(owner/workspace, manufacturer_norm, partNumber_norm, serialKey)` (see §2.2). Provisional records (`identityStatus='provisional'`) are excluded from the uniqueness check but flagged for review.
  - **Normalization boundary (Revision 7/8):** the application layer normalizes identity fields (trim leading/trailing whitespace, collapse runs of internal whitespace (space, tab, newline) to a single space, uppercase; null/empty -> null) **before** writing, and stores the normalized values. The trigger re-computes the same normalization internally for comparison only and does **not** rewrite the stored JSON; it compares normalized values. The trigger never mutates `NEW.data`.
    - **SQL algorithm (Revision 8):** `norm(v) = NULLIF(UPPER(TRIM(REPLACE(REPLACE(REPLACE(v, char(9), ' '), char(10), ' '), char(13), ' '))), '')` followed by collapsing consecutive spaces. Because SQLite has no regex, collapsing is done by repeated `REPLACE(norm, '  ', ' ')` until no double space remains (a small fixed number of passes is sufficient for realistic input). The application uses the equivalent JavaScript normalization (`value.trim().replace(/[ \t\n\r]+/g, ' ').toUpperCase() || null`). Both layers handle the same whitespace subset (space, tab, LF, CR); other Unicode whitespace is not collapsed by either layer. Both layers use the same definition; tests cover multiple spaces, tabs, and newlines.
- **One active installation per component:** a `BEFORE INSERT/UPDATE` trigger on `extension_items` (when `kind='component_installation'`) raises `ABORT` if another row for the same `componentId` has `installationStatus='active'`.
- **No overlapping installation periods:** on INSERT and UPDATE of a `component_installation` row, the trigger raises `ABORT` if the new interval `[installedAt, removedAtOrInfinity]` overlaps any existing interval for the same `componentId` (excluding the row being updated). Overlap test: `new.installedAt < existing.removedAtOrInfinity AND new.removedAtOrInfinity > existing.installedAt`, where a null `removedAt` is treated as `+infinity` (active/unbounded). This covers historical and retroactive inserts. The one-active-install rule is a special case of this check.
  - **Boundary precision (Revision 8):** `installedAt` and `removedAt` are calendar dates (ISO `YYYY-MM-DD`), not timestamps. Intervals are inclusive of both endpoints. For the same component, a new install must start strictly after the prior removal (`new.installedAt > prior.removedAt`); equality is an overlap and is rejected. Same-day remove-and-reinstall of the same component is therefore not permitted via two separate events; it must be recorded as a single transfer event with the old `removedAt` and new `installedAt` set to the same date (the transfer path is exempt from the strict-after rule because it is one atomic operation). Different components are unaffected.
- **Valid dates/counters:** trigger raises `ABORT` if `installedAt > removedAt`, or `hoursAtInstall > hoursAtRemoval`, or `cyclesAtInstall > cyclesAtRemoval`. Install/removal counters are NOT compared against aircraft totals (see above).
- **Immutable history:** `BEFORE UPDATE/DELETE` triggers on `extension_items` raise `ABORT` when `kind='component_compliance_history'`.
- **Applicability/compliance invariants (Revision 7 - verification only):** a `BEFORE INSERT/UPDATE` trigger on `extension_items` (when `kind='component_compliance'` or `kind='ad_compliance'`) parses `applicability` and `status` from `data` and raises `ABORT` on the forbidden combinations listed in §4.0.1 (applicable+not_applicable; not_applicable+non-not_applicable status; pending+non-pending status). **The trigger does NOT auto-correct status.** Correction happens in the application service layer before the write: the service function `applyApplicabilityChange(record, newApplicability)` sets the compliance status per the §4.0.1 mapping and writes the corrected value; the trigger then verifies the result and rejects any forbidden combination that remains. This avoids the SQLite limitation on mutating `NEW` in a `BEFORE` trigger and removes the conflict between rejection and auto-correction. If the application sends a stale status, the service layer overwrites it; if a forbidden combination still reaches the DB, the trigger aborts the write.
- **Append-only protection (Revision 7):** `BEFORE UPDATE/DELETE` triggers on `approval_bindings` and on `audit` raise `ABORT` unconditionally (append-only). See §7.2 and §7.3.
- **Workspace match (Revision 7):** triggers and/or application validation enforce that every foreign reference resolves to a record in the same workspace (see §2.6). Where a trigger can parse the reference from JSON, it raises `ABORT` on mismatch; otherwise the application route is the authority and the rule is covered by tests.
- **Evidence single source:** trigger/seed logic migrates legacy `evidenceVersionId`/`evidenceVersionIds` into `compliance_evidence` rows before cutover (see §3).

Application validation remains as a convenience and for user-facing errors, but the triggers are the authority. Expression indexes on JSON paths may be added later if scan cost becomes an issue (out of scope for v0.73.0).

### 2.5 Relationship semantics

- **AD_DIRECTIVE self-relation is split into two distinct relations:**
  - `supersedesId` - a new directive that **replaces** a prior directive. Prior becomes `superseded`.
  - `revisesId` - a **new revision** of the same directive. Prior revision kept in history.
  - Both may coexist in a chain. Never treat them as the same relation.
  - Each revision stores: `revision` number, `issueDate`, `effectiveDate`, `revisionImpact` text, and a link to the prior revision. Compliance records of the prior revision are **not** auto-carried; a review step (`revisionImpact`) is required.
- **Component compliance vs installation context:** a compliance record may optionally reference the `installationContextId` in which it was assessed. Re-evaluation on transfer creates new history rows; the current state row is updated, not duplicated.
- **Approval binding target validation:** `APPROVAL_BINDING.entity` + `targetId` must point to an existing record in the same workspace. The route validates existence and workspace match before accepting a transition. Stage history stored in `approval_bindings.data` and `audit`: `submittedBy/At`, `reviewedBy/At`, `approvedBy/At`, `appliedBy/At`, `rejectedBy/At`. No self-approval (submitter != approver, reviewer != submitter). No apply before approval complete.

### 2.6 Referential integrity and workspace match (mandatory, Revision 7)

The ERD shows relations, but relations stored inside JSON are not enforced by the database engine. The following rules are mandatory and are enforced by a combination of application validation, routes, and (where the reference is a column or parseable from JSON) DB triggers. Every rule includes a workspace-match check.

- `componentId` in `component_installation`, `component_compliance`, `component_compliance_history` must reference an existing `records` row with `kind='component'` in the **same workspace** (records.owner == extension_items.workspaceId).
- `aircraftId` in `component_installation` and `component_compliance_history.aircraftIdAtTime` must reference an existing `records` row with `kind='aircraft'` in the same workspace.
- `directiveId` in `component_compliance` and `component_compliance_history` must reference an existing `extension_items` row with `kind='ad_directive'` in the same workspace.
- `installationContextId` in `component_compliance` and `component_compliance_history` must reference an existing `component_installation` row for the **same component** (componentId match) in the same workspace.
- `complianceId` in `compliance_evidence` must reference an existing compliance record (aircraft or component) in the same workspace.
- `documentVersionId` in `compliance_evidence` must reference an existing `document_versions` row in the same workspace.
- `targetId` in `approval_bindings` must reference an existing record in the same workspace, with `entity` naming the kind.
- `approvalAttemptId` in `component_compliance_history` (when non-null) must reference an existing `approval_bindings` row for the same compliance record and the same workspace (Revision 8).
- `complianceKind` in `compliance_evidence` must match the actual kind of the compliance record referenced by `complianceId` (`'aircraft'` for `ad_compliance`, `'component'` for `component_compliance`); a mismatch is rejected (Revision 8).
- Cross-workspace references are rejected by the route and, where parseable, by trigger; they are never silently accepted. Tests cover each rule (§8).

---

## 3. Migration strategy

Principles: additive only, backward-compatible, canonical-match preserved, no data loss.

1. **No table alterations.** New kinds live in existing tables. Old code ignores unknown kinds.
2. **New fields are optional.** `normalizeDirective`/`normalizeCompliance` write a new key only when input provides it (same pattern as 0.18.0/0.56.0/0.70.0). Records saved before v0.73.0 remain canonical-match.
3. **Existing AD records unchanged.** `applicabilityScope` defaults to 'aircraft' implicitly (absence = aircraft-only). No migration script needed for directives.
3a. **Legacy compliance state migration (required before cutover, idempotent):** for every pre-existing `ad_compliance` record, classify and set `extension_items.state` using the record's **actual data**, not evidence presence alone:
   - **Class A — accomplished:** non-null compliance date AND a complete compliance status (`compliant` or `partially_complied`) AND no conflicting data (e.g., status `overdue` with a future compliance date). -> `state='applied'` (grandfathered). Evidence alone without a completion date does NOT qualify.
   - **Class B — in progress:** status `in_progress` with a planned date but no completion date. -> `state='draft'` (not yet applied; remains excluded from aggregation).
   - **Class C — pending/not applicable:** status `pending` or `not_applicable`. -> `state='draft'`.
       - **Class D — conflicting/incomplete:** any record that does not fit A/B/C cleanly (e.g., has evidence but no completion date; has a completion date but status `pending`; missing required fields). -> `state='draft'` AND added to the **migration review list** stored as a migration-report row in `extension_items` (kind `ad_migration_report`, append-only, data JSON listing the Class D record ids) for manual resolution before cutover. `audit` receives one summary row per migration run; it cannot carry per-record detail because it has no `data` column.
   - Records whose state is already one of {draft, submitted, reviewed, approved, applied} are left untouched (idempotent). **Legacy approved-not-applied handling (Revision 8):** a pre-v0.73.0 record that is already `approved` (but not `applied`) is **not** auto-promoted to `applied` by the migration, even if it qualifies as Class A. It stays `approved` and remains excluded from aggregation until an explicit `apply` step. This preserves the no-auto-apply principle. Operators who want legacy approved records visible may apply them through a documented one-time bulk action (out of scope for v0.73.0, requires audit). Class A grandfathering to `applied` applies only to records whose state is null/legacy/unrecognized, not to records already in a recognized workflow state.
   - The same classification rules are used by the **Compatibility Shim** (§5.1): a record whose `extension_items.state` is null or an unrecognized legacy value is treated as `applied` only if it qualifies as Class A, otherwise `draft`. This guarantees Migration and Shim never disagree.
   - Verification compares before/after aggregation counts per directive/fleet and lists every Class D record.
4. **Evidence migration (required before cutover) — idempotent:**
   - Script `migrateEvidenceToComplianceEvidence()` processes each compliance record (aircraft or component) that carries `evidenceVersionId` or `evidenceVersionIds`.
   - For each (complianceId, versionId) pair: insert a `compliance_evidence` row with code `{complianceId}:{versionId}` **only if** no row with that code already exists (idempotent upsert by code; re-runs never create duplicates).
   - Duplicate version ids within one record's list are de-duplicated before insert.
   - If a referenced `documentVersionId` is not found in `document_versions`: log the pair to the audit/migration-error log, skip that pair, and continue; the migration does not abort. Such records are reported in the verification step.
   - **Exception log (permanent, storage location - Revision 8):** the `audit` table has only `(id, owner, action, created)` and no `data` column, and no table may be altered. Therefore the per-pair detail cannot live in `audit`. Instead:
     - Each skipped (complianceId, versionId) pair is stored as a row in `extension_items` with kind `ad_evidence_migration_exception`, code `{complianceId}:{documentVersionId}`, state='recorded', and a structured `data` JSON payload containing: complianceId, missing documentVersionId, legacyField (`evidenceVersionId` or `evidenceVersionIds`), reason (`document_version_not_found`), compliance record's prior state, acceptedBy (userId), acceptedAt (ISO timestamp), and workspaceId. This kind is append-only (trigger-protected UPDATE/DELETE) and is never deleted after `evidence_migration_completed_at` is set.
     - `audit` receives one summary row per migration run with action `ad.evidence.migration.skipped` (id, owner, action, created) recording the run and the count of skipped pairs; it does not carry per-pair detail.
     - A migration-report row summarizes counts. The per-pair detail lives in the `ad_evidence_migration_exception` rows, which survive cutover and re-runs. Tests verify survival.
   - Processing is transactional per compliance record (or per batch); a partial failure can be retried safely because of the code-based upsert.
   - **Verification before cutover:** compare the count of distinct legacy (complianceId, versionId) pairs against `compliance_evidence` rows; report any pairs skipped due to missing document versions. Cutover proceeds only when the verification passes (or the operator explicitly accepts the reported gaps, in which case the exception log is written first).
       - **Cutover flag:** set `evidence_migration_completed_at` in a settings row (not in `audit`, which has no `data` column) once verification passes. After cutover, readers prefer `compliance_evidence` and legacy fields become read-only; no parallel source remains. The exception log remains readable after cutover.
   - Re-running the migration after cutover is a no-op (all codes already exist).
5. **Installation history is created lazily.** Components registered after v0.73.0 start with no installation records. Their counters are 0 only when an explicit zero opening baseline is approved (§6.4 state 1 with zero values); otherwise the component is state 3 (unknown baseline, incomplete) until a baseline is entered and approved. No backfill of historical installs is attempted.
6. **Components start empty.** Fleet continues per-tail. No component records exist initially; component compliance is created lazily when components are registered and a directive applies.
7. **No compliance auto-carry across revisions.** A new revision does not inherit compliance from the prior revision (already the case; reinforced by `revisionImpact` review step).
8. **Rollback:** remove new code; old records still valid because new keys are optional and ignored by old validators. New kinds (component, component_installation, component_compliance) simply become orphaned rows if rolled back - acceptable, no data corruption.
9. **Backup/restore:** new kinds flow through existing backup/restore (they are rows in records/extension_items/document_versions). Triggers are schema objects and must be re-applied by the migration runner after a restore; see §10.
10. **Triggers deployment:** a migration file (e.g., `db/migrations/0.73.0_triggers.sql`) creates all triggers. The migration runner applies it to new and existing databases. Tests verify trigger presence and behavior in dev/prod-like environments.

Migration script needed: **yes, for evidence** (Phase 5). No script needed for directives/compliance other than evidence. (Data migration from legacy CSV/Excel into component registry is a separate, user-driven import - out of scope.)

---

## 4. Applicability rules

### 4.0 Status separation (mandatory distinction)

Three independent concepts, never conflated:
- **Applicability** (does the directive apply?): `applicable` | `not_applicable` | `pending`.
  - `pending` = applicability assessment not yet performed; distinct from `not_applicable`.
- **Compliance status** (has it been done?): `compliant` | `partially_complied` | `in_progress` | `overdue` | `not_applicable` | `pending` (applicable but compliance action not yet started). `pending` here is a compliance status, distinct from applicability `pending`.
- **Workflow state** (approval lifecycle): `draft` | `submitted` | `reviewed` | `approved` | `applied` (stored in `extension_items.state`, not in JSON).

A record may be `applicability=applicable`, `compliance status=pending`, `workflow state=draft` simultaneously.

### 4.0.1 Applicability / Compliance invariants (mandatory)

The following combinations are **forbidden** and are rejected by both application validation and the DB trigger:
- `applicability='applicable'` with `compliance status='not_applicable'` (contradiction).
- `applicability='not_applicable'` with any compliance status other than `'not_applicable'`.
- `applicability='pending'` with any compliance status other than `'pending'`.

Allowed mappings (auto-applied on any applicability change):
- `applicable` -> compliance status in {compliant, partially_complied, in_progress, overdue, pending}; default `pending` when newly applicable with no prior compliance.
- `not_applicable` -> compliance status forced to `not_applicable`.
- `pending` (not assessed) -> compliance status forced to `pending`.

On transition: applicable->not_applicable sets status='not_applicable'; not_applicable->applicable sets status='pending' (or restores the last compliant status if recorded in history; a restored compliant/partially_complied status is still subject to the Apply Gate, so a restored row whose workflow state is not 'applied' is treated as 'in_progress' for roll-up and counters per §5.1); pending applicability sets status='pending'. Workflow state is independent of these and is governed by the Apply Gate (§7.4).

### 4.1 Aircraft-level (existing, unchanged)

`adEffectivity(directive, aircraft)`:
- Model scope: empty list = whole fleet. Variant reference decides after rename; family field is a claim.
- MSN range narrows within model. Missing MSN -> unverified (not dropped).

### 4.2 Component-level (new)

A directive applies to a component via **two paths**:
- **Direct component path** (below): `applicabilityScope` includes 'component'/'all'/'engine'.
- **Aircraft-scope with component requirements** (see note after the list): `applicabilityScope='aircraft'` with non-empty component filters.

Direct path — a directive applies to a component iff:
1. `directive.applicabilityScope` includes 'component' (or 'all') - or 'engine' when the component is an engine (see below).
2. Component type in `directive.applicableComponentTypes` (empty list = all types).
3. If `applicablePartNumbers` non-empty: component.partNumber in list.
4. If `applicableSerialNumbers` non-empty: component.serialNumber in list.
5. Component is currently installed on an aircraft that is in the directive's aircraft scope (model + MSN), OR the directive's scope is 'component'-only (applies regardless of installed aircraft).

**Aircraft scope with component requirements:** `applicabilityScope='aircraft'` describes the *primary* scope, but it does **not** by itself prevent component-level compliance. A directive whose `applicabilityScope='aircraft'` AND whose `applicableComponentTypes`, `applicablePartNumbers`, or `applicableSerialNumbers` is non-empty is treated as *aircraft-scoped with component requirements*: the system creates **both** an aircraft-level compliance record (for the airframe action) **and** component-level compliance records for every matching component currently installed on an in-scope aircraft. If none of those filters is set, only the aircraft-level record is created (no component requirement, hence no loss). This keeps component compliance from being silently dropped when an AD is filed under aircraft scope but targets a specific part. Aggregation (§5.1) already combines aircraft + installed component statuses, so both contribute to the aircraft directive status.

If a directive applies to a component, create a `component_compliance` record with `applicability='applicable'`, `status='pending'`. If not applicable, create with `applicability='not_applicable'` + reason.

**Engine scope (`applicabilityScope='engine'`):** treated as component scope restricted to `componentType='engine'`. An engine tracked in the component registry is evaluated like any other component. An engine **not** registered as a component is not tracked as a component record, and a standalone engine-scope directive does not create an aircraft-level compliance record; such a directive applies only to registered engine components, so operators must register engines to track engine ADs. Where an aircraft-level compliance record is also required, file the directive under `applicabilityScope='aircraft'` (with or without component filters), which creates aircraft-level compliance (and component-level records for matching registered engines). This avoids double-counting and keeps the component registry optional for engines while preventing an engine AD from being silently missed.

### 4.3 Not-applicable reason (component)

Reuse `AD_REASON_FALLBACK` keys plus new:
- `ad.reason.componentTypeMismatch`
- `ad.reason.partNumberOutOfRange`
- `ad.reason.serialOutOfRange`
- `ad.reason.notInstalled` (component in storage and directive requires installed aircraft)

### 4.4 Re-evaluation on component transfer

Three distinct layers, never conflated:
- **Current compliance state** (`component_compliance`, code `{directiveId}|{componentId}`): one row per directive x component. Holds the applicability and compliance status for the **current installation context**.
- **Installation-specific applicability evaluation** (`component_compliance_history`, code `{directiveId}|{componentId}:{seq}`): one row per assessment/transfer/review, tied to an `installationContextId`. Preserves what was assessed, on which aircraft, and with which counters.
- **Immutable history**: history rows are append-only; never updated or deleted.

On transfer (Revision 8 - single history row):
1. Compute the post-transfer applicability and status (re-evaluate against the new aircraft/install context per §4.2) BEFORE writing.
2. Update the current `component_compliance` row's `installationContextId` to the new installation and `complianceBeforeTransfer` to the prior status snapshot.
3. Re-evaluate applicability for the new aircraft/install context:
   - If applicability changes (e.g., applicable -> not_applicable, or vice versa), update the current row's `applicability`, `applicabilityReason`, `assessedBy/At`. If newly applicable and no compliance yet, set `status='pending'`.
   - If applicability stays `applicable`, keep the existing compliance status (due limits are component-based and independent of the host aircraft).
4. Append **exactly one** `component_compliance_history` row for the transfer, capturing both contexts:
   - `previousInstallationContextId` / `previousAircraftIdAtTime` = the install context and aircraft before the transfer.
   - `installationContextId` / `aircraftIdAtTime` = the new install context and aircraft after the transfer.
   - `previousStatus` = compliance status before the transfer; `statusSnapshot` = compliance status after the transfer.
   - `changeReason` = `transfer:{fromAircraftId}->{toAircraftId}`.
   - `idempotencyKey` = `transfer:{componentId}:{fromAircraftId}:{toAircraftId}:{installationId}`.
   The row is inserted once; re-running the transfer with the same key is a no-op (§2.2).
5. If a `component_compliance` row already exists, **do not create a duplicate**; update the current row (steps 2-3) and append the single history row (step 4).
6. Aircraft-level compliance aggregation is recomputed (§5).

A transfer never produces two history rows. The previous-context capture and the new-context re-evaluation are recorded in the same row via the previous*/new fields defined in §2.2.

Result: the current state always reflects the current installation's applicability/compliance; history preserves every prior context; no duplicate compliance records; no loss of history.

### 4.5 Re-evaluation triggers and default workflow state (mandatory, Revision 7)

The rules in §4.2/§4.4 cover directives evaluated against components **currently installed**. A directive can be registered before a component is installed, or a component can be installed after a directive exists. To prevent a mandatory directive from being missed for a component that enters the fleet later, re-evaluation must fire on **every** event that can change applicability. The complete list (no event may be omitted):

1. **Component created** (a new component record is registered, including one created in storage with no installation yet).
2. **Component identity changed** (manufacturer, partNumber, serialNumber, lotOrBatchId, or unitIndex).
3. **Directive created or activated** (a new AD/SB becomes active).
4. **Directive scope changed** (applicabilityScope, applicableComponentTypes, applicablePartNumbers, applicableSerialNumbers, or aircraft scope filters).
5. **Component installed on an aircraft** (new component_installation row).
6. **Component removed from an aircraft / moved to storage**.
7. **Component transferred between aircraft**.
8. **Aircraft model or MSN changed** in a way that affects a directive's aircraft scope (triggers re-evaluation of all directives against components installed on that aircraft).
9. **Directive cancelled, deactivated, or reactivated** (triggers re-evaluation of all components against that directive; a deactivated directive no longer creates obligations; reactivation re-creates them).
10. **Component identityStatus changed from provisional to confirmed** (triggers re-evaluation of all active directives against that component).

Events 8-10 are part of the same mechanism as events 1-7; each produces exactly one compliance row + one history row per affected (directive, component) and follows the idempotency rule.

**Directive limit/period/grace changes (Revision 8):** editing a directive's initial/recurring limits, grace period, or dueEvaluationMethod does **not** change applicability and does not trigger applicability re-evaluation. It triggers a **due recompute** for all affected compliance records (aircraft and component), updating their computed due fields and creating a due-change history row (§4.6) with `changeReason='directive_change:...'`. Idempotency key = `due:{complianceId}:{directiveVersion}`.

For each event, the system re-evaluates **only the directives and components affected by that event** (not the whole fleet), as follows:
- Event 1/2/10: all active directives against the changed component.
- Event 3/4/9: all components (installed or in storage) against the changed directive.
- Event 5/6/7: all active directives with component/engine/all scope against the affected component.
- Event 8: all directives (active or cancelled/reactivated as applicable) against components installed on the changed aircraft.

**Evaluation per (directive, component):** apply §4.2 rules using the current context (component type, P/N, S/N, installed aircraft model/MSN, or storage). Create or update exactly one `component_compliance` row (code `{directiveId}|{componentId}`) — never a duplicate. If the component becomes in-scope and no row exists, create with `applicability='applicable'` and the default workflow state below. If it becomes out-of-scope, set `applicability='not_applicable'` with reason.

**History:** append one `component_compliance_history` row recording the re-evaluation (`evaluatedAt`, `evaluatedBy`, `applicability`, `applicabilityReason`, `statusSnapshot`, `previousStatus`, `changeReason`, `countersSnapshot`, `aircraftIdAtTime`, `installationContextId`, `idempotencyKey`).

**Idempotency (mandatory):** each event carries a stable `idempotencyKey` (see §2.2). Re-running the same event with the same key does not insert a duplicate compliance or history row. The code-based upsert handles the compliance row; the idempotency key handles the history row.

Suggested key formats (stable, replayable):
- Component created: `component:{componentId}:created`
- Component identity changed: `identity:{componentId}:{operationId}` (operation id; the earlier `identity:{componentId}:{fieldHash}` form is withdrawn because a hash of values can collide when identity returns to a previous value)
- Directive created/activated: `directive:{directiveId}:activated`
- Directive scope changed: `directive:{directiveId}:scope:{revisionOrVersion}`
- Component installed: `install:{componentId}:{installationId}`
- Component removed to storage: `remove:{componentId}:{installationId}`
- Component transferred: `transfer:{componentId}:{fromAircraftId}:{toAircraftId}:{installationId}`
- Flight correction: `flight:{flightId}:{action}`
- Approval transition: `approval:{complianceId}:{stage}:{attemptId}`
- Opening counter correction: `opening:{componentId}:{correctionId}`
- Re-evaluation (generic): `reeval:{trigger}:{id}`

**Default workflow state for auto-created compliance obligations (Revision 7):** creating a compliance obligation is distinct from approving an accomplished compliance action. When a directive becomes applicable to a component, the system creates a `component_compliance` row with:
- `applicability='applicable'`, `status='pending'` (compliance not yet started),
- `extension_items.state='draft'` (obligation open, not accomplished, not applied).

This row is an **open obligation**, not an accomplished compliance. It is visible in the matrix and counts in per-status counters (as `pending`), but it is not considered accomplished. Aggregation roll-up (§5.1) uses the compliance status for all applicable rows; however, `compliant`/`partially_complied` is honored only when `state='applied'`. A non-applied row whose status was recorded as compliant is treated as `in_progress` for roll-up and counter purposes. This keeps new obligations visible (no missed AD) without bypassing the approval cycle (no auto-apply). See §5.1 and §7.4.

Without this rule, a directive registered before a component is installed would never reach that component, which is a safety gap.

### 4.6 Compliance history event coverage (mandatory)

`component_compliance_history` is append-only and must receive a new row on **every** change that affects applicability or compliance, not only on transfer. The following events each create a history row (with old/new status, actor, date, reason, install context, counters snapshot):
- Applicability assessment performed (initial or re-assessment).
- Applicability change: applicable <-> not_applicable <-> pending.
- Compliance status change: pending -> in_progress; in_progress -> compliant; in_progress -> partially_complied; any -> overdue (counter-driven); any -> not_applicable.
- Compliance date, hours, or cycles changed (manual correction or new compliance record).
- Evaluation result changed after a flight correction (retroactive recompute).
- Component transfer (§4.4).
- Component installed in the future triggering re-evaluation (§4.5).
- Approval workflow transition that changes the applied state (submit/review/approve/apply/reject).
- Opening counters corrected (§6.6).
- **Due-date / limit changes (Revision 7):** when a directive is edited (initial/recurring limits, grace period, dueEvaluationMethod) or when forecast recomputation changes the computed due date/FH/FC for a compliance record, a new history row is created with `changeReason` prefixed to identify the cause: `directive_change:` (directive edited), `counter_update:` (component/aircraft counters moved the due point), or `flight_correction:` (a flight create/update/delete changed verified usage). A pure counter-driven move of the due point (no directive edit) creates a history row only when it crosses the due threshold or changes the recorded `dueDate`/`dueFH`/`dueFC`; routine counter increments that do not change the due point do not create a history row. Each such row stores `previousStatus`, `statusSnapshot`, the new due values in `countersSnapshot`-adjacent fields (dueDate/dueFH/dueFC), and `changeReason`.
- **Workflow fields (Revision 7):** every history row created by an approval transition stores `previousWorkflowState`, `workflowStateSnapshot`, `workflowStage`, and `approvalAttemptId` (link to the `approval_bindings` row). Rows created by non-approval events set `workflowStage='none'` and leave `previousWorkflowState`/`workflowStateSnapshot` equal to the current workflow state (unchanged) and `approvalAttemptId=null`.

Each history row stores: `evaluatedAt`, `evaluatedBy`, `applicability`, `applicabilityReason`, `statusSnapshot` (new status), `previousStatus` (old status), `changeReason` (text), `countersSnapshot`, `aircraftIdAtTime`, `installationContextId`. `audit` alone is not sufficient; the history row is the compliance-specific record.

---

## 5. Aggregation rules (aircraft + fleet status)

### 5.1 Per-directive, per-aircraft status

```
aircraftDirectiveStatus = worst of:
  - aircraft's own ad_compliance status (only if workflow state = 'applied' and applicable)
  - status of every component_compliance for that directive on components currently installed on that aircraft,
    where the record's workflow state = 'applied' and applicability = 'applicable'
```

Visibility, status, and accomplishment (Revision 8 — single rule, applied in §5.1, §5.2, §7.4):
- **Visibility:** every applicable obligation appears in the matrix and in counters, regardless of workflow state (draft, submitted, reviewed, approved, or applied). A draft/pending row is an open obligation and is never hidden.
- **Status:** the row's compliance status (pending/in_progress/overdue/compliant/partially_complied) is shown as-is for every applicable row.
- **Accomplishment:** `compliant`/`partially_complied` is honored in worst-status roll-up and in accomplishment counters **only** when `extension_items.state='applied'`. A non-applied row with such a status is treated as `in_progress` for roll-up and counters (accomplished but not yet approved).

Exclusions (must be stated here to match §7.4 Apply Gate):
- Records with `applicability='not_applicable'` or `applicability='pending'`.
- Historical install-context evaluations (`component_compliance_history`) - only current `component_compliance` rows for components currently installed on that aircraft count.
- Components no longer installed on the aircraft. Records that are `draft/submitted/reviewed/approved` with status `compliant` therefore never make an aircraft look compliant until applied.

**Legacy compliance compatibility (Apply Gate):** pre-v0.73.0 accomplished compliance records are grandfathered to `state='applied'` by the idempotent legacy state migration (§3, item 3a), so they remain visible in the matrix and do not change results because of the new Apply Gate. Records without an accomplished compliance date remain `draft` and stay excluded. Aggregation readers also include a compatibility shim: a record whose `extension_items.state` is null or an unrecognized legacy value is treated as `applied` **only if** it qualifies as Class A under the §3 item 3a classification (non-null compliance date AND complete status AND no conflicting data), otherwise `draft`. The shim uses the exact same rules as the migration, so Migration and Shim never disagree. This guarantees no existing aircraft compliance disappears after the upgrade. Verification compares before/after aggregation counts per directive/fleet.

Worst ordering: `overdue > in_progress > pending > partially_complied > compliant > not_applicable`.
Note: this is the **worst-status aggregation order** used to roll up aircraft/fleet status; the position of `pending` between `in_progress` and `partially_complied` is deliberate for display/grouping and is not a regulatory priority claim. It does not imply that `pending` is more urgent than `partially_complied` in all contexts; it only determines which status wins when multiple apply.
If any installed component is overdue -> aircraft is overdue for that directive.
The system must expose **which component caused the non-compliant state**, with: directive number, component identity (P/N + S/N), reason for delay, and the due date. This is required for audit and for the matrix/CSV output.

### 5.2 Fleet summary (adMatrixSummary, extended)

Add component counters. Counting basis (Revision 8 — must be stated to avoid misleading numbers):
- `componentTotal` counts **all applicable obligations** (`component_compliance` rows with `applicability='applicable'`), regardless of workflow state (draft/submitted/reviewed/approved/applied). A new auto-created obligation is included from the moment it is created; it never disappears from the total because it is not yet applied. A single physical component installed on an aircraft contributes one row per applicable directive.
- `componentOpen` counts applicable obligations whose workflow state is not `applied` (draft/submitted/reviewed/approved). These are open obligations awaiting completion/approval.
- `componentAccomplished` counts applicable obligations with state='applied' and status in {compliant, partially_complied}.
- `componentCompliant` counts applicable obligations with status='compliant' AND state='applied' (accomplished only).
- `componentPartiallyComplied` counts applicable obligations with status='partially_complied' AND state='applied'.
- `componentInProgress` counts applicable obligations with status='in_progress', OR with status in {compliant, partially_complied} but state != 'applied' (accomplished but not yet approved).
- `componentOverdue` counts applicable obligations with status='overdue' (regardless of workflow state).
- `componentPending` counts applicable obligations with status='pending' (regardless of workflow state).
- `componentNotApplicable` counts rows with `applicability='not_applicable'`.
- `componentPendingApplicability` counts rows with `applicability='pending'` (not yet assessed).
- A component that is not installed on any in-scope aircraft contributes zero rows (it is not counted in fleet summary).
- A component with `applicability='not_applicable'` or `pending` is counted only in `componentNotApplicable`/`componentPendingApplicability`, not in `componentTotal`.
- Counters are recomputed on every aggregation pass (not cached) to avoid drift after installs/transfers.
- Full counter set: `componentTotal`, `componentOpen`, `componentAccomplished`, `componentCompliant`, `componentInProgress`, `componentOverdue`, `componentNotApplicable`, `componentPending`, `componentPendingApplicability`, `componentPartiallyComplied`.

### 5.3 Dashboard "due soon" horizon

`adDueHorizon` extended to include component compliance forecast (same 30/60/90 windows).

### 5.4 Status values (extended)

`adComplianceStates` adds: `partially_complied` and `pending`.

---

## 6. Due / counter calculation

### 6.1 Semantics (OR by default, directive-governed)

A directive is due when **any** of its active limits is reached, **unless** the directive text specifies a different combination (e.g., AND of dimensions, or a single dimension). The evaluation method is stored per directive (`dueEvaluationMethod`: 'any' (default/OR) | 'all' (AND) | 'calendar_only' | 'counter_only'). It is set and confirmed by a human reviewer; it is **never** inferred automatically from free text. `dueEvaluationMethodSource`, `dueEvaluationMethodReviewedBy/At`, and `dueEvaluationMethodConfirmed` record the decision. If unconfirmed, the method is treated as 'any' with a warning and the directive cannot be applied.
- `counter_only` with both FH and FC present: due when **either** counter reaches its limit (OR across counters). To require both counters, use `dueEvaluationMethod='all'`.

**Validation of due limits by method (Revision 7):**
- `calendar_only` requires a non-null calendar due limit (`initialComplianceDays` or `initialComplianceDate` or a recurring calendar interval). If none is present, the directive is rejected at save/apply with a validation error ("calendar limit required for calendar_only"); no result is computed from an undefined limit.
- `counter_only` requires at least one counter limit (`initialComplianceHours` or `initialComplianceCycles`, or a recurring counter interval). If neither FH nor FC is present, the directive is rejected at save/apply with a validation error ("counter limit required for counter_only").
- `any`/`all` require at least one active dimension (calendar or counter); a directive with no limits at all is rejected.
- These checks run in the application service and are re-checked by the Apply Gate (§7.4).
- **Degenerate case (Revision 8):** if only one dimension is active, `dueEvaluationMethod='all'` behaves identically to `'any'`. This is allowed without a warning; the equivalence is documented. If no dimension is active, the directive is rejected (see validation above).

- Calendar: `today >= dueDate` (or initial due date)
- Hours: `aircraftOrComponent.hours >= targetHours`
- Cycles: `aircraftOrComponent.cycles >= targetCycles`

`worst()` across dimensions when method='any'. When method='all', due only when every active dimension is reached. This matches `lib/due.ts` only when method='any'.

### 6.2 Initial compliance

`initialComplianceDays/Hours/Cycles/Date/Basis` already define the first due. Grace period adds a buffer **only to the dimension it targets** and only when the directive or an approved reference explicitly permits it. Each entry in the `gracePeriod` array targets one dimension independently:
- an entry with `unit='days'` -> added to the calendar due date.
- an entry with `unit='hours'` -> added to the FH due limit.
- an entry with `unit='cycles'` -> added to the FC due limit.
A directive may carry up to three entries (one per dimension) when it defines grace for multiple dimensions.
The directive stores grace as an **array** `gracePeriod: [{value, unit, source}, ...]` with at most one entry per `unit` (days/hours/cycles); duplicate units are rejected. Legacy `gracePeriodDays`/`gracePeriodBasis` are treated as a single calendar-days entry for backward compat. Readers prefer the `gracePeriod` array when present and non-empty. Validation: `value >= 0`, `unit` in {days,hours,cycles}, `source` required text.

### 6.3 Recurring compliance

`complianceForecast` already computes next due from last compliance reading + interval, for calendar/hours/cycles. Extended to component counters when the directive applies to a component.

### 6.4 Component counters (hybrid model)

- **Source of truth:** flight records + installation/removal events. Stored `hours`/`cycles` on the component are a **projection**, not the authority.
- **Projection update:** the stored counters are updated reliably when relevant usage events occur (flight create/update/delete, install/remove/transfer). Updates are transactional with the triggering event; a failed update leaves `countersLastSyncedAt` unchanged and records a sync error.
- **Periodic reconciliation:** a scheduled job recomputes each installed component's counters from installation history + flights and compares to the projection; mismatches are logged and surfaced (not silently overwritten) unless reconciliation is explicitly requested.
- **On-demand recompute:** a manual `reconcile` action recomputes from full installation history for audit; result is written as a new projection with an audit entry.
- **Sync status:** component record carries `countersLastSyncedAt` and `counterSyncStatus` ('ok' | 'stale' | 'error' | 'incomplete') plus `counterSyncError` text. The UI shows stale/error/incomplete state.
- Component counters are **independent** of aircraft counters; aircraft counters are never copied automatically unless the directive's counter basis explicitly permits.
- If the component is in storage, counters are frozen (no accumulation).

Role of install/removal counter readings (`hoursAtInstall`, `cyclesAtInstall`, `hoursAtRemoval`, `cyclesAtRemoval`) in reconciliation:
- These readings are **independent checkpoints**, not the source of truth. The source of truth remains flight records + installation intervals (§6.4).
- They are used to **detect gaps and mismatches**: the periodic/manual reconciliation compares the install/removal readings against the sum of flights in that interval. A mismatch raises `counterSyncStatus='incomplete'` (or 'error' if clearly invalid) and is surfaced; it does NOT silently overwrite either value.
- If `hoursAtRemoval` differs from `hoursAtInstall + verified FH during the interval`, the difference is recorded as a gap with the affected flight range; the component's stored projection is NOT auto-corrected from the removal reading. The operator must resolve (reconcile manually or correct flight data).
- A mismatch never blocks flight posting or counter accumulation; it flags the component for review. Only an explicit `reconcile` action (with audit) rewrites the projection.
- **Opening baseline policy (Revision 7 — three states):**
  1. **Documented and approved baseline:** `openingHours`/`openingCycles`/`openingReadingDate`/`openingSource` are present and `openingApprovedBy` is set (independent of `openingEnteredBy`). Counters are authoritative; `counterSyncStatus='ok'` (subject to flight reconciliation). Due evaluation proceeds normally.
  2. **Zero baseline, unapproved:** `openingHours=0`, `openingCycles=0`, `openingReadingDate` = first install/registration date, `openingSource='default_zero_baseline'`, but `openingApprovedBy` is not set. Counters are computed but **not authoritative**; `counterSyncStatus='incomplete'`. Due evaluation is allowed but the result is flagged as provisional (not final) in the UI/export.
  3. **Unknown baseline:** no opening baseline record at all (`openingReadingDate` is null). The system does **not** assume zero. `counterSyncStatus='incomplete'`. Due evaluation is blocked/not final until a baseline is entered and approved; the UI shows "baseline required".
  - A zero baseline is allowed only as an explicit, recorded, approved default (state 1 with zero values). Zero is never assumed silently. The earlier statement "Counters do not assume zero baseline" is retained: assumption is forbidden; explicit recorded zero is permitted.
  - A component with no baseline and no flights has `counterSyncStatus='incomplete'` (state 3), not 'ok', until a baseline is approved. If an explicit zero baseline is approved (state 1), then status 'ok' applies.
  - Due evaluation on a component whose status is 'incomplete' produces a provisional result flagged "not final"; it is never presented as authoritative.

### 6.5 Calculated fields (Phase 2, exposed in matrix + CSV, not stored)

- `initialDueDate`, `initialDueFH`, `initialDueFC`
- `nextDueDate`, `nextDueFH`, `nextDueFC`
- `remainingDays`, `remainingFH`, `remainingFC`

These are derived in the view layer from forecast + counters. Not persisted (avoids drift).

### 6.6 Counter auditability (component)

- A flight contributes to a component's counters only if the component's installation interval covers the flight (installed before flight start and not removed before flight end). Flights that span an install/removal boundary are **flagged** for manual reconciliation rather than silently split or skipped.
- Aircraft counter vs component counter differences are expected and preserved; the component counter is the sum of flights during which that component was installed.
- Flights with missing or insufficient data to prove component usage are **excluded** from the sum and recorded as gaps; the sync status becomes 'incomplete' rather than producing an unverifiable number.
- Retroactive correction of a flight (create/update/delete) triggers recompute of all component counters affected by that flight's date range, with an audit entry per affected component.
- All recompute paths (event-driven, scheduled, manual) produce an audit entry recording inputs, result, and actor.
- Opening counters (for components with prior service before registration) are entered via `openingHours`, `openingCycles`, `openingReadingDate`, `openingSource`, `openingEvidenceRef`, `openingEnteredBy`, `openingApprovedBy` and require independent approval (`openingApprovedBy` != `openingEnteredBy`). Zero is permitted only as an explicit, recorded, approved baseline (see §6.4 three states); it is never assumed silently.
- **Missing baseline with flights (Revision 7):** if `openingReadingDate` is null (state 3, unknown baseline) and the component has flights recorded during an install interval, the component's total hours/cycles are **not** displayed as a reliable value. `counterSyncStatus='incomplete'`. The opening baseline must be established and approved before any total is shown or used for due evaluation. Flights alone cannot establish the starting point because it is unknown whether they represent the component's full life or only part of it. See §6.4 state 3.
- **Formula (authoritative):**
  - `component.hours = openingHours + verifiedFHSinceBaseline`
  - `component.cycles = openingCycles + verifiedFCSinceBaseline`
  where `verifiedFHSinceBaseline` / `verifiedFCSinceBaseline` = sum of flight hours/cycles for flights during which the component was installed AND whose date >= `openingReadingDate`, subject to the boundary rules in §6.6 (boundary flights flagged, gaps recorded, unverifiable flights excluded).
  - **No first-install fallback (Revision 8):** if `openingReadingDate` is null (unknown baseline, state 3), the formula is **not** evaluated using the first install date or any other substitute. No verified-usage sum is computed and no total is displayed. `counterSyncStatus='incomplete'`. The formula applies only when an approved baseline exists (state 1 or state 2 after approval).
- **Correction of opening counters after flights exist:** the stored projection (`hours`/`cycles`) is **fully recomputed** as `new opening + verified usage` (no incremental add, no double counting). Verified usage is recomputed from flights with date >= the (possibly new) `openingReadingDate`. If `openingReadingDate` moves earlier, more flights may count; if later, fewer. The recompute replaces the projection atomically and writes an audit entry recording old/new opening values, the new verified totals, and the actor. Sync status is set to `incomplete` until `openingApprovedBy` is set; once approved, counters become authoritative.
- Opening counters are component-specific and never copied from aircraft counters.

---

## 7. Approval workflow design

### 7.1 State machine

```
draft -> submitted -> reviewed -> approved -> applied
         ^____________ (reject -> draft)
```
- `submittedBy` != `approvedBy` (no self-approval).
- `reviewedBy` != submitter (independent review).
- `modifiedBy` tracks last editor.

### 7.2 Single source of workflow state

`extension_items.state` is the **single source of truth** for workflow state (draft/submitted/reviewed/approved/applied) for compliance records. The JSON `data` does **not** store `workflowState`; any such key is ignored. For directives, `state` remains the lifecycle (active/superseded/cancelled) and a separate `workflowState` in `data` tracks approval of a new revision (directive-only exception).

`approval_bindings` stores one row per approval attempt (entity, targetId, stage, actorId, occurredAt, sourceEtag, data) and the route validates that targetId exists and belongs to the same workspace before accepting any transition.

**Where transition dates are stored (storage split):**
- `extension_items` has **no** `*At` timestamp columns (only `submittedBy`, `reviewedBy`, `approvedBy` actor columns, plus `modifiedBy`, `created`, `updated`). Transition timestamps are therefore stored inside the record's `data` JSON under a dedicated `workflowStageTimestamps` object: `{ submittedAt, reviewedAt, approvedAt, appliedAt, modifiedAt, rejectedAt }`, plus `rejectedBy`, `rejectedReason` in `data`. These hold the **current/most-recent** actor and timestamp for each stage, for quick display. They are **overwritten** on re-submission/re-review/re-approval (e.g., a new submitter/time replaces the prior ones). The actor columns (`submittedBy` etc.) are updated in lockstep.
- `approval_bindings` (append-only) plus the `audit` table hold the **full immutable history**: one row per Submit/Review/Approve/Apply/Reject attempt, recording stage, actor, timestamp, sourceEtag, and a data snapshot. Re-submitting after a rejection appends a **new** row; prior rows are never overwritten or deleted.
- **Append-only enforcement (Revision 7):** `BEFORE UPDATE` and `BEFORE DELETE` triggers on `approval_bindings` and on `audit` raise `ABORT` unconditionally. No UPDATE or DELETE is permitted on either table, including by administrators. Corrections are made by appending a new row with the corrected data and a `supersedesId`-style reference in `data`. This is verified in tests.
- **Concurrent update / re-submit (Revision 7/8, sourceEtag):** every transition request carries the `sourceEtag` of the record as the client saw it. The route performs a **conditional update** inside a transaction:
  - `UPDATE extension_items SET state=..., etag=newEtag, ... WHERE id=? AND workspaceId=? AND etag=?` (the old etag is part of the WHERE clause).
  - If the number of updated rows is 0, the etag has changed: the request is rejected with 409 (stale) and no binding row or audit entry is written.
  - If the number of updated rows is 1, the transition proceeds atomically in the same transaction: binding row + audit entry are written; the etag is bumped. The updated-row count is the proof of ownership; a separate read-then-compare is not sufficient.
  - Two concurrent requests with the same etag: exactly one UPDATE affects 1 row and commits; the other affects 0 rows and returns 409. No workflow state transitions twice and no partial audit/bindings are written.
- On rejection -> back to draft: a new `approval_bindings` row records `stage='rejected'` with the reviewer and timestamp and reason; `extension_items.state='draft'`; the prior `submittedBy`/`workflowStageTimestamps.submittedAt` are retained for traceability and `rejectedBy`/`rejectedAt`/`rejectedReason` are stored in `data`. On re-submit, `submittedBy`/`submittedAt` are overwritten and a new binding row is appended.
- Result: the current state always shows the latest transition; the complete chronological history (including review/approval/apply dates from earlier attempts) is recoverable from `approval_bindings` + `audit`. No table alteration is required.

### 7.3 Audit trail

Every transition writes to `audit` table: (id, owner=workspace, action=`ad.{entity}.{transition}`, created). Note: `audit` has only these columns (no `data` column); append-only protection applies (§2.4). Plus an `approval_bindings` row (entity, targetId, stage, actorId, occurredAt, sourceEtag, data) for the approval attempt. Both are append-only; history is never lost on re-submission or re-review.

**Evidence migration exceptions (Revision 8):** because `audit` has no `data` column and no table may be altered, per-pair exception detail is stored in `extension_items` kind `ad_evidence_migration_exception` (see §3); `audit` receives one summary row per migration run.

### 7.4 Apply gate

Changes are applied (visible in matrix/CSV) only when `workflowState='applied'` (i.e., `extension_items.state='applied'`). There is **no** 'approved with auto-apply' exception; `apply` is a distinct step performed after approval, with its own audit entry. Draft/submitted/reviewed/approved records are **not** considered accomplished (compliant/partially) until applied, but they remain **visible** in the matrix as open obligations with their compliance status (pending/in_progress/overdue). Only the accomplishment status (compliant/partially_complied) is withheld until applied. See §5.1 visibility/accomplishment rule.

**Additional apply-gate conditions (Revision 7):**
- `dueEvaluationMethodConfirmed` must be `true` for the directive; otherwise apply is rejected (the due method must be confirmed by a human reviewer, §6.1).
- The directive's due limits must satisfy the §6.1 validation for its method (calendar_only needs a calendar limit; counter_only needs a counter limit; any/all needs at least one dimension).
- For component obligations created automatically (§4.5), `apply` is never performed by the system; it requires a human to record compliance data, submit, review, approve, and apply. The auto-created `draft`/`pending` row remains an open obligation until then.
- A record with `counterSyncStatus='incomplete'` (component counters not authoritative) may still be applied, but the application records a warning in `audit` that the due evaluation was provisional at apply time.

### 7.5 API enforcement

- `manage_components` is a **first-class permission** from the start (not deferred). Auto-granted to any role that holds `manage_technical` for backward compatibility.
- Component operations (registry, install/remove/transfer, compliance, workflow) require `manage_components` (or `manage_technical` via auto-grant).
- Self-approval check in route: if `approvedBy === submittedBy` -> 403.
- Independent review: `reviewedBy` must differ from `submittedBy`.

---

## 8. Test plan & acceptance criteria

### Phase 1 (Architecture & Data Model)

- Schema additions documented: component records, installation/removal/transfer events, component counters, counter sync cache, opening counters, evidence arrays, approval workflow columns, component compliance history, compliance evidence intermediary.
- ERD + migration strategy reviewed and approved.
- Component identity uniqueness rule (workspace, manufacturer, partNumber, serialNumber) enforced at DB level (trigger), including non-serialized sentinel.
- Installation constraints documented: one active install per component, no overlapping periods, valid dates/counters.
- Status separation documented: Applicability vs Compliance Status vs Workflow State.
- Grace period supports calendar/FH/FC with source+unit.
- Due evaluation method stored per directive (any/all/calendar_only/counter_only) with confirmation fields.
- Permissions: `manage_components` first-class, auto-granted from `manage_technical`.
- Evidence: `COMPLIANCE_EVIDENCE` single source of truth after migration.
- Aircraft-scope directives with component filters create both aircraft and component compliance records (no component compliance loss).
- Non-serialized identity: mandatory lot/batch or unit index for new components; provisional quarantine for legacy; identity fields normalized (trim/collapse/uppercase).
- Installation overlap: full interval check on INSERT/UPDATE, including retroactive inserts, with null (active) handling.
- Opening counters: formula `current = opening + verified since baseline`; correction recomputes fully with audit; no double counting.
- Grace period: array shape with at most one entry per unit; legacy single-days entry retained.
- Legacy compliance: grandfathered to `applied` via idempotent migration; aggregation shim prevents data loss.
- Legacy compliance classification: Class A (accomplished) -> applied; Class B/C/D -> draft (+ review list for D); Migration and Shim share rules.
- Evidence migration: idempotent upsert by code, missing-doc handling, verification before cutover, permanent exception log for skipped pairs.
- Identity mandatory fields: manufacturer and partNumber required non-empty; lot-only = whole batch; unitIndex = one physical unit.
- Applicability/compliance invariants enforced by DB trigger (forbidden combinations rejected; status corrected by service layer before write).
- Install/removal readings: independent checkpoints; mismatches raise incomplete status, recorded as gaps.
- Fleet summary: counts component compliance records (all applicable obligations, any workflow state), not physical components.
- Applicability/compliance invariants enforced (forbidden combinations rejected).
- Approval history: current snapshot in `extension_items` (timestamps in `data` JSON), full history in append-only `approval_bindings` + `audit`.
- Stage timestamps stored in `data` JSON (`workflowStageTimestamps`), not in table columns; no table alteration.
- Compliance history event coverage defined (§4.6).
- Component re-evaluation on future install defined (§4.5).
- No code change in this phase; design gate only.
- **Revision 7 additions (Phase 1 acceptance):** applicability trigger mechanism documented (service correction + trigger verification, no auto-correct in trigger); idempotency keys for history defined; complete re-evaluation event list (10 events: 7 original plus 3 added in Revision 8); non-serialized identity key format (SERIAL/BATCH/UNIT) defined; opening baseline three-state policy defined; component-vs-aircraft counter comparison removed; default workflow state for auto-created obligations defined; workflow history fields defined; missing-baseline-with-flights handling defined; trigger normalization boundary defined; workspace match across relations defined (§2.6); evidence exception log storage defined; due-change history events defined; calendar/counter-only validation defined; dueEvaluationMethod confirmation in apply gate defined; compliance_evidence re-activation defined; append-only protection defined; sourceEtag concurrency defined; §11 compliance history row corrected.
- **Revision 8 additions (Phase 1 acceptance):** open-obligation visibility vs accomplishment rule (§5.1/§5.2/§7.4); fleet summary counter definitions including componentTotal/componentOpen/componentAccomplished (§5.2); transfer history single row with previous/new context (§4.4); DB-level idempotency via unique expression index + operation id (§2.2); baseline formula with no first-install fallback (§6.6); audit exception storage in extension_items (§3); trigger decisions unified across §8/§9; expanded re-evaluation events to 10 plus due recompute on directive limit edits (§4.5); batch-vs-unit coexistence rule (§2.2); sourceEtag conditional update (§7.2); due fields in history shape + directive-limit recompute (§2.2/§4.6); approvalAttemptId + complianceKind integrity (§2.6); component status install constraint (§4.4); trigger normalization SQL algorithm (§2.4); install-overlap boundary rule (§2.4); legacy approved-not-applied handling (§3); 'all' method degenerate case (§6.1).

### Phase 2 (AD Master & Compliance)

- Unit: `normalizeDirective` accepts/rejects new fields; canonical match preserved for old records.
- Unit: `normalizeCompliance` accepts new fields (complianceMethodUsed, workOrderReference, crsReference, verifiedBy, approvedBy/At, accomplishedParts, evidenceVersionIds, revisionImpact).
- Integration: `airworthiness-directives-modal.integration.mjs` extended (143 -> N) covering new form fields.
- Integration: approval workflow transitions (draft->submitted->reviewed->approved->applied) + self-approval rejected.
- Integration: component applicability rules (§4.2) for 5 cases (type match, part match, serial match, storage, aircraft-scope).
- i18n: `i18n-english.test.mjs` still 0 failures.
- Build: `tsc --noEmit` 0, `npm run build` success.

### Phase 3 (Component Management UI)

- Integration: component CRUD (create, update identity, status change).
- Integration: install/remove/transfer events; history retained after removal.
- Integration: component counters accumulate correctly; frozen in storage.
- Integration: transfer does not duplicate compliance records; re-evaluation runs.
- Integration: opening counters entry + independent approval.
- UI: component screens (registry, install/remove/transfer, storage) with permissions gated by `manage_components`; verify roles holding only `manage_technical` receive `manage_components` via auto-grant.

### Phase 4 (Compliance Matrix & Reporting)

- Integration: multiple evidence files linked to one compliance record; version history preserved.
- Integration: accomplishedParts multi-select persisted + CSV column.
- Integration: calculated columns (nextDue*, remaining*) in matrix + CSV match forecast.
- Integration: revisionImpact text persisted; new revision does not auto-inherit compliance.
- Integration: overdue component surfaces in aircraft + fleet summary.
- Integration: partially_complied and pending statuses.
- Reporting: matrix + CSV include component-level rows; export follows UI language.
- Reporting: aggregation excludes non-applied, not-applicable, and historical install-context evaluations.

### Phase 5 (Migration & Testing)

- Migration: old records load without error; canonical match preserved.
- Migration: legacy `evidenceVersionId`/`evidenceVersionIds` migrated into `COMPLIANCE_EVIDENCE`; row counts + referential integrity verified; no parallel sources remain.
- Integration: DB-level constraints enforced via triggers (identity uniqueness incl. non-serialized sentinel; mandatory manufacturer/partNumber; lot-or-unit for non-serialized; one active install; no overlap including removedAt=NULL, equal boundary dates, retroactive inserts; valid dates/counters; immutable history).
- Integration: trigger presence and behavior verified in dev/prod-like environments and after restore.
- Integration: grace period units (days/hours/cycles) with source validation; grace added only to matching dimension.
- Integration: due evaluation method (any/all/calendar_only/counter_only) with confirmation requirement.
- Integration: status separation (applicability vs compliance vs workflow); `pending` defined in both contexts.
- Integration: engine scope handling (registered engine vs unregistered).
- Integration: approval workflow no auto-apply; apply is distinct step.
- Integration: hybrid counter sync + reconciliation + on-demand recompute + sync status (ok/stale/error/incomplete).
- Integration: counter auditability (boundary flights flagged, gaps recorded, retroactive corrections, opening counters).
- Integration: migration scenario tests — (a) legacy record with completion date + complete status -> applied; (b) evidence only, no completion date -> draft + review list; (c) conflicting record -> draft + review list; (d) idempotent re-run produces no duplicates; (e) evidence migration with missing document version -> exception log entry retained after cutover.
- Integration: re-installation scenario — directive registered before component installed; component installed later triggers re-evaluation and creates exactly one compliance row + one history row; no duplicate on re-run.
- Integration: opening counter correction — changing openingHours after flights exist fully recomputes projection; no double counting; audit entry recorded; status incomplete until approved.
- Integration: install/removal reading conflict — mismatch between hoursAtRemoval and flight sum raises incomplete status, does not overwrite projection, recorded as gap.
- Integration (Revision 7): applicability trigger — service layer corrects status before write; trigger rejects forbidden combinations; no auto-correct in trigger; stale status from application is overwritten by service.
- Integration (Revision 7): idempotency — re-running install/transfer/re-evaluation/flight-correction/approval/opening-counter events with the same idempotencyKey inserts no duplicate history row; distinct keys insert distinct rows.
- Integration (Revision 7/8): re-evaluation event coverage — each of the 10 events (component created, identity changed, directive created/activated, directive scope changed, installed, removed to storage, transferred, aircraft model/MSN change, directive cancel/deactivate/reactivate, identityStatus provisional->confirmed) creates exactly one compliance row + one history row per affected (directive, component); no duplicates on re-run.
- Integration (Revision 7): non-serialized identity keys — SERIAL/BATCH/UNIT/UNIT-standalone cases produce non-null keys; NULL manufacturer/partNumber rejected; non-serialized without lot or unit rejected (except provisional legacy).
- Integration (Revision 7): opening baseline three states — documented+approved -> ok; zero unapproved -> incomplete + provisional due result; unknown -> incomplete + due blocked/not final; missing baseline with flights -> no reliable total shown.
- Integration (Revision 7): workspace match — component/aircraft/directive/installation/compliance/evidence/document-version/approval-binding references across workspaces are rejected (route + trigger); same-workspace references accepted.
- Integration (Revision 7): compliance_evidence re-activation — re-attaching the same document version reactivates the existing row (state active) instead of duplicating; different version creates new row; soft delete sets state removed.
- Integration (Revision 7): append-only — UPDATE/DELETE on approval_bindings and audit raise ABORT.
- Integration (Revision 7): sourceEtag concurrency — stale etag -> 409, no partial write; two concurrent requests with the same etag -> exactly one commits, the other rejected stale.
- Integration (Revision 7): due-change history — directive edit / counter move / flight correction creates a history row with the correct changeReason prefix only when the due point changes.
- Integration (Revision 7): calendar_only/counter_only validation — missing required limit rejected at save and at apply.
- Integration (Revision 7): dueEvaluationMethodConfirmed required at apply gate.
- Integration (Revision 7): auto-created obligation — new applicable directive creates draft/pending row visible in matrix as open obligation, not counted as accomplished until applied.
- Regression: all existing AD tests still pass (modal 143+, integration, i18n 3907/0).
- Regression: all existing component/aircraft tests still pass.

### Global acceptance (per phase)

- `software_verified` requires: implementation + automated regression + production build pass.
- Browser/Windows/Docker/operational acceptance remains separate (finalClosure stays false until performed).

---

## 9. Resolved decisions (CAMO-reviewed; references to EASA/AMOS/TRAX practice are descriptive and require independent verification before being cited as documented standards)

1. **Compliance threshold:** maps to the existing `initialComplianceDays/Hours/Cycles` (initial compliance limit). No separate field.
2. **Grace period:** supports Calendar Days, FH, and FC (not calendar only). Stored as `gracePeriod: [{value, unit, source}, ...]` with at most one entry per unit. Only used if the directive or an approved reference explicitly permits it; `source` records the regulatory reference, `unit` records the dimension. Legacy `gracePeriodDays`/`gracePeriodBasis` retained as a single calendar-days entry for backward compat.
3. **Evidence files:** `COMPLIANCE_EVIDENCE` is the **single source of truth after migration**. Old data migrated into it; legacy fields (`evidenceVersionId`, `evidenceVersionIds`) retained for compat during migration only. After migration complete, no two parallel sources remain.
4. **Component counter sync:** **hybrid model** - flight records + install/remove events are source of truth; stored counters/projections are updated reliably; periodic reconciliation; on-demand recompute available on request. Not on-demand only.
5. **Component permissions:** `manage_components` is a **first-class permission** from the start, auto-granted to roles holding `manage_technical` for compatibility.
6. **Component identity uniqueness:** enforced at DB level on the normalized tuple `(workspace/owner, manufacturer, partNumber, serialKey)`. `componentId` is the internal stable id. A non-serialized component (null S/N) MUST carry lot/batch id or unit index: a new component missing both is rejected (not quarantined); only migrated legacy records missing both are quarantined as provisional (`identityStatus='provisional'`) and cannot be installed/transferred or used in aggregation until completed. Identity fields are normalized (trim, collapse whitespace, uppercase) before comparison. Application check is convenience only.
7. **Compliance status separation:** Applicability (`applicable/not_applicable/pending`), Compliance Status (`compliant/partially_complied/in_progress/overdue/not_applicable/pending`), and Workflow State (`draft/submitted/reviewed/approved/applied`) are three independent concepts, never conflated. `pending` applicability (not assessed) is distinct from `pending` compliance (applicable but not started).
8. **Approval workflow:** no 'approved with auto-apply' exception. `apply` is a distinct step after approval, with its own audit entry. Self-approval forbidden; independent review required.
9. **Due calculation:** OR semantics by default, but the directive may specify a different method (`dueEvaluationMethod`: any/all/calendar_only/counter_only). The method is confirmed by a human reviewer; never inferred from free text. `counter_only` with both FH and FC uses OR across counters.
10. **Installation history:** DB constraints prevent more than one active install per component, overlapping periods, and invalid dates/counter readings.
11. **Component compliance history:** separate current state (`component_compliance`, code `{directiveId}|{componentId}`) from immutable evaluation log (`component_compliance_history`, code `{directiveId}|{componentId}:{seq}`). Avoids duplicate compliance and lost history.
12. **DB-level enforcement:** triggers on `records`/`extension_items` (not application checks alone) enforce identity uniqueness, installation constraints, and immutable history; see §2.4.
13. **Engine scope:** 'engine' is component scope restricted to engine-type components; unregistered engines fall back to aircraft-level compliance.
14. **Pending definitions:** applicability `pending` = not assessed; compliance `pending` = applicable but not started. Never conflated.
15. **Counter auditability:** boundary flights flagged, missing data recorded as gaps, retroactive corrections trigger recompute with audit, opening counters supported; see §6.6.
16. **Aircraft scope with component requirements:** `applicabilityScope='aircraft'` plus non-empty component filters creates both aircraft and component compliance records; no component compliance is lost.
17. **Installation overlap:** full interval overlap check on INSERT and UPDATE, including retroactive inserts, with null `removedAt` treated as unbounded.
18. **Opening counters formula:** `current = opening + verified since baseline` for FH and FC; correction recomputes the projection fully with an audit entry; no double counting.
19. **Grace period shape:** array of `{value, unit, source}` with at most one entry per unit; legacy single-days entry retained for compat.
20. **Legacy compliance compatibility:** pre-v0.73.0 accomplished compliance records are grandfathered to `state='applied'` via an idempotent migration; aggregation shim prevents data loss.
21. **Idempotent evidence migration:** upsert by code, missing-document handling, per-record transactional processing, verification before cutover, cutover flag.
22. **Applicability/compliance invariants:** forbidden combinations rejected (applicable+not_applicable, etc.); compliance status is adjusted by the application service layer on applicability change (not by the DB trigger).
23. **Approval history storage:** current snapshot in `extension_items` columns; full immutable history in append-only `approval_bindings` + `audit`.
24. **Non-serialized identity:** mandatory lot/batch or unit index for new components; provisional quarantine for legacy; identity fields normalized before comparison.
25. **extension_items timestamp storage:** no `*At` columns exist; transition timestamps stored in `data` JSON (`workflowStageTimestamps`); `approval_bindings` + `audit` hold full history. No table alteration.
26. **Legacy compliance classification:** Class A (accomplished) -> applied; B (in progress) -> draft; C (pending/not applicable) -> draft; D (conflicting/incomplete) -> draft + migration review list. Migration and Compatibility Shim share the same rules.
27. **Component re-evaluation on future install:** new install triggers re-evaluation of all active directives; creates/updates one compliance row; appends history; recomputes aggregation.
28. **Compliance history event coverage:** every applicability/compliance/status change, transfer, future-install re-evaluation, approval transition, and opening-counter correction creates a history row with old/new status, actor, date, reason, context, counters.
29. **Identity mandatory fields and batch-vs-unit:** manufacturer and partNumber required non-empty; lot-only = whole batch; unitIndex = one physical unit; per-unit tracking requires unitIndex.
30. **Applicability validation trigger:** BEFORE INSERT/UPDATE trigger on component_compliance/ad_compliance rejects forbidden combinations; status correction is performed by the application service layer before the write.
31. **Install/removal reading reconciliation:** readings are independent checkpoints; mismatches raise incomplete status and are recorded as gaps; never auto-overwrite projection.
32. **Evidence migration exception log:** skipped (missing document version) pairs are permanently logged with complianceId, missing versionId, reason, operator; retained after cutover.
33. **Fleet summary counting basis:** counts component compliance records (all applicable obligations, any workflow state), not physical components; recomputed each pass (see §5.2).
34. **Applicability trigger mechanism (Revision 7):** the application service corrects compliance status before write (`applyApplicabilityChange`); the DB trigger only verifies and rejects forbidden combinations. No auto-correction in the trigger. Avoids the SQLite limitation on mutating NEW in BEFORE triggers and removes the rejection/auto-correction conflict.
35. **Idempotency keys for history (Revision 7):** every `component_compliance_history` row carries a required `idempotencyKey`; insertion is skipped if a row with the same (directiveId, componentId, idempotencyKey) exists. Sequence counter alone is insufficient.
36. **Complete re-evaluation event list (Revision 7/8):** ten events trigger re-evaluation (component created, identity changed, directive created/activated, directive scope changed, installed, removed to storage, transferred, aircraft model/MSN change, directive cancel/deactivate/reactivate, identityStatus provisional->confirmed), each scoped to affected directives/components only. Directive limit/period/grace edits are not applicability events; they trigger a due recompute (§4.5).
37. **Non-serialized identity key format (Revision 7):** SERIAL:{sn} / BATCH:{lot} / UNIT:{lot}:{idx} / UNIT:{idx} (standalone, unique within workspace+manufacturer+partNumber) / PROVISIONAL:{id}. No NULL concatenation in SQLite.
38. **Opening baseline three-state policy (Revision 7):** documented+approved (authoritative, ok); zero unapproved (incomplete, provisional due result); unknown (incomplete, due blocked/not final). Zero never assumed silently.
39. **No component-vs-aircraft counter comparison (Revision 7):** install/removal readings are component readings; validated only for internal sequence and reconciled against flights in the install interval; mismatches raise incomplete status and gaps, never a hard rejection.
40. **Default workflow state for auto-created obligations (Revision 7):** applicable directive creates a draft/pending obligation row (visible, not accomplished); compliant/partially_complied only honored when state='applied'.
41. **Workflow history fields (Revision 7):** `component_compliance_history` carries previousWorkflowState, workflowStateSnapshot, workflowStage, approvalAttemptId; approval transitions populate them, other events set workflowStage='none'.
42. **Missing baseline with flights (Revision 7):** unknown baseline with flights -> incomplete; no reliable total shown; due evaluation blocked/not final until baseline approved.
43. **Trigger normalization boundary (Revision 7):** application normalizes before write and stores normalized values; trigger re-computes normalization for comparison only and never mutates NEW.data.
44. **Workspace match across relations (Revision 7):** every foreign reference must resolve to a record in the same workspace; enforced by route and, where parseable, by trigger; tests cover each rule (§2.6).
45. **Evidence exception log storage (Revision 7/8):** per-pair exception detail is stored in `extension_items` kind `ad_evidence_migration_exception` (append-only, structured data JSON); `audit` receives one summary row per migration run (action ad.evidence.migration.skipped) with no data column. Never deleted after cutover.
46. **Due-change history events (Revision 7):** directive edit / counter move / flight correction creates a history row with changeReason prefix (directive_change:/counter_update:/flight_correction:) only when the due point changes.
47. **calendar_only/counter_only validation (Revision 7):** missing required limit rejected at save and at apply.
48. **dueEvaluationMethodConfirmed in apply gate (Revision 7):** apply rejected unless the due method is confirmed by a human reviewer.
49. **compliance_evidence re-activation (Revision 7):** re-attaching the same document version reactivates the existing (soft-deleted) row; a different version creates a new row; code uniqueness prevents duplicates.
50. **Append-only protection (Revision 7):** BEFORE UPDATE/DELETE triggers on approval_bindings and audit raise ABORT unconditionally.
51. **sourceEtag concurrency (Revision 7):** stale etag -> 409 with no partial write; concurrent requests with the same etag -> exactly one commits.
52. **Workspace-match tests (Revision 7):** explicit test cases for cross-workspace rejection on every relation in §2.6.
53. **§11 compliance history row (Revision 7):** corrected to reference `component_compliance_history` (immutable evaluation log) plus `audit`, not "immutable compliance rows + extension_items.state".
54. **Referential integrity and workspace-match rules (Revision 7):** explicit rules in §2.6; ERD alone is insufficient because most references live in JSON.
55. **Open-obligation visibility vs accomplishment (Revision 8):** every applicable obligation is visible in the matrix/counters regardless of workflow state; accomplishment (compliant/partially) is honored only when state='applied'. Single rule applied in §5.1, §5.2, §7.4.
56. **Fleet summary counter definitions (Revision 8):** componentTotal includes all applicable obligations (any state); componentOpen/componentAccomplished split out; componentInProgress absorbs non-applied compliant rows. New obligations never disappear from totals.
57. **Transfer history single row (Revision 8):** a transfer produces exactly one history row capturing previous and new installation contexts via previous*/new fields; previousStatus/statusSnapshot hold prior/post compliance.
58. **DB-level idempotency (Revision 8):** unique expression index on (workspace, directiveId, componentId, idempotencyKey) for component_compliance_history; idempotency key is an operation id, not a value hash.
59. **Baseline formula (Revision 8):** no first-install fallback when openingReadingDate is null; formula applies only with an approved baseline.
60. **Audit exception storage (Revision 8):** per-pair exception detail in extension_items kind ad_evidence_migration_exception; audit receives one summary row per run (no data column, no table alteration).
61. **Trigger decisions unified (Revision 8):** §8 and §9 no longer claim the trigger auto-corrects; service layer corrects, trigger verifies.
62. **Expanded re-evaluation events (Revision 8):** aircraft model/MSN change, directive cancel/deactivate/reactivate, identityStatus provisional->confirmed, plus directive-limit changes trigger due recompute (not applicability re-eval).
63. **Batch-vs-unit coexistence (Revision 8):** a lot is either one batch record or unit records, never both; trigger enforces mutual exclusion.
64. **sourceEtag conditional update (Revision 8):** UPDATE ... WHERE etag=?; zero affected rows -> 409; affected-row count is the proof.
65. **Due fields in history + directive-limit recompute (Revision 8):** dueDate/dueFH/dueFC added to history shape; directive limit/period/grace edits trigger due recompute and due-change history rows.
66. **approvalAttemptId + complianceKind integrity (Revision 8):** added to §2.6 relation rules.
67. **Component status install constraint (Revision 8):** install allowed only for serviceable/in_storage; removal sets in_storage/scrapped.
68. **Trigger normalization SQL algorithm (Revision 8):** explicit trim/collapse/uppercase expression; application uses equivalent JS.
69. **Install-overlap boundary (Revision 8):** calendar dates inclusive; same component requires strict-after; same-day remove+reinstall must be one transfer event.
70. **Legacy approved-not-applied (Revision 8):** approved legacy records are not auto-promoted; Class A grandfathering applies only to null/legacy/unrecognized states.
71. **'all' method degenerate case (Revision 8):** single active dimension makes 'all' equivalent to 'any' without warning.

---

## 10. Files to touch (when approved) - for planning only, no edits now

- `lib/fleet-compliance.ts` - normalizeDirective/normalizeCompliance, adEffectivity, component applicability, counters, aggregation, forecast.
- `app/components/AirworthinessDirectives.tsx` - new fields, workflow actions, evidence multi-file.
- `app/components/Components*.tsx` (new) - registry, install/remove/transfer, storage, counters.
- `db/schema.ts` - no table changes; triggers via migration file.
- `db/migrations/0.73.0_triggers.sql` (new) - all SQLite triggers; applied by migration runner to new and existing DBs; re-applied after restore.
- `lib/permissions.ts` - add `manage_components`, auto-grant from `manage_technical`.
- `tests/*` - extend modal/integration/i18n suites per Phase 1-5.
- `docs/PROGRESS_STATE.json` + `docs/IMPLEMENTATION_PROGRESS_AR.md` - update after each milestone.

---

## 11. Entity & relation coverage checklist (addresses reviewer gaps)

| Item | Where it lives | Status |
|---|---|---|
| Component counters (FH, FC, last sync, sync status) | `component.data.hours/cycles/countersLastSyncedAt/counterSyncStatus` | defined (§2.2, §6.4) |
| Opening counters (FH, FC, date, source, evidence, entered/approved by) | `component.data.opening*` | defined (§2.2, §6.6) |
| Component identity (internal id + P/N + S/N, uniqueness) | `component` record; uniqueness (workspace/owner, manufacturer, partNumber, serialNumber) incl. non-serialized sentinel | defined (§2.2, decision #6) |
| Compliance evidence (multi-file) | `compliance_evidence` intermediary kind | defined (§2.1, §2.2) |
| Compliance history (status changes over time) | `component_compliance_history` (immutable evaluation log) + `audit` table | defined (§2.1, §2.2, §4.6, §7.3) |
| Applicability assessment (reason documented) | `applicability`, `applicabilityReason`, `assessedBy/At` | defined (§4) |
| Approval history (submit/review/approve/apply) | `extension_items` columns + `approval_bindings` + `audit` | defined (§7) |
| Revision impact (effect of AD revision on prior compliance) | `revisionImpact` text + no auto-carry rule | defined (§3) |
| Reconciliation (stored counters vs flights + install history) | manual `reconcile` action + periodic + on-demand recompute | defined (§6.4) |
| Installation context for component compliance | `installationContextId`, `inScopeAtInstall`, `complianceBeforeTransfer` | defined (§2.2, §2.5) |
| Supersedes vs revises distinction | `supersedesId` vs `revisesId` | defined (§2.3, §2.5) |
| Component compliance history separation | `component_compliance` (current) + `component_compliance_history` (immutable) | defined (§2.1, §2.4) |
| Grace period units (days/hours/cycles + source) | `gracePeriod: [{value, unit, source}]` | defined (§2.3, §6.2) |
| Due evaluation method (any/all/calendar/counter) | `dueEvaluationMethod` per directive + confirmation fields | defined (§6.1) |
| manage_components permission (first-class + auto-grant) | permission system | defined (§7.5) |
| Evidence single source of truth | `COMPLIANCE_EVIDENCE` after migration | defined (§3) |
| Installation constraints (one active, no overlap, valid) | DB triggers + app | defined (§2.3, §2.4) |
| Status separation (applicability vs compliance vs workflow) | three independent concepts; `pending` defined in both | defined (§4.0, decision #14) |
| DB-level enforcement (triggers) | `records`/`extension_items` triggers | defined (§2.4, decision #12) |
| Engine scope | `applicabilityScope='engine'` | defined (§4.2, decision #13) |
| Counter auditability (boundaries, gaps, retroactive, opening) | §6.6 | defined (§6.6, decision #15) |
| Aircraft scope with component requirements | §4.2 | defined (§4.2, decision #16) |
| Installation overlap (full interval, null handling) | §2.4 | defined (§2.4, decision #17) |
| Opening counters formula + correction | §6.6 | defined (§6.6, decision #18) |
| Grace period array shape | §2.3, §6.2 | defined (§2.3, §6.2, decision #19) |
| Legacy compliance compatibility | §3, §5.1 | defined (§3, §5.1, decision #20) |
| Idempotent evidence migration | §3 | defined (§3, decision #21) |
| Applicability/compliance invariants | §4.0.1 | defined (§4.0.1, decision #22) |
| Approval history storage split | §7.2, §7.3 | defined (§7.2, §7.3, decision #23) |
| Non-serialized identity normalization | §2.2, §2.4 | defined (§2.2, §2.4, decision #24) |
| Immutable history enforcement | triggers on `component_compliance_history` | defined (§2.4) |
| Workflow state single source | `extension_items.state` | defined (§7.2) |
| Aggregation exclusions (non-applied, not-applicable, historical) | §5.1 | defined (§5.1, §7.4) |
| Stage timestamps in data JSON (no table alteration) | §2.1, §2.3, §7.2 | defined (§2.1, §7.2, decision #25) |
| Legacy compliance classification (Class A-D) | §3, §5.1 | defined (§3, §5.1, decision #26) |
| Component re-evaluation on future install | §4.5 | defined (§4.5, decision #27) |
| Compliance history event coverage | §4.6 | defined (§4.6, decision #28) |
| Identity mandatory fields + batch-vs-unit | §2.2 | defined (§2.2, decision #29) |
| Applicability validation trigger | §2.4, §4.0.1 | defined (§2.4, §4.0.1, decision #30) |
| Install/removal reading reconciliation | §6.4, §6.6 | defined (§6.4, §6.6, decision #31) |
| Evidence migration exception log | §3 | defined (§3, decision #32) |
| Fleet summary counting basis | §5.2 | defined (§5.2, decision #33) |
---

**No code changes in this revision. Awaiting approval of Architecture & Data Model before Phase 2.**
