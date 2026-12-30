# Aircraft Transition Management — Phase 3 Implementation Report (Gate 3)

| Item | Value |
| --- | --- |
| Date | 2026-12-30 |
| Repository | `shammout89/airplan1` |
| Branch | `feat/aircraft-transition-phase1` |
| Base | `main` at `2e72b7551a0cf76c8d643ae19b85d45fc4d2050f` |
| Status | Phase 3 implementation complete for review. **Gate 3 approval is required before Phase 4.** |
| Prior reports | `docs/AIRCRAFT_TRANSITION_MANAGEMENT_GATE0_REPORT.md`, `docs/AIRCRAFT_TRANSITION_MANAGEMENT_PHASE1.md`, `docs/AIRCRAFT_TRANSITION_MANAGEMENT_PHASE2.md` |

Gate 2 was approved with "Approve Gate 2 and start Phase 3". No commit, push, merge, deploy, schema migration or permission change was performed.

## 1. Scope delivered

Phase 3 adds the contractual and execution workflow around the existing case lifecycle, without duplicating authoritative modules:

1. Contract scope and contract-basis snapshots bound to decisions.
2. Parties, responsibilities and milestones maintained on the transition case.
3. Financial reconciliation fields that distinguish calculated, approved, disputed and settled amounts and optionally link an existing settlement record.
4. Custody and possession fields that keep physical possession, operational responsibility, custody, risk and insurance separate; effective time is recorded optionally.
5. Extended physical handover record with time, configuration, condition, keys/documents, checklist and inventory; missing checklist items keep the live handover dimension at WARNING.
6. Digital package manifest with per-file SHA-256, file size, published document version binding and server-computed manifest digest; package version history; digital receipt history preserving failed and corrected re-transfer attempts.
7. General receiving-party acceptance for non-lease transition types, separate from internal readiness and physical handover.
8. Case-level in-app notifications to an authorized active member, delivered through the existing `user_notification` inbox mechanism.
9. Operational English UI controls and read-only visibility for the new workflow records.

## 2. Design decisions

### 2.1 Contractual basis and amendments

- Every lease contract still belongs to the existing lease contract module; amendments and conditions remain existing `contract_amendment` and `contractual_condition` records.
- Each decision action captures a `contractBasisHistory` snapshot: transition type, lease-based flag, contract ID/reference/etag/approval, approved amendment versions, approved conditions, non-lease contract scope and parties. Snapshots are append-only and capped at 200 entries. Later amendments do not rewrite earlier snapshots.
- Decision actions that capture a basis snapshot: package registration, lessor decision, receiving-party decision, physical handover, financial reconciliation, custody transfer, regulatory assessment, digital receipt, contract scope save and party save.
- Non-lease transitions never require a lease contract. Their contractual basis is the documented `contractScope` plus parties.
- Limitation: the generic submit/review/approve workflow continues to use the existing approval binding and case `contractEtag` lock. It does not add a separate contract-basis snapshot row on each workflow transition; the case approval chain and audit remain the approval record.

### 2.2 Parties, responsibilities, milestones and notifications

- `party_save`, `responsibility_save` and `milestone_save` update case-level coordination data and keep prior values in case history. Party changes also capture a new contract-basis snapshot.
- Milestone completion cannot precede the target date. Responsibility states are `open`, `in_progress`, `done`.
- `notify` stores the recipient, title and message on the case and emits a `user_notification` row for the explicit recipient through the existing inbox. The server verifies the recipient is an active member with a transition-access role (`admin`, `owner`, `approver`, `reviewer`, `planner`); `viewer` and unknown/inactive recipients are refused.
- Notifications are in-app only. No automated reminder or escalation scheduler is added in Phase 3.

### 2.3 Financial reconciliation

- The existing `financial` case action is extended with optional `currency` and `amounts {calculated, approved, disputed, settled}` and an optional `linkedSettlementId`.
- Amounts require an ISO 4217 currency. A settled reconciliation with an unresolved disputed amount is refused.
- `linkedSettlementId` must reference an existing settlement record (`lease_settlement`, `redelivery_settlement` or `financial_settlement`) and, when that record has an aircraft ID, it must be the same aircraft.
- The module does not create invoices, reserve claims or settlement approvals. Existing finance and leasing records remain authoritative.

