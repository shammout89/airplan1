# Aircraft Transition Management — Phase 2 Implementation Report (Gate 2)

Date: 2026-12-30
Branch: `feat/aircraft-transition-phase1` (same feature branch; uncommitted working tree)
Base: `main` at `2e72b7551a0cf76c8d643ae19b85d45fc4d2050f`
Status: Phase 2 implementation complete for review. **Gate 2 approval is required before Phase 3.**
Prior reports: `docs/AIRCRAFT_TRANSITION_MANAGEMENT_GATE0_REPORT.md`, `docs/AIRCRAFT_TRANSITION_MANAGEMENT_PHASE1.md`

Gate 1 was approved with "Approve Gate 1 and start Phase 2". No commit, push, merge, deploy or permission change was performed.

## 1. Implemented scope

Phase 2 delivers the type-aware technical condition, readiness and records assessment foundation:

- Applicability guidance for all 18 readiness dimensions, with explicit approver-confirmed `NOT_APPLICABLE`.
- Live derivation for the four previously underived dimensions: records completeness, physical inspection, regulatory transition, digital data handover.
- Clear separation of live/derived values from recorded assessments and recorded events (`basis` and `liveBasis` fields on every dimension).
- Physical inspection and findings workflow integrated with existing defect, work-card and task records.
- Conditional technical records audit framework with per-transition-type suggested categories, evidence and verification.
- Regulatory transition assessment record with source references and approver confirmation. No regulatory rule is hard-coded.
- Digital handover delivery and recipient receipt record tied to the registered package digest.
- Append-only readiness snapshots with source references and row versions.
- English-only operational UI additions and readiness table columns for applicability and basis.
- No database migration; all additions are optional JSON fields inside `redelivery_case`.

## 2. Data model additions (additive JSON, schemaVersion 2)

Existing fields, IDs, approvals, evidence, history, packages, handover records and closure remain unchanged. New optional fields on `RedeliveryCaseData`:

| Field | Shape | Owner / action |
| --- | --- | --- |
| `inspections` | `[{ id, scope, method, plannedDate, performedDate, inspector, organization, reference, status, note, evidenceVersionIds, evidenceSnapshot, createdAt, createdBy, updatedAt, updatedBy }]` | Case record; written by `inspection_save` |
| `findings` | `[{ id, inspectionId, classification, severity, description, linkedDefectId, linkedWorkCardId, linkedTaskId, correctiveAction, responsible, dueDate, state, note, evidenceVersionIds, evidenceSnapshot, reinspection, verifiedBy, verifiedAt, createdAt, createdBy, updatedAt, updatedBy }]` | Case record; written by `finding_add`, `finding_update`, `finding_verify` |
| `recordsAudit` | `[{ id, category, applicability, requirementSource, reference, state, note, findings, evidenceVersionIds, evidenceSnapshot, verifiedBy, verifiedAt, confirmedBy, confirmedAt, updatedAt, updatedBy }]` | Case record; written by `records_audit_save` |
| `regulatoryTransitionAssessment` | `{ fromAuthority, fromCountry, toAuthority, toCountry, summary, sourceReferences[], confirmedBy, confirmedAt, evidenceVersionIds, evidenceSnapshot }` or `null` | Case record; written by `regulatory_assessment` |
| `digitalHandover` | `{ recipient, recipientType, packageDigest, deliveredAt, receiptAt, verification, note, recordedBy, recordedAt, evidenceVersionIds, evidenceSnapshot }` or `null` | Case record; written by `digital_receipt` |
| `readinessSnapshots` | Append-only list of `{ id, capturedAt, capturedBy, stage, reason, overall, dimensions[], blockers[], pending[], warnings[] }` | Case record; written only by `readiness_snapshot` |

Storage rules:

- Save-time normalization preserves these fields from the stored case only; a plain `save` request cannot overwrite them.
- Each action appends history entries. Dimension updates store the previous dimension record (state, note, actor, timestamp, evidence references/snapshot) in the history entry.
- `validateRedeliveryCaseData` validates array sizes, required values, statuses, evidence requirements for completed/verified records, and snapshot shape (18 unique dimensions and valid states). Legacy rows without these fields remain valid.
- Backup validation (`lib/backup-format.ts`) checks finding references to existing defects/work cards/tasks and calls `validateRedeliveryCaseData`.

Limits: inspections 60, findings 200, records audit 40 categories, snapshots 30; source references in a snapshot dimension up to 30 entries (validation cap 50).

