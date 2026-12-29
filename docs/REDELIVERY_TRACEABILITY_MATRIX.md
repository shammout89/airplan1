# Aircraft Redelivery Management — Gap Assessment and Traceability Matrix

Date: 2026-12-29
Scope: Unified Supplemental Master Development Prompt (sections 1–45) and the original
Master Development Prompt scenarios. Based on inspection of the current repository
(0.72.0 line, commit `fc3ad64` plus working-tree changes dated 2026-12-29).

Status legend:
- **Implemented (verified)** — code, validation, permissions, API and automated tests exist and pass.
- **Partial** — part of the requirement exists; the rest is listed in the note.
- **Not implemented** — no code exists.
- **Reused** — requirement is met by an existing AeroPlan module without duplicate code.

## Existing AeroPlan modules reused as authoritative sources

| Module | Used for | Location |
| --- | --- | --- |
| Lease contracts (`lease_contract`) | Contract, lessor, accrual start, redelivery date, reference, approved version (etag) | `lib/lease.ts`, `/api/leasing`, `/api/control` |
| Maintenance reserve settlements (`lease_settlement`) | Reserve claims, credits, disputes | `lib/lease-settlement.ts`, `/api/leasing` |
| Lease invoices (`lease_invoice`) | Rent billing and payments | `lib/lease-billing.ts` |
| Component reserves (`component_reserve`) | Engine/APU/gear reserve limits | `lib/component-reserve.ts` |
| Redelivery settlement (`redelivery_settlement`) | Compensation, deductions, credits, net | `lib/redelivery-settlement.ts` |
| Return-to-Lessor package | AD compliance, component life, MR accrual, published evidence, digest, HMAC signature | `lib/return-package.ts`, `/api/return-package` |
| Lessor portal tokens | Read-only external package access | `/api/lessor-portal`, `app/lessor-portal` |
| Aircraft, components, AD/SB, flights, defects | Counters, configuration, compliance, life | existing modules |
| Controlled records + approvals | Three-step approval, return, reject, audit trail, published evidence | `/api/control`, `lib/controlled.ts`, `lib/domain.ts` |
| Documents and evidence versions | Versioning, publish, digest, links | `document_versions`, `publishedEvidence` |
| Backup validation | Snapshot restore validation | `lib/backup-format.ts` |

## Supplemental requirement matrix

