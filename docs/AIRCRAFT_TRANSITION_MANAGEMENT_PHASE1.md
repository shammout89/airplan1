# Aircraft Transition Management — Phase 1 Implementation Report (Gate 1)

Date: 2026-12-30
Branch: `feat/aircraft-transition-phase1`
Base: `main` at `2e72b7551a0cf76c8d643ae19b85d45fc4d2050f`
Status: Phase 1 implementation complete for review. **Gate 1 approval is required before Phase 2.**
Gate 0 reference: `docs/AIRCRAFT_TRANSITION_MANAGEMENT_GATE0_REPORT.md`

Owner decisions applied in this phase (from Gate 0 approval):

- Keep the internal controlled kind `redelivery_case`; product, UI and read API are named **Aircraft Transition Management**.
- Legacy `aircraft_transfer` is unconfirmed on read and must be confirmed at first edit as `ownership_transfer` or `operator_transition`.
- N/A dimensions, stage waivers and closure exceptions require approver confirmation (implemented in later phases where those workflows exist; Phase 1 does not add any automatic N/A or waiver behavior).
- No work started on regulatory rule content while external research remains unavailable.

## 1. Implemented scope

Phase 1 delivers the unified transition case model, conditional validation for all five transition types, party and aircraft snapshot capture, active-transition conflict control, the English case-creation and approval UI, read-model metadata, readiness compatibility for non-lease cases, and backup compatibility. No database migration was added; the model is additive JSON inside the existing controlled record storage.

## 2. Unified transition model

Defined in `lib/redelivery-case-model.ts`:

| Transition type | Label | Lease contract | Case subtype (`caseType`) |
| --- | --- | --- | --- |
| `lease_redelivery` | Lease Redelivery | Required, approved | `end_of_lease`, `early_termination`, `extension_redelivery` |
| `ownership_transfer` | Ownership Transfer | Not required | `aircraft_transfer` |
| `operator_transition` | Operator Transition | Not required | `lessee_change` |
| `lessor_lessee_transition` | Lessor / Lessee Transition | Required, approved | `lessor_change`, `lessee_change` |
| `other_contractual_transition` | Other Contractual Transition | Not required | `other` |

Legacy mapping for existing rows on read/edit:

- `end_of_lease`, `early_termination`, `extension_redelivery` → `lease_redelivery`
- `lessor_change`, `lessee_change` → `lessor_lessee_transition`
- `other` → `other_contractual_transition`
- `aircraft_transfer` → unconfirmed until the user selects `ownership_transfer` or `operator_transition` at first edit. On creation, an `aircraft_transfer` case without a transition type is rejected with: `حدد نوع الانتقال (نقل الملكية أو انتقال المشغّل) لحالة النقل الجوي`.

Stored compatibility fields on the case data (`RedeliveryCaseData`):

- `schemaVersion: 2` on new writes; absent on legacy rows.
- `transitionType` — resolved type. Legacy unconfirmed rows stay without a type and are marked `legacy_unconfirmed` in the read summary.
- `aircraftSnapshot` — `{ registration, msn, model, owner, operator, authority, registrationCountry }` captured at creation and preserved on edit; it is a snapshot, not a second aircraft master.
- `parties` — normalized list of `{ role, organization, representative, note }` using the approved role vocabulary (`owner`, `operator`, `lessor`, `lessee`, `receiving_owner`, `receiving_operator`, `camo`, `amo`, `authority`, `finance`, `legal`, `other`).
- `contractScope` — normalized list of `{ kind, reference, description }` for contract scope outside a lease; `kind` is validated against `lease`, `sale`, `operator_agreement`, `transition_agreement`, `other`.
- `relatedCaseIds` — IDs of active transition cases for the same aircraft that this case is linked to.
- `concurrentJustification` — recorded reason when a case is created while another active transition exists for the same aircraft.

## 3. Conditional validation rules

Implemented in `normalizeRedeliveryCase` and `validateRedeliveryCaseData` (`lib/redelivery-case.ts`):