## 3. Source-of-truth map

| Data category | Authoritative source used | Not duplicated by this module |
| --- | --- | --- |
| Aircraft identity and counters | `records` kind `aircraft` | No second aircraft master; `aircraftSnapshot` remains display/history context |
| Airworthiness directives and compliance | `extension_items` `ad_directive`, `ad_compliance` via `buildReturnPackage` / `adEffectivity` | No AD register copy |
| Lease contract, accrual, reserve settlements | `extension_items` `lease_contract`, `lease_settlement`; `leaseAccrual` | No financial ledger copy |
| Installed components, life limits, engine/APU/LLP grouping | `planning_items` kind `component`, `extension_items` `component_reserve`; `componentLife`, `componentStatus` | No component master copy |
| Maintenance forecast | `records` kind `task`; `forecastOne` | No planning duplicate |
| Maintenance execution records | `records` task ids, `accomplishments` completions, `extension_items` `work_card` | Read-only references |
| Defects, deferrals, rectifications | Existing `extension_items` defect module records | Findings reference existing defect IDs; no duplicate defect record |
| Documents and published evidence | `document` records and published `document_versions` via `publishedEvidence` | No second evidence store; each action stores its published evidence snapshot |
| Contractual scope outside lease | `parties`, `contractScope` on the case plus published evidence | No duplicate contract module |
| Technical records audit, inspections, findings, regulatory assessment, digital receipt, snapshots | Case record fields above | Explicitly transition-specific records |

## 4. Dimension applicability rules

Defined in `dimensionApplicability` (`lib/redelivery-case-model.ts`):

- Lease-based transitions (`lease_redelivery`, `lessor_lessee_transition`, or any case with a lease `contractId`): all 18 dimensions are applicable.
- Non-lease transitions without a lease contract:
  - `reserve_reconciliation` is not applicable by rule: "No lease contract or maintenance reserve basis for this transition type".
  - `lessor_review_acceptance` is not applicable by rule: "No lessor for this transition type; receiving-party acceptance scope is recorded separately".
  - The other 16 dimensions remain applicable, including regulatory compliance, technical condition, records, inspection, handover and regulatory transition.

Applicability is guidance only. A dimension is **not** automatically `NOT_APPLICABLE` or `PASS`:

- Recording `NOT_APPLICABLE` now requires approver authority (`approver`/`admin`/`owner`) and a reason of at least 3 characters; the record stores `confirmedBy` and `confirmedAt`.
- Recording `WAIVED` already required approver authority and a reason; it now also stores `confirmedBy` and `confirmedAt`.
- A pending dimension on a non-applicable rule remains `PENDING` until a user records and confirms a decision or records an applicable assessment.
- The readiness output includes `applicable` and `applicabilityReason` per dimension, and the UI shows "Not applicable by rule" with the reason.

## 5. Live readiness derivations (all 18 dimensions)

`lib/redelivery-readiness.ts` still returns 18 dimensions. Each result now also includes `basis`, `liveBasis`, `applicable`, `applicabilityReason`, and `sourceRefs`.

| Dimension | Live derivation | Live basis |
| --- | --- | --- |
| regulatory_compliance | Applicable AD compliance via return package (unchanged) | source_derived |
| contractual_compliance | Lease contract/return limits for lease-based; non-lease without contract PENDING (Phase 1 behavior retained) | source_derived |
| aircraft_technical_condition | Airframe installed components life status | source_derived |
| engine_apu_condition | Engine/APU components via `component_reserve` or engine category | source_derived |
| landing_gear_llp | LLP category or landing-gear reserve mapping | source_derived |
| component_status | All installed components | source_derived |
| maintenance_forecast | Open tasks due now / before transition / after | source_derived |
| records_completeness | Structural source presence + records audit (below) | source_and_recorded_audit |
| evidence_verification | Published evidence linked to aircraft via approved/active document | source_derived |
| physical_inspection | Recorded completed inspections with date and evidence | case_recorded |
| reserve_reconciliation | Lease settlement summary when accrual exists | source_derived |
| financial_settlement | Recorded financial state; missing amount stays PENDING | case_recorded |
| open_findings_exceptions | Recorded exceptions and findings | case_recorded |
| lessor_review_acceptance | Recorded lessor/receiving decision and conditions | case_recorded |
| regulatory_transition | Recorded approved regulatory transition assessment | case_recorded |
| custody_transfer | Recorded custody state | case_recorded |
| physical_handover | Recorded physical handover | case_recorded |
| digital_data_handover | Registered package + matching recipient receipt/verification | case_recorded |