| ID | Requirement (section) | Status | Implementation / evidence | Gap and next step |
| --- | --- | --- | --- | --- |
| S-01 | Preserve started work, no restart (§1) | Implemented | Existing 0.72.0 modules untouched; new kind added beside them | — |
| S-02 | Gap assessment and traceability (§2) | Partial | This document | Needs owner review and per-requirement sign-off |
| S-03 | Redelivery case types and lifecycle (§3) | Partial | `lib/redelivery_case` controlled kind with 7 case types, aircraft+MSN source, lessor/lessee, contract reference+etag, effective dates, location, case manager, responsibilities, milestones; separate cases never overwrite each other (`tests/redelivery-case.*`); Redelivery Cases tab under Fleet shows case identity and stage (`tests/redelivery-case-ui.integration.mjs`) | Contract amendments/versions, case manager assignment workflow, case creation UI |
| S-04 | 17-stage lifecycle state machine (§4) | Partial | `redeliveryStages`, `advanceBlocker`, `applyRedeliveryCaseAction` (advance, return_for_correction, reopen); separate lessor acceptance, custody, handover, financial fields; explicit guards; append-only history; no circular readiness/acceptance dependency; UI actions for advance, correction, dimension recording, package registration, condition resolution, lessor decision, handover, financial, custody, exceptions and reopen with evidence selection and approver-only reopen (`tests/redelivery-case-ui.integration.mjs` 61 checks) | Configurable rules per contract; authorized-action matrix per role beyond manage_technical/approver; notifications; case creation UI |
| S-05 | Return conditions baseline comparison (§5) | Not implemented | — | Needs contract baseline/return condition dataset linked to aircraft configuration and components |
| S-06 | Contract and amendment version control (§6) | Implemented (domain/API) | Controlled `contract_amendment` kind with type, version, base contract etag, previous amendment chain, effective/signed dates, title, summary, clause versions and approval workflow; `/api/redelivery-cases` exposes amendments; backup validation added | UI for amendment authoring/approval and timeline still pending |
| S-07 | Contractual conditions matrix (§7) | Implemented (domain/API) | Controlled `contractual_condition` kind with clause, threshold, unit, comparator, category, evidence requirement, waiver reason, supersession, approval workflow and matrix summary; `/api/redelivery-cases` exposes conditions; backup validation added | UI matrix display and live numeric comparison still pending |
| S-08 | Asset-level redelivery management (§8) | Partial | Existing component/return-package life data in `lib/return-package.ts`; live overlay now separates airframe, engine/APU (linked by `component_reserve`), and landing-gear/LLP components (`lib/redelivery-readiness.ts`) | Per-asset findings, hard-time positions and contractual limits per asset; UI |
| S-09 | Custody, possession, risk, insurance (§9) | Partial | Separate `custody.state` (with_lessee / transfer_pending / transferred) with date and published evidence; independent from lessor acceptance (tested) | Insurance fields, location history, damage/claim links; UI |
| S-10 | Maintenance during preparation (§10) | Not implemented | — | Data-change detection, stale assessment flags, reassessment records |
| S-11 | Maintenance forecasting at return date (§11) | Partial | Existing planning forecast (`forecastOne`) and lease return-limit forecast; live overlay marks open tasks due now (FAIL), forecast before redelivery (WARNING) and unknown forecast (PENDING) | Case-level forecast list with assessment date, assumptions and data-quality status |
| S-12 | Maintenance programme bridging (§12) | Not implemented | — | Programme comparison and authorized equivalency review |
| S-13 | Physical and technical inspection (§13) | Partial (reused) | Existing `damage_finding`, `defect`, inspection modules | Case inspection sessions, checklists, findings, photos, closure approval |
| S-14 | Technical records and traceability audit (§14) | Partial | `evidence_verification` live dimension counts published evidence versions linked through the aircraft (`lib/redelivery-readiness.ts`) | Completeness/traceability audit of records (sign-offs, counters, task history), `records_completeness` still manual |
| S-15 | Advanced document and evidence management (§15) | Partial (reused) | Published evidence versions with digest, links, snapshot; case PASS/WAIVED require published evidence | Review/verification workflow per requirement, waivers as records, duplicate detection |
| S-16 | Financial and commercial reconciliation (§16) | Partial | `financial.state` (pending/reconciled/settled/disputed) + `outstanding` (missing value refused, never zero) + evidence; existing reserve/settlement/invoice modules | Entitled/claimed/approved/paid/disputed split, currencies, source transaction traceability |
| S-17 | Redelivery cost forecast and budget (§17) | Not implemented | — | Cost lines, budget, forecast at completion, variance |
| S-18 | Materials, tools, GSE, inventory (§18) | Partial (reused) | Existing inventory, stock lots, pools, component modules | Case equipment list with expected/actual and missing items |
| S-19 | Operational transition and ferry flight (§19) | Not implemented | — | Ferry permit/flight records; must not represent authority approval |
| S-20 | Open work orders and commitments (§20) | Partial (reused) | Existing repair orders, component reserves, open defects | Case disposition per commitment (complete/transfer/cancel/settle/accept) |
| S-21 | Warranty and claim transfer (§21) | Not implemented | — | Warranty register and transfer decisions |
| S-22 | Legal, regulatory, commercial document control (§22) | Partial (reused) | Document categories exist | Redelivery-specific required document sets and classification |
| S-23 | Deregistration, export, registration transition (§23) | Not implemented | — | Conditional per-jurisdiction requirement records; no hard-coded rules |
| S-24 | Data, software and digital asset handover (§24) | Partial | `digital_data_handover` readiness dimension only | Export manifest with hash, recipient, verification and acceptance |
| S-25 | Environmental and hazardous materials (§25) | Not implemented | — | Configurable requirement records with source |
| S-26 | Physical handover (§26) | Partial | `handover` record: date, location, hours, cycles, fuel, lessor/lessee representatives, note, published evidence; completing it is required before the physical_handover stage (tested) | Checklist, keys/equipment/docs, witnesses, signatures, PDF evidence |
| S-27 | Waivers, exceptions and disputes (§27) | Partial | `exceptions` list with clause reference, description, reason, responsible, due date, open/approved/rejected/closed decisions; approval requires approver role + note + published evidence; open exceptions block closure and handover preparation (tested) | Risk assessment fields, rejection history |
| S-28 | Lessor and lessee correspondence (§28) | Not implemented | — | Linked correspondence register; no email connector configured |
| S-29 | Multi-aircraft portfolio planning (§29) | Partial | `/api/redelivery-cases` returns scoped portfolio with stage, readiness, lessor/custody/handover/financial states and case detail data; Redelivery Cases tab lists and selects cases under Fleet | Parent transition programme, resource conflicts, management reporting |
| S-30 | Historical snapshots and as-of evaluation (§30) | Partial | Append-only case history; closure preserved on reopen (`details.previousClosure`); immutable approved records | Point-in-time snapshots of counters/config/evidence/financials |
| S-31 | Data quality, reconciliation, source confidence (§31) | Partial | Case stores contract etag, evidence digests and snapshot; missing financial value refused | Source/freshness/conflict model and reconciliation workflow |
| S-32 | Lessor acceptance rules and disputes (§32) | Partial | `lessorAcceptance` states not_submitted/under_review/accepted/conditionally_accepted/rejected; conditional acceptance requires conditions and blocks handover until resolved; rejection blocks handover; final acceptance can be recorded after conditions; decision needs published evidence (tested) | Contract-specific acceptance definitions, silence rule, dispute escalation |
| S-33 | Readiness engine (§33) | Partial | `redeliveryReadiness` (18 explicit dimensions, missing = PENDING, FAIL/BLOCKED dominate, gate blocks preparation/closure) plus `deriveLiveReadiness` in `lib/redelivery-readiness.ts`: derives regulatory compliance (AD), contractual compliance (contract lock/etag + return limits), airframe/engine-APU/gear-LLP/component status, published evidence, reserve reconciliation, forecast tasks, and the case's lessor/custody/handover/financial/exception records. A live FAIL/BLOCKED cannot be hidden by recorded PASS; WAIVED/NOT_APPLICABLE stay visible with the live result; recorded PENDING/UNDER_REVIEW no longer hide a live WARNING; live PASS is authoritative unless a stricter recorded finding exists. Components with `no_limits` status derive WARNING; `evidence_verification` passes only for published versions linked to the aircraft by an approved/active document's active links. Overlay is returned per case by `/api/redelivery-cases`, and the Redelivery Cases tab shows recorded/live badges, blockers and all 18 dimension rows with effective/live/recorded states, detail and source. Case actions compute the same overlay from the domain context and gate package registration, physical handover, entry to package preparation and closure: a live FAIL/BLOCKED is refused even when all recorded dimensions are PASS; derivation failure fails closed (`tests/redelivery-readiness.test.mjs` 16 checks; integration 76 checks including closure refusal with overdue AD and expired component; UI 61 checks including dimension recording, package registration, condition resolution, reopen and package state) | `records_completeness`, `physical_inspection`, `regulatory_transition` and `digital_data_handover` have no live rule yet (recorded assessment only) |
| S-34 | Planning, milestones, responsibilities (§34) | Partial | `responsibilities` and `milestones` stored on case with date validation | Milestone templates, dependencies, notifications, escalation |
| S-35 | Reporting and analytics (§35) | Partial (reused) | Return-to-Lessor package (JSON/CSV), lease portfolio, ERP export | Case reports (matrix, inspection, records, financial, handover, statement) |
| S-36 | Multi-party collaboration and separation of duties (§36) | Partial | Approval workflow on case creation (planner/reviewer/approver); case actions: manage_technical or approver; waivers/reopen require approver; viewer refused; scope enforced by aircraft | Department roles, external lessor/lessee workflow |
| S-37 | Integration with existing modules (§37) | Partial | Case references live aircraft record, approved lease contract, published evidence through `newDependencies`/`publishedEvidence`; commitDomain guards re-check sources; `deriveLiveReadiness` reads AD directives/compliance, components, component reserves, lease contracts/settlements, forecast tasks, documents/versions and flights from the domain context | Physical inspection findings, work cards/defects disposition and digital handover manifest links |
| S-38 | Data, access and handover security (§38) | Partial | Scoped aircraft checks, published evidence only, permissions, approval audit trail | Formal security review of new endpoints/actions; external portal scope review |
| S-39 | Retention, archiving, long-term auditability (§39) | Not implemented | — | Archive, legal hold, retention policy, disposal |
| S-40 | Expanded end-to-end test scenarios (§40) | Partial | Persistent tests added: `tests/redelivery-case.test.mjs` (22 checks: P, Q, X, Y plus lifecycle, rejection, correction, validation); `tests/redelivery-case.integration.mjs` (76 checks: API, approval, permissions, evidence, full lifecycle, reopen, portfolio with case detail/liveReadiness, package/handover/closure live gate, closure refused with overdue AD or expired component despite recorded PASS); `tests/redelivery-readiness.test.mjs` (16 checks: live derivation, no PASS from missing data, live FAIL over recorded PASS, waiver visibility, contract return-limit due warning, contract etag drift, recorded PENDING/UNDER_REVIEW not hiding live WARNING, no_limits WARNING, approved/active linked published evidence only, component/AD/limit/forecast/settlement rules); `tests/redelivery-case-ui.integration.mjs` (47 checks: English UI, readiness badges, dimension details, status badges, exceptions, action payloads, missing-evidence and live-gate errors, viewer read-only; DOM simulation) | Scenarios R, S, T, U, V, W, Z and original scenarios not yet implemented as case tests; no browser/hosted-preview acceptance yet |
| S-41 | Research and evidence standard (§41) | Not performed in this increment | Earlier work in `docs/` covers some industry references | Needs separate sourced research note; do not claim vendor features without sources |
| S-42 | Database and migration safeguards (§42) | Implemented (no schema change) | Case stored in existing `extension_items` as controlled kind `redelivery_case`; restore validation branch added in `lib/backup-format.ts`; no migration run; production data untouched | — |
| S-43 | Unified traceability matrix (§43) | Partial | This document | Needs merging with original prompt requirements and owner acceptance |
| S-44 | Final acceptance and delivery criteria (§44) | Not met | — | Many supplemental sections remain unimplemented; final closure not claimed |
| S-45 | Governance instructions (§45) | Followed | No restart, no duplicate sources, no permission weakening, no production data change | — |