- **Lease-based types** (`lease_redelivery`, `lessor_lessee_transition`): require an approved `lease_contract` that belongs to the same aircraft. A draft or missing contract is rejected; existing Arabic validation messages are preserved.
- **Ownership transfer**: requires a `receiving_owner` party and a current owner. The current owner may come from the party list or from the authoritative aircraft card (`aircraftSnapshot.owner`). No lease contract is required.
- **Operator transition**: requires a `receiving_operator` party and a current operator, from the party list or the aircraft card. No lease contract is required.
- **Lessor / Lessee transition**: requires an approved lease contract and a lessee (provided or derived from the contract/party list).
- **Other contractual transition**: requires at least one `contractScope` entry with a valid kind and reference. No lease contract is required.
- **Case type consistency**: for a new case, the supplied `caseType` must match the transition type. Legacy rows keep their stored `caseType`.
- **Contract / aircraft freeze**: after creation, changing `aircraftId` or `contractId` is rejected with the existing freeze message.
- **Non-lease dates**: original contractual return date falls back to the effective transition date when no lease contract exists.
- **Aircraft reference**: the aircraft must exist and be verified, using the existing aircraft master lookup.

Parties from the authoritative aircraft card are added automatically for ownership and operator transitions when missing from the supplied party list. For non-lease transitions, no lessor party is synthesized.

## 4. Transition identity and conflict management

Implemented in `normalizeRedeliveryCase` for new cases only:

- Any other case for the same aircraft whose stage is not `closed` and whose state is not `rejected` is treated as an active transition.
- A new case for that aircraft is rejected with `... حالة انتقال نشطة أخرى ...` unless `relatedCaseId` names one of the active cases and `concurrentJustification` has at least 3 characters.
- Accepted links are stored as `relatedCaseIds` (deduplicated, existing IDs only) and the justification is stored on the case.
- Historical cases are not deleted or rewritten. Sequential transitions are allowed once the previous case is closed.
- The justification is recorded on the case; approval happens through the existing case submit/review/approve workflow.

## 5. Readiness compatibility

`lib/redelivery-readiness.ts` still returns all 18 dimensions and the existing recorded/live readiness structure.

- For lease-based transitions (or legacy rows without a transition type that have a `contractId`), contractual compliance behaves as before: missing/draft/changed contract fails; accrual forecast is required.
- For non-lease transitions without a lease contract, `contractual_compliance` live state is `PENDING` with detail `No lease contract; contractual scope is recorded separately` instead of `FAIL`. Missing information is never turned into PASS or N/A.
- Reserve reconciliation remains `PENDING` when there is no lease accrual.
- Type-specific applicability of the 18 dimensions and approval of N/A is Phase 2 scope.

## 6. API and UI

### Read API (`GET /api/redelivery-cases`)

- Response now also returns `transitionTypes`, `partyRoles`, `contractScopeKinds`.
- Aircraft list items now also include `model`, `owner`, `operator`, `authority`, `registrationCountry` from the authoritative aircraft record.
- Case summaries include `transitionType`, `legacyTransitionUnconfirmed`, and `parties`.
- Existing fields and permissions are unchanged.

### UI (`app/components/RedeliveryCases.tsx`)

- Module heading, nav label and description renamed to **Aircraft Transition Management** in English (`rdc.title` no longer says Redelivery Cases). Arabic nav label updated to `إدارة انتقال الطائرات`.
- Added **New transition case** panel for users with `manage_technical`:
  - Transition type selector; fields are shown conditionally by type.
  - Aircraft selector using existing aircraft names/MSN.
  - Lease contract selector: required (approved contracts only) for lease-based types; optional/none for non-lease types.
  - Lease subtype selector for lease-based types.
  - Date, manager, location, lessee for lease types; receiving owner/operator and current owner/operator prefilled from the aircraft card for ownership/operator transitions; counterparty, scope kind, scope reference and description for other contractual transitions.
  - Active-conflict warning with required related case and justification.
  - Published evidence selector, required for later approval.
  - Saves through existing `POST /api/control` with `{ action: 'save', kind: 'redelivery_case', data }`; on success reloads the new case.