Rules preserved from the previous engine:

- Recorded `WAIVED`/`NOT_APPLICABLE` remains visible together with the live result (`basis: recorded_approval`).
- Live `FAIL`/`BLOCKED` can never be hidden by a recorded PASS.
- Live `WARNING` cannot be hidden as PASS.
- A recorded manual assessment can fill a live `PENDING` dimension, but it is labeled `basis: recorded_assessment` with `live: 'PENDING'`; it is not presented as a verified live PASS.
- Missing data remains `PENDING`; no rule automatically returns PASS or NOT_APPLICABLE from absent data.

### 5.1 Records completeness

Live derivation requires all of:

- aircraft card with `profileStatus === 'verified'` and confirmed counters (`counterConfirmed === true`, `counterAsOf`, numeric hours and cycles);
- at least one installed component record;
- at least one aircraft task and at least one linked completion or work card;
- AD compliance record when applicable ADs exist.

If any structural source category is missing, the dimension is `PENDING` with the missing list. If structural sources exist but no records audit is recorded, it is `PENDING` ("technical records audit not recorded"). With audit entries:

- any applicable gap -> `FAIL`;
- any missing/incomplete/unverified required category -> `PENDING` with the incomplete list;
- all suggested required categories complete and verified, or explicitly not required with approver confirmation, and structural sources present -> `PASS`.

### 5.2 Physical inspection

- No inspection -> `PENDING` ("No physical inspection recorded").
- Any planned/in-progress inspection -> `PENDING`.
- Completed inspection without a performance date or evidence -> `PENDING`.
- All recorded inspections completed (at least one) with performance date and published evidence -> `PASS`.
- An inspection is a recorded, evidence-backed event; the result is labeled `case_recorded`, not an external system verification.

### 5.3 Regulatory transition

- No recorded assessment -> `PENDING` with explicit detail that no unverified authority rules are hard-coded.
- Assessment missing authority/country, summary, source references, evidence or approver confirmation -> `PENDING`.
- Complete assessment approved by an approver with at least one source reference and published evidence -> `PASS`, labeled `case_recorded`.

### 5.4 Digital data handover

- No package digest -> `PENDING`.
- Package registered but no delivery/receipt record -> `PENDING` ("Package registered; delivery and recipient receipt not recorded").
- Receipt refers to a different package digest -> `PENDING` ("different package version").
- Verification failed -> `FAIL`.
- Delivered but no receipt, or verification not `verified`, or no published evidence -> `PENDING`.
- Recipient receipt confirmed, verification `verified`, matching package digest and published evidence -> `PASS`.

## 6. Inspection and findings workflow

New approved-case actions through `/api/control` (`action: 'case'`, `kind: 'redelivery_case'`, existing `manage_technical` or approver/admin permission, existing etag guard and audit history). All reject when the case stage is `closed`.

| Action | Rules |
| --- | --- |
| `inspection_save` | Create or update an inspection by `id`; requires scope; status in `planned`, `in_progress`, `completed`, `cancelled`; completed requires performance date and published evidence; updates keep prior status/date in history |
| `finding_add` | Classification in `defect`, `observation`, `documentation`, `physical`; severity in `grounding`, `major`, `minor`, `observation`; description required; inspection must exist when linked; **defect classification requires an existing `defect` record ID for the same aircraft**; optional work card and task references |
| `finding_update` | Update corrective action, responsible, due date, linked work card/task, note; setting `rectified` requires a corrective action and published evidence |
| `finding_verify` | Approver authority required; published evidence required; state `verified` or `closed`; `closed` requires prior `verified` and a note; optional reinspection date/by/result/note stored |

Server-side reference checks in `validateTransitionCaseReferences`:

- linked defect must exist and belong to the same aircraft;
- a defect finding cannot be closed while the linked defect record is still `open`/`deferred` (it must be `closed` or `void`);
- linked work card must exist;
- linked task must exist and belong to the same aircraft.

No defect or work-card record is created by findings; existing defect/work-card/task modules remain authoritative. Findings affect readiness: a grounding finding open/rectified makes `open_findings_exceptions` live `FAIL`; other open/rectified findings make it `WARNING`; a live FAIL cannot be hidden by a recorded PASS.

## 7. Technical records audit

Categories: `aircraft_logbooks`, `maintenance_records`, `ad_sb_records`, `component_histories`, `llp_records`, `engine_apu_records`, `modifications_repairs`, `certificates_approvals`, `maintenance_program`, `operational_documents`, `other`.