### 2.4 Custody and physical handover

- The `custody` action records optional `physicalPossession`, `operationalResponsibility`, `riskResponsibility`, `insuranceResponsibility` and `effectiveAt`, alongside the existing state/location/date. A custody transfer remains distinct from physical handover.
- The `handover` action records optional `time`, `configuration`, `condition`, `keysDocuments`, `checklist` (item, status, note) and `inventory` (item, quantity, note). Checklist states are `ok`, `missing`, `accepted_exception`, `not_applicable`; missing or accepted-exception items require a note.
- A completed handover with a `missing` checklist item derives WARNING for the live physical handover dimension; accepted exceptions are reported in the detail without hiding them.

### 2.5 Digital package manifest and receipt history

- A package action may include a file manifest. Each entry must reference a published document version (`versionId`), and the server verifies file name (when present on the version), document ID (when provided), size and SHA-256 against that published version. The manifest itself is hashed (canonical JSON SHA-256) and stored as `manifestDigest`.
- Each package registration appends to `packageHistory` (max 30 versions) so earlier package versions and manifests remain available. The latest package remains in `package`.
- Digital delivery/receipt actions append to `digitalHandoverHistory` (max 100 attempts) and set the latest `digitalHandover`. Live digital handover readiness uses the latest receipt matching the current package digest; an earlier failed attempt does not hide a later verified re-transfer, and a later failed attempt is not hidden by an earlier verified one.
- The existing `signed` flag is package metadata only. The implementation does not claim legal signature or non-repudiation.

### 2.6 Receiving-party acceptance

- Non-lease transitions record external acceptance through `receiving_acceptance` with states `accepted`, `conditionally_accepted`, `rejected`, `further_info_required`.
- `conditionally_accepted` requires conditions; `rejected` and `further_info_required` require a reason; all decisions require published evidence and the receiving party.
- Lease-based transitions keep using the existing lessor decision action; a non-lease action on a lease case is refused and vice versa. Condition resolution applies to the active acceptance record.
- The `lessor_review_acceptance` dimension now applies to all transition types (it represents lessor or receiving-party review). For non-lease cases it reads `receivingAcceptance`; for lease/legacy cases it reads `lessorAcceptance`. `reserve_reconciliation` remains not applicable by rule for non-lease transitions without a lease contract.
- External acceptance never sets handover to completed and does not replace internal readiness. `further_info_required` keeps the case pending until a new decision is recorded.

## 3. Files changed

| File | Change |
| --- | --- |
| `lib/redelivery-case-model.ts` | Added receiving acceptance and handover checklist vocabularies; removed non-lease exclusion of lessor review acceptance. |
| `lib/redelivery-case.ts` | Added receiving acceptance, contract scope/party/responsibility/milestone/notify actions, contract-basis snapshots, financial/custody/handover extensions, manifest/package history, digital receipt history, receiving acceptance derivation/advance gate, validation, package reference checks, `redeliveryContractBasis`, `redeliveryCaseEffects`, summary counters. |
| `lib/redelivery-readiness.ts` | Generalized lessor/receiving acceptance derivation, checklist warning on handover, effective digital receipt from history, contract basis and history source references. |
| `lib/controlled.ts` | Emits case-scoped `user_notification` rows for `redelivery_case` effects. |
| `app/api/control/route.ts` | Computes contract basis and manifest digest for case actions; validates notification recipient server-side; existing etag/permission/evidence/audit commit path retained. |
| `app/api/redelivery-cases/route.ts` | Returns receiving/checklist metadata and authorized notification recipients. |
| `app/components/RedeliveryCases.tsx` | New action tabs/forms, extended package/handover/financial/custody forms, coordination/contract-basis/package-history/notification panels, active acceptance display. |
| `tests/transition-phase2.test.mjs` | Updated applicability expectations for generalized receiving-party acceptance. |
| `tests/transition-phase3.test.mjs` | New Phase 3 unit tests (95 checks). |
| `tests/transition-phase3.integration.mjs` | New Phase 3 API integration tests (46 checks). |
| `docs/AIRCRAFT_TRANSITION_MANAGEMENT_PHASE3.md` | This report. |