- Case header shows the transition type label (or the legacy subtype), and shows a legacy-unconfirmed hint for old `aircraft_transfer` rows.
- Added **Submit for review**, **Review** and **Approve** buttons for the selected case, calling the existing control workflow with the case etag. Permissions are the existing `canSave`, `canReview`, `canApprove` checks.
- No new Arabic UI content was added; all new labels and hints are English literals. Existing Arabic i18n entries remain for existing screens.

## 7. Backup and compatibility

- `lib/backup-format.ts`: for `redelivery_case`, the `contractId` reference is checked only when non-empty, so non-lease cases restore and validate correctly.
- Old backup rows remain valid: `validateRedeliveryCaseData` accepts legacy rows with no `transitionType` and legacy `caseType` values.
- No migration, no batch rewrite, no deletion, no state/approval/evidence/package/handover history change.
- Existing case IDs, codes, approvals, evidence references, readiness data, signatures and audit entries are untouched.

## 8. Files changed

| File | Change |
| --- | --- |
| `lib/redelivery-case-model.ts` | Transition vocabulary, legacy mapping, party roles, contract scope kinds |
| `lib/redelivery-case.ts` | Extended data shape, conditional normalization/validation, snapshot, parties, scope, conflict rule, summary |
| `lib/redelivery-readiness.ts` | Non-lease contractual compliance is PENDING, not FAIL |
| `lib/backup-format.ts` | Contract reference optional for non-lease cases |
| `app/api/redelivery-cases/route.ts` | Transition metadata and aircraft fields in read model |
| `app/components/RedeliveryCases.tsx` | English case creation, workflow buttons, transition display, module rename |
| `lib/i18n.ts` | English module title/nav/description renamed |
| `app/shared-constants.ts` | Arabic nav label updated |
| `tests/transition-case-phase1.test.mjs` | New unit tests (46 checks) |
| `tests/transition-case-phase1.integration.mjs` | New API/SQLite integration tests (36 checks) |
| `tests/redelivery-case-ui.integration.mjs` | Updated English module name expectations |
| `docs/AIRCRAFT_TRANSITION_MANAGEMENT_GATE0_REPORT.md` | Gate 0 report (prior, on branch) |
| `docs/AIRCRAFT_TRANSITION_MANAGEMENT_PHASE1.md` | This report |

No database schema/migration file was changed. No permission or approval rule was changed. No commit, push, merge or deploy was performed.

## 9. Verification executed

Runtime note: `node` in this environment reports Bun v1.4.2; commands ran from the repository root on Windows Git Bash.

| Check | Command | Actual result |
| --- | --- | --- |
| TypeScript | `node ./node_modules/typescript/bin/tsc --noEmit` | exit 0 |
| Production build | `node scripts/run-framework.mjs build` | exit 0, build complete |
| New unit tests | `node tests/transition-case-phase1.test.mjs` | 46 checks passed, exit 0 |
| New integration tests | `node tests/transition-case-phase1.integration.mjs` | 36 checks passed, exit 0 |
| Legacy case unit tests | `node tests/redelivery-case.test.mjs` | 22 checks passed, exit 0 |
| Legacy readiness tests | `node tests/redelivery-readiness.test.mjs` | 16 checks passed, exit 0 |
| Legacy case integration | `node tests/redelivery-case.integration.mjs` | 76 checks passed, exit 0 |
| Contract amendment tests | `node tests/contract-amendment.test.mjs` | 7 checks passed, exit 0 |
| Contractual condition tests | `node tests/contractual-condition.test.mjs` | 7 checks passed, exit 0 |
| Backup validator tests | `node tests/backup-validator-compliance.test.mjs` | 7 checks passed, exit 0 |
| Existing UI integration | `node tests/redelivery-case-ui.integration.mjs` | **Failed to start, exit 1**: `TypeError: undiciInterceptors.decompress is not a function` inside JSDOM (`jsdom/lib/api.js`). Same environment failure as Gate 0 baseline; not caused by this change and not fixed or hidden. |
| Browser acceptance | Not executed | No browser run was performed. The new UI is **not visually verified**. |

## 10. Requirements traceability update