Suggested required categories by transition type (conditional defaults, not a universal checklist):

| Transition type | Suggested required categories |
| --- | --- |
| Lease Redelivery | logbooks, maintenance, AD/SB, component histories, LLP, engine/APU, modifications/repairs, certificates/approvals, maintenance program |
| Ownership Transfer | logbooks, maintenance, AD/SB, component histories, modifications/repairs, certificates/approvals |
| Operator Transition | logbooks, maintenance, AD/SB, component histories, engine/APU, certificates/approvals, maintenance program, operational/regulatory documents |
| Lessor / Lessee Transition | logbooks, maintenance, AD/SB, component histories, certificates/approvals, maintenance program |
| Other Contractual Transition | logbooks, maintenance, AD/SB, certificates/approvals |

`records_audit_save` behavior:

- One entry per category (upsert); categories must be in the defined vocabulary.
- `applicability`: `required`, `conditional`, `not_required`.
- `state`: `pending`, `complete`, `gap`.
- `complete` requires published evidence and records the verifying actor/time.
- `gap` requires findings or a note describing the deficiency; it produces a live records-completeness `FAIL`.
- `not_required` requires approver authority and a documented reason; stores `confirmedBy`/`confirmedAt`.
- `conditional` entries are ignored for completeness only when no requirement source or reference is recorded; otherwise they are assessed like required entries.
- Missing suggested category entries keep records completeness `PENDING`.

## 8. Readiness snapshots (live vs recorded history)

`readiness_snapshot` action (requires approved case, reason, non-closed):

- The control route computes the live overlay for this action (`needsLive`), so the snapshot records both live and recorded values.
- Snapshot captures `{ id, capturedAt, capturedBy, stage, reason, overall, dimensions[], blockers, pending, warnings }`.
- Each dimension carries `key`, effective `state`, `recorded`, `live`, `derived`, `basis`, `liveBasis`, `applicable`, `detail`, `source` and `sourceRefs` (record IDs with etag/updated/published versions, package digest prefix, evidence version IDs, audit `id@updatedAt`, inspection/finding `id@updatedAt`).
- Snapshots are append-only and capped at 30; existing snapshots are never rewritten when source data changes. A later snapshot after an inspection/finding change leaves earlier snapshots unchanged (tested).
- Portfolio summary exposes `readinessSnapshotCount` and latest snapshot metadata. The read API returns full `readinessSnapshots` inside case data and current live readiness separately.
- `validateRedeliveryCaseData` rejects malformed snapshot shapes, duplicate/unknown dimensions, invalid states and invalid sourceRefs.

## 9. API, permissions and UI

### API

`GET /api/redelivery-cases` now also returns metadata: `inspectionStatuses`, `findingClasses`, `findingSeverities`, `findingStates`, `recordAuditCategories`, `recordAuditApplicabilities`, `recordAuditStates`, `recordsAuditDefaults`, `digitalVerificationStates`. Existing fields remain. Live readiness dimensions include the new applicability/basis/sourceRefs fields.

`POST /api/control` with `kind: 'redelivery_case'`, `action: 'case'` accepts the new case actions listed above. No permission rule was changed:

- read remains existing read/access rules;
- case actions remain `manage_technical` or approver/admin on an approved case;
- approver-only decisions enforced server-side: dimension `WAIVED`/`NOT_APPLICABLE`, `records_audit_save` `not_required`, `finding_verify`, `regulatory_assessment`, reopen;
- `viewer` cannot execute case actions (integration test 403).

### UI (`app/components/RedeliveryCases.tsx`)

All new content is English; no new Arabic operational strings were added.

- Readiness table now shows **Applicable** (with rule reason) and **Basis** columns alongside effective/live/recorded/detail/source.
- New "Technical assessment, inspections and records" panel shows inspections, findings, records audit, regulatory assessment, digital handover and readiness snapshot history with actual persisted counts.
- New action tabs: Inspection, Add finding, Rectify / verify finding, Records audit, Regulatory transition, Digital receipt, Readiness snapshot. New forms are English-only and disable approver-only submissions for users without approval permission (server also enforces).
- Existing dimension form notes that approver authority is required for a waiver or not-applicable decision and disables submission for non-approvers in those states.
- All existing tabs, forms and contract governance UI remain.

## 10. Files changed