No database migration was added. New data remains optional JSON fields on the existing `redelivery_case` record.

## 4. Security and authorization

- Every case action still requires `manage_technical` or `approver`/`admin` permission, an approved case, non-closed stage and matching etag through the existing control route and atomic commit path.
- Notification recipient validation is server-side in the control route, not only in the UI.
- Manifest integrity is verified server-side against published `document_versions` rows. The UI cannot bypass this check.
- No existing permission semantics were changed.

## 5. Verification executed

| Check | Command | Result |
| --- | --- | --- |
| Typecheck | `node ./node_modules/typescript/bin/tsc --noEmit` | exit 0 |
| Production build | `node scripts/run-framework.mjs build` | exit 0, "Build complete" |
| New Phase 3 unit tests | `node tests/transition-phase3.test.mjs` | 95 checks passed, exit 0 |
| New Phase 3 integration tests | `node tests/transition-phase3.integration.mjs` | 46 checks passed, exit 0 |
| Phase 2 unit tests | `node tests/transition-phase2.test.mjs` | exit 0 |
| Phase 2 integration tests | `node tests/transition-phase2.integration.mjs` | exit 0 |
| Phase 1 unit tests | `node tests/transition-case-phase1.test.mjs` | exit 0 |
| Phase 1 integration tests | `node tests/transition-case-phase1.integration.mjs` | exit 0 |
| Legacy case unit tests | `node tests/redelivery-case.test.mjs` | 22 checks passed, exit 0 |
| Legacy case integration tests | `node tests/redelivery-case.integration.mjs` | 76 checks passed, exit 0 |
| Readiness tests | `node tests/redelivery-readiness.test.mjs` | 16 checks passed, exit 0 |
| Backup validator tests | `node tests/backup-validator-compliance.test.mjs` | 7 checks passed, exit 0 |
| Contract amendment tests | `node tests/contract-amendment.test.mjs` | 7 checks passed, exit 0 |
| Contractual condition tests | `node tests/contractual-condition.test.mjs` | 7 checks passed, exit 0 |
| Existing UI integration | `node tests/redelivery-case-ui.integration.mjs` | **Failed to start, exit 1**: `TypeError: undiciInterceptors.decompress is not a function` in JSDOM (`jsdom/lib/api.js`). Same environment failure as Gate 0–2; not fixed or hidden. |
| Browser acceptance | Not executed | No browser run was performed. New Phase 3 UI is **not visually verified**. |

Integration test note: the financial action requires the `financial_reconciliation` stage and the ownership case test requires `lessor_review`. Those test setups set the stage by direct fixture SQL after approval solely to exercise the actions; production stage progression still uses the guarded lifecycle actions.

## 6. Requirements traceability update