| ID | Phase 1 status | Evidence / remaining work |
| --- | --- | --- |
| TR-01 | Implemented for model/API/UI creation | Unit + integration tests cover all five types; browser UI check outstanding due JSDOM environment failure |
| TR-02 | Implemented | Unit + integration tests show lease required only for lease-based types; ownership/operator/other pass without lease |
| TR-03 | Implemented | Unified fields, snapshot, parties, scope; unit tests and backup validator |
| TR-04 | Implemented in code; not browser-verified | Creation panel with conditional fields; JSDOM test blocked before start |
| TR-05 | Implemented for new cases | Unit + integration conflict/link tests; existing case approval path used |
| TR-06 | Preserved | Legacy mapping tests; no migration; old backup validation remains compatible; `aircraft_transfer` requires confirmation at edit |
| TR-07 | Maintained | Only references aircraft/lease records; snapshot is display context, not an authority |
| TR-08 | Phase 2 | Not changed; 18 dimensions remain fixed |
| TR-09 | Phase 2 | Not changed |
| TR-10 | Phase 2 | Not changed |
| TR-11 | Phase 2 | Not changed |
| TR-12 | Phase 2 | Not changed |
| TR-13 | Phase 1 partial | Non-lease documented scope added; contract versioning/amendments across types remains Phase 3 |
| TR-14 | Phase 1 partial | Party roles, validation, storage and derived aircraft parties; assignments/responsibilities remain Phase 3 |
| TR-15 | Phase 3 | Not changed |
| TR-16 | Phase 3 | Not changed |
| TR-17 | Phase 3 | Not changed |
| TR-18 | Phase 3 | Not changed |
| TR-19 | Phase 2-3 | Not changed; external research still unavailable, no regulatory rules hard-coded |
| TR-20 | Phase 2-3 | Not changed |
| TR-21 | Phase 3 | Not changed |
| TR-22 | Phase 4 | Not changed |
| TR-23 | Phase 4 | Not changed |
| TR-24 | Partial | No permission changes; full security review remains Phase 4 |
| TR-25 | Partial | Existing guarded commit/audit/etag flow retained; justification and creation are audited by existing control audit |
| TR-26 | Preserved | No schema migration; backup `contractId` reference made conditional; legacy rows valid |
| TR-27 | Phase 1 implemented, UI test blocked | Unit, integration, typecheck, build and backup tests executed; UI integration could not start and browser test not run |
| TR-28 | Updated for Phase 1 | This report plus Gate 0 report |
| TR-29 | Implemented for new/modified UI | New labels are English literals; module English title/nav updated |
| TR-30 | Preserved | No new authoritative source; no permission weakening; existing data and history untouched |

## 11. Known limitations and open issues

1. **UI not visually or browser-verified.** The existing JSDOM UI integration test fails to start in this environment with `undiciInterceptors.decompress is not a function`. The updated test expectation and new UI code are not executed. Browser acceptance is required before the UI can be called verified.
2. **Legacy `aircraft_transfer` rows** remain readable with a `legacy_unconfirmed` summary flag; no batch conversion was performed. Confirmation happens when a user edits/saves the case with an explicit transition type.
3. **No transition-type-specific readiness applicability yet.** All 18 dimensions remain; Phase 2 will define applicability, justified N/A with approver confirmation, live/recorded separation and missing-data rules.
4. **No non-lease contract record type.** Non-lease scope uses `contractScope` entries plus the existing evidence/document module. A structured `transition_contract` controlled kind remains a decision for Phase 3 if needed.
5. **Regulatory content is not implemented.** External research sources are still unverified; no regulatory checklist was hard-coded.
6. **Conflict justification approval:** the justification is stored on the case and approved through normal case approval. No separate justification approval record or notification exists yet (notifications are Phase 3).
7. **Closing/reopening, financial settlement, custody, handover, digital package manifest and reports** remain for Phases 2–4; `finalClosure` remains false.
8. **No commit/push** has been made for Phase 1; the branch is uncommitted and `main` is unchanged.

## 12. Gate 1 approval request

Phase 1 is ready for Gate 1 review. Please review this report and the working tree on `feat/aircraft-transition-phase1`. Do not start Phase 2 until you explicitly approve Gate 1. Approval of Phase 1 does not authorize merging into `main`, deploying, or releasing.