| File | Change |
| --- | --- |
| `lib/redelivery-case-model.ts` | Inspection/finding/audit/digital vocabularies, records audit defaults, `dimensionApplicability`, `recordsAuditRequirements` |
| `lib/redelivery-case.ts` | Extended data fields/validation, approver-confirmed N/A, inspection/findings/records audit/regulatory/digital/snapshot actions, finding reference validation, summary counts |
| `lib/redelivery-readiness.ts` | Four new live derivations, updated open-findings rule, applicability/basis/sourceRefs in all 18 dimensions |
| `lib/backup-format.ts` | Backup validation references for finding defect/work card/task links |
| `app/api/control/route.ts` | Live overlay for `readiness_snapshot`; post-action finding reference validation |
| `app/api/redelivery-cases/route.ts` | Assessment metadata in read model |
| `app/components/RedeliveryCases.tsx` | English technical assessment panel/forms, readiness columns, approver UI guards |
| `tests/redelivery-readiness.test.mjs` | Updated legacy expectations for new records-completeness derivation and recorded basis |
| `tests/transition-phase2.test.mjs` | New unit tests (99 checks) |
| `tests/transition-phase2.integration.mjs` | New API/SQLite integration tests (44 checks) |
| `docs/AIRCRAFT_TRANSITION_MANAGEMENT_PHASE2.md` | This report |

No database schema or migration file changed. No permission or approval rule changed. No commit, push, merge or deploy was performed.

## 11. Verification executed

Runtime note: `node` reports Bun v1.4.2; commands ran from the repository root on Windows Git Bash.

| Check | Command | Actual result |
| --- | --- | --- |
| TypeScript | `node ./node_modules/typescript/bin/tsc --noEmit` | exit 0 |
| Production build | `node scripts/run-framework.mjs build` | exit 0, Build complete |
| New Phase 2 unit tests | `node tests/transition-phase2.test.mjs` | 99 checks passed, exit 0 |
| New Phase 2 integration tests | `node tests/transition-phase2.integration.mjs` | 44 checks passed, exit 0 |
| Updated readiness tests | `node tests/redelivery-readiness.test.mjs` | 16 checks passed, exit 0 |
| Legacy case unit tests | `node tests/redelivery-case.test.mjs` | 22 checks passed, exit 0 |
| Legacy case integration | `node tests/redelivery-case.integration.mjs` | 76 checks passed, exit 0 |
| Phase 1 unit tests | `node tests/transition-case-phase1.test.mjs` | 46 checks passed, exit 0 |
| Phase 1 integration tests | `node tests/transition-case-phase1.integration.mjs` | 36 checks passed, exit 0 |
| Backup validator tests | `node tests/backup-validator-compliance.test.mjs` | 7 checks passed, exit 0 |
| Contract amendment tests | `node tests/contract-amendment.test.mjs` | 7 checks passed, exit 0 |
| Contractual condition tests | `node tests/contractual-condition.test.mjs` | 7 checks passed, exit 0 |
| Existing UI integration | `node tests/redelivery-case-ui.integration.mjs` | **Failed to start, exit 1**: `TypeError: undiciInterceptors.decompress is not a function` inside JSDOM (`jsdom/lib/api.js`). Same environment failure as Gate 0 and Gate 1; not caused by Phase 2 and not fixed or hidden. |
| Browser acceptance | Not executed | No browser run was performed. All new Phase 2 UI is **not visually verified**. |

## 12. Requirements traceability update