| ID | Phase 3 status | Evidence / remaining work |
| --- | --- | --- |
| TR-01 | Phase 1 complete | Unchanged |
| TR-02 | Phase 1 complete | Unchanged |
| TR-03 | Phase 1 complete; extended in Phase 3 | New fields validated; legacy rows remain valid |
| TR-04 | Code present, not browser-verified | JSDOM test still blocked before start |
| TR-05 | Phase 1 complete | Unchanged |
| TR-06 | Preserved | No migration; new fields optional; legacy rows validate |
| TR-07 | Maintained | No duplicate authoritative finance, document or maintenance sources |
| TR-08 | Implemented (Phase 2; updated Phase 3) | Lessor review acceptance generalized to receiving-party acceptance; reserve reconciliation still conditional |
| TR-09 | Implemented (Phase 2; extended Phase 3) | Snapshots include contract basis; append-only unchanged |
| TR-10 | Implemented (Phase 2; extended Phase 3) | Handover checklist and digital receipt history affect live derivations; missing stays WARNING/PENDING |
| TR-11 | Implemented (Phase 2) | Unchanged |
| TR-12 | Implemented (Phase 2) | Unchanged |
| TR-13 | Implemented (Phase 3) | Contract scope action, non-lease scope, contract-basis snapshots bound to decisions; existing amendment/condition modules reused. Approval workflow capture remains an explicit limitation. |
| TR-14 | Implemented (Phase 3, case-level) | Parties, responsibilities, milestones, reporters; notification recipient permission check; no integration with a separate assignment engine |
| TR-15 | Implemented (Phase 3) | Distinct calculated/approved/disputed/settled amounts, currency, linked existing settlement integrity; existing finance records authoritative |
| TR-16 | Implemented (Phase 3) | Custody fields separate possession, operational, risk and insurance responsibility and effective time |
| TR-17 | Implemented (Phase 3) | Extended handover event with time, configuration, condition, keys/documents, checklist and inventory; history preserved |
| TR-18 | Implemented (Phase 3) | Per-file manifest SHA-256/size against published versions, manifest digest, package version history, receipt/re-transfer history; no legal-signature claim |
| TR-19 | Partial (Phase 2; unchanged Phase 3) | Source-referenced approver-confirmed assessment remains; external regulatory sources are still unavailable, so no authority rules are hard-coded |
| TR-20 | Implemented (Phase 3) | Receiving-party acceptance states accepted/conditionally accepted/rejected/further information required; separate from internal readiness and handover; lease uses lessor decision |
| TR-21 | Partial (Phase 3) | Milestones, responsibilities and permission-checked in-app notifications implemented; automated reminders/escalation scheduling not implemented |
| TR-22 | Phase 4 | Not changed |
| TR-23 | Phase 4 | Not changed |
| TR-24 | Partial; Phase 4 security review | Server-side notification recipient and manifest checks added; full security review remains Phase 4 |
| TR-25 | Enhanced (Phase 3) | Contract-basis snapshots, package history, receipt history and action history preserve prior state; existing atomic commit/etag/audit retained |
| TR-26 | Preserved / extended | Structural validation covers new fields and manifest; backup restore does not re-verify manifest hashes against live document versions beyond structural checks |
| TR-27 | Phase 3 implemented; UI test blocked | Unit, integration, regression, typecheck and build executed; UI integration could not start and browser test not run |
| TR-28 | Updated for Phase 3 | This report plus prior reports |
| TR-29 | Implemented for new/modified UI | New labels/forms and panels use English; existing Arabic test-matched messages retained |
| TR-30 | Preserved | No duplicate authoritative source; no permission weakening; existing data and history untouched |

## 7. Known limitations and open issues

1. **UI is not browser-verified.** The existing JSDOM UI integration test still fails to start with `undiciInterceptors.decompress is not a function`. New forms/panels compile, typecheck and build, but were not rendered in a browser.
2. **Approval workflow contract-basis capture.** Contract-basis snapshots are attached to case decision actions and scope/party updates. The generic case submit/review/approve chain remains bound by `approval_bindings`, approval evidence and the case `contractEtag`; it does not write a separate contract-basis snapshot per workflow transition.
3. **Regulatory sources remain unverified.** No authority checklist or export/import rule is hard-coded. Regulatory transition remains a source-referenced, approver-confirmed recorded assessment.
4. **No automated escalation scheduler.** Notifications are explicit case-level in-app messages. Reminders and escalation automation are not added.
5. **Financial link validation is case-side.** Linked settlement records are verified for existence and aircraft; the module does not recalculate or approve those records.
6. **Manifest integrity is anchored to published document versions.** The control route verifies manifest entries against stored version digests/sizes. Backup restore validation checks manifest structure and hash format, not live document-version equality.
7. **Package/receipt history limits.** Package history keeps the latest 30 versions; receipt history keeps the latest 100 attempts; contract-basis history keeps the latest 200 snapshots. Limits are enforced and older entries are not silently synthesized.
8. **Handover checklist is optional.** Existing legacy handover events without checklist/configuration remain valid; the WARNING derivation applies when a checklist is present with missing items.