## Added in this increment (files)

- `lib/redelivery-case-model.ts` — shared case types, stage list, dimensions and dimension states used by domain logic and UI.
- `lib/redelivery-case.ts` — case model, save validation, 17-stage lifecycle actions, readiness engine, portfolio summary (re-exports the shared model).
- `lib/control-types.ts`, `lib/controlled.ts` — register controlled kind `redelivery_case` (manage_technical).
- `app/api/control/route.ts` — aircraft scope for cases; case action branch (`action: "case"`) with published evidence verification, approval-state check and approver/manage_technical permission.
- `app/api/redelivery-cases/route.ts` — read-only scoped portfolio.
- `lib/backup-format.ts` — restore validation for `redelivery_case`.
- `lib/redelivery-readiness.ts` — live readiness overlay derived from authoritative modules and case records; combined with recorded dimension assessments.
- `app/api/redelivery-cases/route.ts` — portfolio returns `liveReadiness` and `data` per case.
- `app/components/RedeliveryCases.tsx` — English Redelivery Cases tab under Fleet: case list, readiness badges, 18-dimension table, status/exception panels, and action forms for advance, correction, lessor decision, handover, financial, custody and exceptions with published-evidence selection.
- `lib/settings-navigation.ts`, `lib/sections-navigation.ts`, `app/shared-constants.ts`, `app/page.tsx`, `lib/i18n.ts` — register and label the `redelivery_cases` Fleet tab.
- `tests/redelivery-case.test.mjs`, `tests/redelivery-case.integration.mjs`, `tests/redelivery-readiness.test.mjs`, `tests/redelivery-case-ui.integration.mjs`, `tests/controlled-fixture.mjs` (route export).

## Open conflicts / limitations

1. Redelivery Cases UI exists under Fleet, but dimension assessment entry, package registration, condition resolution, case creation and reopening remain API-only. Keyboard/browser/hosted-preview acceptance has not been recorded.
2. Most readiness dimensions now have a live derivation overlay; `records_completeness`, `physical_inspection`, `regulatory_transition` and `digital_data_handover` are still recorded assessments only.
3. Contract amendments, baseline comparison, inspection, records audit, forecasting, cost, equipment, ferry, warranties, cross-border, digital handover manifest, correspondence, retention and reporting sections remain unimplemented.
4. Section 41 research was not repeated in this increment; vendor claims are not made.