| ID | Phase 2 status | Evidence / remaining work |
| --- | --- | --- |
| TR-01 | Phase 1 complete | Unchanged; model/API/tests green |
| TR-02 | Phase 1 complete | Unchanged; conditional lease rules green |
| TR-03 | Phase 1 complete | Extended with Phase 2 fields; unit validation tests |
| TR-04 | Phase 1 code, not browser-verified | JSDOM test still blocked before start |
| TR-05 | Phase 1 complete | Unchanged |
| TR-06 | Preserved | No migration; legacy rows validate; new fields optional; backup validation extended |
| TR-07 | Maintained | Source map in Section 3; derivations consume existing modules only |
| TR-08 | Implemented (Phase 2) | Applicability in `dimensionApplicability`; approver-confirmed N/A and waiver; unit + integration tests; readiness table shows applicability |
| TR-09 | Implemented (Phase 2) | Append-only snapshots with capturedAt/by/stage/reason, live+recorded values, basis, sourceRefs with versions; unchanged old snapshot proven by test |
| TR-10 | Implemented (Phase 2) | Four new derivations (records completeness, physical inspection, regulatory transition, digital handover); missing data stays PENDING; tests |
| TR-11 | Implemented (Phase 2) | Inspection/findings actions; existing defect/work card/task references; approver verification/closure; defect closure dependency; no duplicate defect test |
| TR-12 | Implemented (Phase 2) | Records audit framework with categories, conditional defaults, evidence, verification, gaps, approver not-required; unit tests + integration action |
| TR-13 | Phase 1 partial; Phase 3 remaining | Non-lease scope retained; full contract version binding across types remains Phase 3 |
| TR-14 | Phase 2 partial | Party roles retained; assignments/responsibilities remain Phase 3 |
| TR-15 | Phase 3 | Not changed |
| TR-16 | Phase 3 | Not changed |
| TR-17 | Phase 3 | Not changed; handover remains recorded case event |
| TR-18 | Phase 2 partial; Phase 3 remaining | Digital receipt tied to package digest and verified evidence; full file manifest/SHA-256 per file/receipt/version history remains Phase 3 |
| TR-19 | Phase 2 partial; Phase 3 remaining | Regulatory transition assessment requires source references + approver + evidence; no regulatory rules hard-coded; external sources still unverified |
| TR-20 | Phase 2 partial; Phase 3 remaining | Lessor acceptance unchanged; applicability marks it not applicable for non-lease; generalized receiving-party acceptance remains Phase 3 |
| TR-21 | Phase 3 | Not changed |
| TR-22 | Phase 4 | Not changed |
| TR-23 | Phase 4 | Not changed |
| TR-24 | Partial; Phase 4 security review | No permission changes; new actions server-authorized; full security review remains Phase 4 |
| TR-25 | Enhanced (Phase 2) | Previous dimension state/evidence retained in history; finding reference checks; snapshot source versions; existing atomic commit/etag/audit retained |
| TR-26 | Preserved | No migration; backup validation covers new finding links and fields; legacy backup rows accepted |
| TR-27 | Phase 2 implemented, UI test blocked | Unit, integration, typecheck, build and backup tests executed; UI integration could not start and browser test not run |
| TR-28 | Updated for Phase 2 | This report + Phase 1 + Gate 0 reports |
| TR-29 | Implemented for new/modified UI | New labels/forms are English literals; no new Arabic operational UI content |
| TR-30 | Preserved | No duplicate authoritative source; no permission weakening; existing data and history untouched |

## 13. Known limitations and open issues

1. **UI is not browser-verified.** The existing JSDOM UI integration test still fails to start with `undiciInterceptors.decompress is not a function`. New forms/panel compile, typecheck and build, but were not rendered in a browser.
2. **Regulatory sources are unverified.** External web research remains unavailable. The system records source-referenced, approver-confirmed assessments; it does not hard-code any authority requirement.
3. **Digital handover is a receipt record, not a full manifest.** Phase 3 will add the file manifest, per-file SHA-256, package version history, independent verification and transfer/re-transfer handling. Current implementation checks only the package digest and recorded receipt evidence.
4. **Records audit categories are internal workflow defaults.** They are conditional suggestions per transition type, not a statement of regulatory or contractual obligation; users must record the requirement source and can mark a category not required only with approver confirmation and a reason.
5. **Snapshot tamper detection is structural.** Validation rejects malformed or invalid-state snapshots and snapshots are append-only through actions; a valid-state value changed directly in the stored JSON is not cryptographically detected at record level. Whole-backup signatures and audit history remain the integrity controls; full integrity/security review is Phase 4.
6. **Inspection records are case-level.** They store inspection events, findings and references to existing defects/work cards/tasks. They do not replace the existing defect or work-card modules and do not create work orders.
7. **Snapshots are capped at 30 per case; inspections at 60; findings at 200; audit entries at 40 categories.** Limits are enforced in actions and validation; older snapshots are never dropped automatically.
8. **Stage waivers and closure exceptions:** waivers for dimensions are approver-gated; closure exceptions already required approver approval in the existing workflow. No new closure/reopen criteria were added in Phase 2 (Phase 4 scope). `finalClosure` remains false.
9. **No commit/push/merge/deploy** for Phase 2; the working tree remains uncommitted on `feat/aircraft-transition-phase1`, and `main` is unchanged.

## 14. Gate 2 approval request

Phase 2 is ready for Gate 2 review. Please review this report and the working tree on `feat/aircraft-transition-phase1`. Do not start Phase 3 until you explicitly approve Gate 2. Approval of Phase 2 does not authorize merging into `main`, deploying or releasing.
