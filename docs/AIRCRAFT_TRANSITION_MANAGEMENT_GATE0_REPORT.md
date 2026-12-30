# Aircraft Transition Management — Gate 0 Report

| Item | Value |
| --- | --- |
| Date | 2026-12-30 |
| Repository | `shammout89/airplan1` |
| Branch / commit inspected | `main` / `2e72b7551a0cf76c8d643ae19b85d45fc4d2050f` |
| Package version | 0.72.0 |
| Scope | Gate 0 only: investigation, research status, gap analysis, architecture and plan |
| Code / schema / migration changes | None. This document is the only new file. |
| Approval gate | Gate 0. No Phase 1 work starts before explicit user approval. |

## 0. Basis and limits of this report

- Facts about AeroPlan come from the repository at the commit above, read on 2026-12-30.
- The working tree was clean before this report was written.
- External web research was requested with web search and page-fetch tools. All calls returned "temporarily unavailable". No external page was read in this session. Section 4 records this limit and lists the sources that must be verified before regulatory rules are implemented. No vendor feature claims are made.
- Existing checks executed for the current-state baseline:
  - `tests/redelivery-case.test.mjs`: 22 checks passed.
  - `tests/redelivery-readiness.test.mjs`: 16 checks passed.
  - `tests/redelivery-case.integration.mjs`: 76 checks passed.
  - `tests/contract-amendment.test.mjs`: 7 checks passed.
  - `tests/contractual-condition.test.mjs`: 7 checks passed.
  - `tests/redelivery-case-ui.integration.mjs`: did not run. The runtime stopped in the JSDOM constructor with `TypeError: undiciInterceptors.decompress is not a function` (exit 1). This is an environment error, not an assertion failure.
- No typecheck or production build was run in Gate 0 because no source file changed.

## 1. Current implementation assessment

### 1.1 Platform and existing patterns

- AeroPlan is a single-workspace web application. Data is stored in Cloudflare D1 (SQLite) and managed with Drizzle schema definitions in `db/schema.ts`.
- Most business records are JSON documents in existing tables:
  - `records`: aircraft cards, tasks.
  - `planning_items`: components, work packages, resources.
  - `extension_items`: controlled records with `kind`, `code`, `state`, `etag`, actor columns and JSON `data`.
  - `document_versions` plus the object bucket for evidence files.
  - `flights`, `accomplishments`, `effective_values`, `approval_bindings`, `audit`.
- Controlled records use `/api/control` for save, submit, review, approve, return and reject. `lib/controlled.ts` dispatches validation by `kind`. `lib/domain.ts` adds source-reference checks (`newDependencies`) and an optimistic commit guard (`commitDomain`) tied to a write lock and record etag.
- Evidence must be a published `document_versions` row. `publishedEvidence()` verifies it and stores an evidence snapshot with digest, revision and size.
- Approval uses `policyGate` and `workflowTransition` from `lib/approval-policy.ts` and `lib/permissions.ts`. The policy supports two-person, three-person and ordered named approvers. Approval history is stored in `approval_bindings` and `audit`.
- Authorization is server-side in `lib/access.ts`: authenticated user, active workspace member, role permissions, optional approved access grant, and optional aircraft scope. Roles are `admin`, `planner`, `reviewer`, `approver`, `viewer`.
- Migrations are listed in `db/migrations/manifest.json` (0.73.0 to 0.77.0). No database table exists for redelivery cases; they are JSON records in `extension_items`.
- Documentation and progress records include `docs/REDELIVERY_TRACEABILITY_MATRIX.md`, `docs/phase1-audit/AVIATION_DOMAIN_AUDIT.md`, `docs/PROGRESS_STATE.json`, and `docs/IMPLEMENTATION_PROGRESS_AR.md`. `finalClosure` remains `false`.

### 1.2 Current Redelivery module

- Domain logic: `lib/redelivery-case.ts`, shared vocabulary in `lib/redelivery-case-model.ts`.
- Read model: `app/api/redelivery-cases/route.ts` returns the scoped case portfolio, aircraft list, lease contracts, contract amendments, contractual conditions, each case's stored data and a derived live readiness overlay.
- Write path: `/api/control` with `kind: 'redelivery_case'`. Standard save/submit/review/approve runs through the shared approval engine. Post-approval case actions use `action: 'case'` and `applyRedeliveryCaseAction()`.
- UI: `app/components/RedeliveryCases.tsx` is the `redelivery_cases` tab under the Fleet section. It shows a case selector, readiness table, status cards, exceptions table, action forms and contract-governance forms. It has no case-creation form.
- Case types: `end_of_lease`, `early_termination`, `extension_redelivery`, `aircraft_transfer`, `lessor_change`, `lessee_change`, `other`.
- Lifecycle: 17 ordered stages from `case_initiated` to `closed`. Only one-step advance is allowed. `return_for_correction` moves to a prior stage with a reason. `reopen` moves a closed case back to `final_documentation_settlement` and requires an approver.
- Actions: advance, return for correction, dimension recording, package registration, condition resolution, lessor decision, physical handover, financial reconciliation, custody, exception add/decide, reopen.
- Readiness dimensions: 18 dimensions. Each case stores a recorded state per dimension. States are PASS, FAIL, WARNING, PENDING, UNDER_REVIEW, NOT_APPLICABLE, WAIVED, BLOCKED.
- Live readiness (`lib/redelivery-readiness.ts`) derives 14 dimensions from source data: regulatory compliance (AD), contractual compliance (lease contract and return limits), aircraft technical condition, engine/APU condition, landing gear/LLP, component status, maintenance forecast, evidence verification, reserve reconciliation, lessor acceptance, physical handover, custody transfer, financial settlement, open findings and exceptions. Four dimensions have no live rule: records completeness, physical inspection, regulatory transition, digital data handover.
- Live gate: package registration, physical handover and closure actions require the derived overlay to be PASS. A live FAIL or BLOCKED cannot be hidden by a recorded PASS.
- Contract governance: `lib/contract-amendment.ts` (amendment versions with clause text and approval) and `lib/contractual-condition.ts` (condition matrix with threshold, unit, comparator, waiver reason, supersession and approval). Both exist only for an approved `lease_contract`.
- Other redelivery records: `lib/redelivery-settlement.ts` and `app/api/redelivery-settlements/route.ts`; return package and lessor portal in `lib/return-package.ts`, `app/api/lessor-portal/route.ts`, `app/lessor-portal/page.tsx`; lease contracts, reserves, invoices and settlements in `lib/lease.ts`, `lib/lease-settlement.ts`, `lib/lease-billing.ts`, `lib/component-reserve.ts`.
- Backup restore validation has branches for `redelivery_case`, `contract_amendment` and `contractual_condition` in `lib/backup-format.ts`.

### 1.3 Key constraints in the current code

- A redelivery case must reference an approved `lease_contract` for the same verified aircraft. Aircraft and contract are frozen after creation.
- All seven current case types use this same lease prerequisite. There is no path for an ownership transfer without a lease.
- The case stores `lessor` from the contract and free-text `lessee`. `lessorAcceptance`, `custody` (states `with_lessee`, `transfer_pending`, `transferred`) and handover representative fields are lease-oriented.
- There is no duplicate-case or active-conflict check across cases for the same aircraft.
- The case stores a package `digest`, `generatedAt` and `signed` boolean entered as form values. It does not generate, store or verify a manifest. The separate return-package API computes a digest and supports HMAC signing, but it is not linked to the case record.
- The only external access is the lessor portal token, which is scoped to an aircraft and returns the computed return package. It is not scoped to a transition case.
- UI text in `RedeliveryCases.tsx` includes Arabic fallbacks and bilingual dictionaries. Recent fixes added English keys to `lib/i18n-phrases.ts`, but the component still contains Arabic operational strings.

## 2. Existing Redelivery capability inventory

| Capability | Current state | Evidence | Main limit |
| --- | --- | --- | --- |
| Case identity | Implemented | `redelivery_case` controlled record with `caseReference`, aircraft id, contract id/reference/etag, case type, dates, location, manager | Lease contract is mandatory; no transition-type discriminator; no aircraft/party snapshot; no uniqueness or conflict rule |
| Case creation | API only | `normalizeRedeliveryCase()` and `/api/control` save/submit/review/approve | No creation form in the UI |
| Lifecycle | Implemented, lease-shaped | 17 stages, `advanceBlocker()`, append-only `history` | Stage gates and conditions apply to every case type; no type-aware applicability or stage waiver |
| Recorded readiness | Implemented | `redeliveryReadiness()`, 18 dimensions, missing = PENDING | Applies same dimensions to every case type; NOT_APPLICABLE needs a note only, not approver confirmation |
| Live readiness | Partial | `deriveLiveReadiness()` and `caseLiveReadiness()`; 14 derived dimensions | Four dimensions have no live derivation; no immutable point-in-time snapshot |
| Evidence control | Implemented | Published `document_versions` only; evidence snapshot stored on case actions; digest checks in `publishedEvidence()` | No per-requirement evidence matrix or completeness audit |
| Contract versioning | Partial | `contract_amendment` with version, clauses, effective date, approval | Lease contracts only; case records contract etag but assessments are not tied to an amendment version |
| Contractual conditions | Partial | `contractual_condition` matrix with thresholds and waivers | Lease contracts only; no live numeric comparison per condition |
| Receiving acceptance | Partial | `lessorAcceptance` states and conditional-acceptance conditions; evidence required | Named for lessor; not general receiving-party acceptance |
| Physical handover | Partial | Date, location, hours, cycles, fuel, lessor/lessee representatives, note, evidence | No checklist, keys/documents/equipment list, acceptance signatures or witness records |
| Custody | Partial | State, date, location, note, evidence | Lease-oriented; no separation of ownership, operational control, risk and insurance |
| Financial reconciliation | Partial | State pending/reconciled/settled/disputed, outstanding amount, note, evidence | No currency; no link to `redelivery_settlement`, reserve settlements or invoices; no calculated/approved/paid split |
| Exceptions | Partial | Open/approved/rejected/closed list with clause ref, reason, owner, due date, approver gate | No risk classification; no link to defects or work cards |
| Inspection and findings | Not implemented for cases | Existing `defect`, `deferral`, `damage_finding`, `work_card` modules exist | No case inspection session, checklist or finding link |
| Records audit | Partial | `evidence_verification` counts linked published evidence | `records_completeness` is manual only; no logbook/component-history completeness audit |
| Regulatory transition | Not implemented | Aircraft card has `registrationCountry`, `authority`, `nextAirworthinessReview`; `aircraft_certificate` supports CofA, CofR, insurance, radio, noise, custom types | No case-level registration/export/authority requirement or evidence record |
| Digital data handover | Not implemented | `digital_data_handover` dimension is manual | No manifest, hash list, recipient, receipt, verification, acceptance or package history |
| Parties and assignments | Partial | Free-text `caseManager`, `responsibilities[]`, `milestones[]` | No party registry roles, no user assignment workflow, no due-date notifications |
| Notifications | Partial, generic | Alert rules and `alert_incident`/`notification_job`; approval notifications | No transition milestone, task, review-request or escalation rules |
| Reporting | Partial | Readiness and status view; separate return package JSON/CSV | No transition report, final report, history report or as-of report |
| Security | Partial | Role permissions, aircraft scope, etag concurrency, origin check, approver gates, published evidence | Kind-level permissions only; no case-level external access; signed audit chain applies to self-host path only (see domain audit) |

## 3. Gap analysis against the master prompt

| Requirement area | Current position | Gap | Impact |
| --- | --- | --- | --- |
| Five transition types | Seven lease-oriented case types exist | No unified `transitionType`; ownership transfer, operator transition and other contractual transitions cannot be created without a lease contract | Violates conditional-validation rule and excludes non-lease transitions |
| Type-specific validation | One universal rule set | Lease contract is mandatory for every type; parties and required fields are fixed | Blocks valid non-lease transitions and can force false data entry |
| Unified module identity | Internal kind and UI label are Redelivery Cases | Module not renamed or generalized; UI lacks transition-type visibility | Product requirement not met |
| Case creation workflow | API only | No creation form; no type-driven field set; no conflict feedback | Users cannot create cases in the product |
| Transition identity and conflicts | Case reference and append-only history exist | No duplicate guard, no active-transition conflict check, no related-case link, no aircraft/party snapshot | Risk of conflicting concurrent transitions and lost historical context |
| Historical compatibility | IDs, approvals, evidence, history and backup validation are preserved in the current design | New fields and semantics must be mapped without rewriting old records; backup validation must accept both shapes | Migration risk if changed carelessly |
| Source-of-truth reuse | Aircraft, AD/SB, components, tasks, defects, documents, contracts and settlements are read from their modules | No owner/operator party registry; no non-lease contract records; no regulatory requirement catalog; existing modules not linked to case requirements | Duplication risk if new master data is created inside the transition module |
| Readiness applicability | All 18 dimensions apply to every case | No type-specific applicability matrix; NOT_APPLICABLE needs no approver; missing data cannot be auto-marked N/A | Incorrect readiness results and compliance claims |
| Live and recorded readiness | Live overlay and recorded states exist | No immutable readiness snapshot with source versions; 4 dimensions are manual; no as-of result | Cannot prove what was assessed at package submission, acceptance or closure |
| Inspection and findings | Case has no inspection model | Existing defects/damage/work-card modules are not linked to a case inspection | Duplicate or missing finding records |
| Records audit | Evidence count only | No structured records-completeness and traceability audit | `records_completeness` is unverified manual input |
| Contractual scope and versions | Amendments and conditions for lease contracts | No contract scope for non-lease transitions; no assessment-to-amendment-version binding; no obligations list per type | Historical decisions can be compared to changed terms without traceability |
| Parties and responsibilities | Free-text responsibilities and milestones | No structured parties, assignments, due-date tracking or notifications | Accountability and escalation gaps |
| Financial reconciliation | Coarse state and outstanding amount | No currency, no link to settlement/invoice/reserve records, no calculated/approved/paid/disputed breakdown | Cannot reconcile or audit financial status |
| Custody and possession | Single lease-oriented custody state | Ownership, operator control, possession, risk and insurance are not separated | Legal and operational responsibility can be confused |
| Physical handover | Basic event fields and evidence | No checklist, equipment/keys/documents list, witness or recipient acknowledgement | Incomplete handover evidence |
| Digital handover | Dimension only | No manifest, per-file SHA-256 check, recipient, delivery, receipt, verification, rejection or package version history | Requirement not met |
| Regulatory transition | Not implemented | No conditional registration/export/authority requirement records or evidence | Requirement not met; hard-coding rules without sources is prohibited |
| Receiving-party acceptance | Lessor acceptance exists | Not generic to owner/operator/authority receiver; no explicit separation from internal readiness and handover in all types | Requirement partially met |
| Notifications and escalation | Generic alert engine exists | No case milestones, due tasks, review requests, external responses or reassessment triggers | Requirement not met |
| Final report, closure and reopening | Closure gates and reopen exist | Lease-specific closure criteria; no type-specific criteria; no final report; reopen preserves prior closure in history only | Requirement partially met |
| Security and permissions | Server-side role, scope, etag and approver controls | Need review for new child records, case-level external access, financial confidentiality and file/manifest validation; keep existing permission semantics unless approved | Security risk if new surfaces are added without review |
| English-only operational UI | Mixed Arabic and English in the current component | New or modified transition UI must be English-only and must not add Arabic operational content | Product direction requirement |
| Tests and verification | Existing redelivery tests pass except the UI test blocked by the JSDOM environment error | No tests for five types, type validation, applicability, conflicts, snapshots, new handover or migration | Must add before each phase gate |

## 4. Research findings and references

### 4.1 Research status

External research was attempted in this session but could not be executed because web search and web fetch were unavailable. No external source was read or verified. The repository also records this gap: `docs/REDELIVERY_TRACEABILITY_MATRIX.md` marks section 41 (research and evidence standard) as not performed in the prior increment. Therefore this report makes no verified claim about regulatory text, authority guidance, industry practice details, or features of AMOS, TRAX, Ramco or other commercial systems.

### 4.2 Findings based on repository evidence only

- The current product already covers much of a lease-redelivery workflow: contract and reserve data, live readiness from AD/component/forecast/evidence data, conditional acceptance, handover, custody, financial state, exceptions, reopen and return-package export.
- The architectural pattern that fits AeroPlan is controlled JSON records plus source-reference checks and approval/audit controls. Any transition design should reuse this pattern and the existing source modules rather than create a parallel maintenance or technical-records database.
- The existing domain audit (`docs/phase1-audit/AVIATION_DOMAIN_AUDIT.md`) warns that JSON links are not database-enforced for most extension kinds and that audit-chain signing differs by deployment. The transition design must keep application validation and backup validation strong and must not claim more audit protection than the deployment provides.

### 4.3 Sources to verify before regulatory rules are implemented

| Source | What must be verified | Canonical starting URL | Status in this session |
| --- | --- | --- | --- |
| ICAO Annex 8, Airworthiness of Aircraft | Transfer-of-registration and continuing airworthiness provisions; current edition and applicability | `https://www.icao.int/` (ICAO store/publications) | Not fetched |
| ICAO Annex 6, Operation of Aircraft (Parts I/III as applicable) | Operator responsibility and records when an operator changes | `https://www.icao.int/` | Not fetched |
| EASA Basic Regulation (EU) 2018/1139 and Commission Regulation (EU) No 1321/2014 (Part-M / Part-CAMO / Part-145) | Airworthiness review certificate validity on change of operator or registration; continuing airworthiness responsibilities | `https://eur-lex.europa.eu/eli/reg/2014/1321/oj` | Not fetched |
| Commission Regulation (EU) No 748/2012 (Part-21) | Export certificate of airworthiness and related airworthiness approval requirements | `https://www.easa.europa.eu/en/document-library/regulations/commission-regulation-eu-no-7482012` | Not fetched |
| FAA 14 CFR Part 21, Subpart L | Export airworthiness approval text and conditions | `https://www.ecfr.gov/current/title-14/chapter-I/subchapter-C/part-21/subpart-L` | Not fetched |
| FAA 14 CFR Part 47 | Aircraft registration transfer and eligibility requirements | `https://www.ecfr.gov/current/title-14/chapter-I/subchapter-C/part-47` | Not fetched |
| Industry transition/redelivery guidance (IATA, ISTAT, lessor/industry bodies as available) | Documented practice for records handover, inspection, reserves, acceptance and data packages; title, edition and exact scope | To be identified by verified search | Not fetched |
| Vendor product documentation (AMOS, TRAX, Ramco, Veryon/CAMP) | Only publicly documented module capabilities, with exact page and date | Vendor official sites | Not fetched; no claims made |

### 4.4 Design rule for unverified regulatory content

Until sources are verified, regulatory requirements must not be hard-coded as universal rules. The design stores requirement records with a category, source reference, applicability condition, evidence rule and verification outcome. A requirement marked as regulatory must cite its source. If a source cannot be verified, the item remains an engineering-configurable requirement, not a claimed regulatory rule.

### 4.5 Recommended research action

Re-run the external research when web tools recover, before Phase 1 validation rules or Phase 2/3 regulatory requirements are coded. The research note must cite exact provisions and clearly separate regulatory text, authority guidance, documented industry practice and proposed internal workflow.

## 5. Transition-type requirements and applicability analysis

All rules in this section are proposed engineering design based on repository evidence. They are not presented as regulatory requirements. Regulatory specifics remain subject to Section 4 verification.

### 5.1 Transition types and conditional validation proposal

| Transition type | Required by the framework | Contract basis | Key conditional rules |
| --- | --- | --- | --- |
| `lease_redelivery` | Verified aircraft; approved lease contract for that aircraft; lessor and lessee parties; planned/actual transition dates; case manager | Governing approved `lease_contract` is mandatory; locked reference and etag | Existing redelivery validation and stage gates stay in force. Contract amendments and conditions apply. Lease redelivery with registration/authority change activates regulatory-transition requirements. |
| `ownership_transfer` | Verified aircraft; current owner and receiving owner; current operator; dates; manager | Lease contract is not required. A sale/purchase agreement or other documented contractual scope is optional but, if recorded, must be referenced with evidence | Must not be blocked for absence of a lease. If the aircraft stays on lease, record the lease and lessor consent as affected contract/party requirements. Registration change or export/import activates regulatory-transition requirements. |
| `operator_transition` | Verified aircraft; current operator and receiving operator; owner or lessor party as applicable; dates; manager | Lease contract is not universally required. Operator agreement or arrangement is the documented scope. If a lease exists, lessor consent may be a conditional requirement | Operator certificate/approval, CAMO arrangement and airworthiness review conditions are requirement records, not hard-coded assumptions. Records and digital handover are normally applicable. |
| `lessor_lessee_transition` | Verified aircraft; lessor and lessee parties (current and/or receiving as applicable); dates; manager | Existing or new leasing arrangement must be referenced. A lease contract or approved amendment must exist when the transition changes the leasing arrangement | Contract version and amendment used for each assessment must be recorded. Financial/reserve reconciliation and acceptance are normally applicable. |
| `other_contractual_transition` | Verified aircraft; documented contractual or organizational scope; parties named by the contract; dates; manager | A documented scope is mandatory. It may be an agreement reference, contract record or evidence with written scope. No lease-specific prerequisite applies | Requirements are derived from the documented scope. Baseline airworthiness, records and evidence items apply where the aircraft continues in service; other dimensions are conditional with recorded justification. |

Common rules for all five types:

- The aircraft card must be verified, as today.
- The aircraft identity is frozen after creation. Contract references may be added or versioned only through recorded change events; the historical basis stays in history.
- At least one unique transition reference is required. The existing `caseReference` remains the reference field.
- Existing stored `caseType` values map to the new transition type without rewriting old records. Mapping: `end_of_lease`, `early_termination`, `extension_redelivery` to `lease_redelivery`; `lessor_change`, `lessee_change` to `lessor_lessee_transition`; `aircraft_transfer` requires owner decision or explicit legacy mapping; `other` to `other_contractual_transition`.
- An active-transition conflict rule is required: at most one active (non-closed) transition per aircraft is allowed unless a related case is linked and an approver records a coexistence justification.

### 5.2 Proposed readiness applicability matrix

Legend: **R** = required by the framework default; **C** = conditional on transition type, contract scope, party change or recorded facts; **N** = normally not applicable, but must still be justified and approved. Missing data is always PENDING, never PASS. Every N or C-not-applicable decision is an explicit recorded assessment with a reason, actor and date, and requires approver confirmation for mandatory dimensions.

| Dimension | Lease redelivery | Ownership transfer | Operator transition | Lessor/lessee transition | Other contractual |
| --- | --- | --- | --- | --- | --- |
| Regulatory compliance | R | R | R | R | C |
| Contractual compliance | R | C | R | R | R |
| Aircraft technical condition | R | R | R | R | C |
| Engine / APU condition | R | R | R | R | C |
| Landing gear / LLP | R | R | R | R | C |
| Component status | R | R | R | R | C |
| Maintenance forecast | R | R | R | R | C |
| Records completeness | R | R | R | R | R |
| Evidence verification | R | R | R | R | R |
| Physical inspection | R | C | C | C | C |
| Reserve reconciliation | R | C | C | R | C |
| Financial settlement | R | C | C | C | C |
| Open findings and exceptions | R | R | R | R | R |
| Receiving-party acceptance (legacy `lessor_review_acceptance`) | R | C | C | R | C |
| Regulatory transition | C | C | C | C | C |
| Custody transfer | R | C | C | C | C |
| Physical handover | R | C | C | C | C |
| Digital data handover | R | C | R | C | C |

Notes on conditional dimensions:

- `regulatory_transition` is required when registration state, registry authority or operator approval basis changes or when export/import is involved. It is not automatically N/A when data is missing.
- `physical_inspection`, `physical_handover` and `custody_transfer` are required when possession or physical control changes. If they do not change, the case must record the factual basis and obtain approval for N/A.
- `reserve_reconciliation` and `financial_settlement` are required when lease reserves, redelivery settlement or sale/lease financial obligations apply. They remain conditional for non-lease transfers unless the contract scope says otherwise.
- `lessor_review_acceptance` is interpreted in the unified model as receiving-party acceptance. The legacy key stays readable; the UI label becomes receiving-party acceptance.

## 6. Existing data-source and integration map

| Data category | Authoritative source in AeroPlan | Current use in redelivery | Gap for unified transitions |
| --- | --- | --- | --- |
| Aircraft identity, registration, owner, operator, authority, country, counters | `records` kind `aircraft` (`lib/aircraft.ts`) | Case references aircraft id; verified profile required; aircraft name shown live | No snapshot of identity/parties at case creation; no separate party registry record |
| Aircraft certificates | `extension_items` kind `aircraft_certificate`, `document_versions` (`lib/fleet-compliance.ts`, `lib/certificate-types.ts`) | Not used by readiness | Must feed regulatory transition and closure evidence |
| AD/SB and compliance | `extension_items` `ad_directive`, `ad_compliance`; `lib/fleet-compliance.ts` | Used by `regulatory_compliance` and return package | Keep as source; tie requirement evidence to specific compliance records where needed |
| Components, engines, APU, LLP, installations | `planning_items` kind `component`; `component_installation`; `component_reserve`; assemblies; `lib/component-tree.ts`, `lib/planning.ts` | Used by component dimensions and return package | Link component findings and LLP records to records audit without duplicating them |
| Maintenance tasks, forecast, execution | `records` kind `task`; `accomplishments`; planning packages/work cards; `lib/planning.ts` | Forecast used by `maintenance_forecast`; return package sections | Link open findings and inspection outcomes to existing tasks/work cards/defects |
| Defects, deferrals, damage | `extension_items` kinds `defect`, `deferral`, `defect_extension`, `rectification`, `damage_finding`; `lib/defects.ts`, `lib/damage.ts` | Not used by case readiness except counts in return package | Must be linked to transition findings; do not create parallel defect records |
| Evidence and documents | `extension_items` `document`; `document_versions`; bucket objects; `publishedEvidence()` | Evidence picker and snapshots on case actions | Need manifest entries, per-requirement evidence links and package hash checks |
| Lease contracts and reserves | `extension_items` `lease_contract`, `lease_settlement`, `lease_invoice`; `lib/lease.ts`, `lib/lease-settlement.ts`, `lib/lease-billing.ts` | Contract lock, return limits, reserve reconciliation, financial display | Generalize contract scope; link case financials to these records; add currency handling |
| Redelivery settlement | `extension_items` `redelivery_settlement`; `/api/redelivery-settlements` | Not linked to the case | Link case financial settlement to the settlement record and its totals |
| Contract amendments and conditions | `extension_items` `contract_amendment`, `contractual_condition`; `lib/contract-amendment.ts`, `lib/contractual-condition.ts` | Displayed and editable in case UI; approval workflow | Generalize beyond lease contracts; bind each assessment/decision to the contract/amendment version used |
| Return package and lessor portal | `lib/return-package.ts`, `/api/return-package`, `/api/lessor-portal`, `lib/lessor-portal.ts` | Separate export; not linked to case package fields | Reuse generation, digest and signing; add manifest/receipt records scoped to a case |
| Approvals and audit | `approval_bindings`, `audit`, `policyGate`, `workflowTransition` | Case creation approval; approver-only reopen/waiver/exception approval | New actions and child kinds must use the same approval and audit paths |
| Notifications | `alert_incident`, `notification_job`, alert settings; approval notifications | Generic approval notifications only | Add transition milestone/due-date rules with role and recipient permission checks |
| Users, roles, scope | `members`, `access_grant`, `lib/permissions.ts`, `lib/access.ts` | Role and aircraft-scope checks | Add case-level scoping for external parties without weakening existing roles |
| Backup and restore | `lib/backup-format.ts`, backup engine | Validation branches for 3 redelivery kinds | Extend validation for new fields and any new controlled kinds; test legacy restore |

## 7. Proposed unified architecture

### 7.1 Options considered

| Option | Description | Assessment |
| --- | --- | --- |
| A. Evolve `redelivery_case` in place (recommended) | Keep the controlled kind and record IDs; add `transitionType` and generalized fields; map legacy fields on read; rename UI and add unified read API | Preserves IDs, approvals, evidence, history, backup validation and existing tests; avoids two lifecycles and two readiness engines. Cost: internal kind name stays legacy; compatibility mapping must be carefully tested |
| B. Add a new `transition_case` kind beside `redelivery_case` | New kind for all transitions; legacy cases remain read-only or linked | Clean name, but splits history and review/approval rows across two kinds and creates duplicate lifecycle/readiness logic unless legacy is wrapped. Higher migration and regression risk |
| C. New relational tables for transitions | Normalized SQL tables for cases, parties, requirements, findings, packages | Strong constraints, but diverges from AeroPlan JSON/controlled-record architecture, needs destructive migration and touches backup/restore, approvals and audit paths. Not justified for current scale |

Recommendation: Option A. The storage kind remains `redelivery_case` as a documented legacy storage identifier, while the product module and API read model become Aircraft Transition Management.

### 7.2 Recommended architecture

- **Source layer (unchanged, authoritative):** aircraft, certificates, AD/SB, components/LLP, tasks/forecast/execution, defects/damage, documents/evidence, lease contracts/settlements/invoices, redelivery settlements, approvals and audit.
- **Transition domain layer:**
  - `lib/transition-case-model.ts` (new shared vocabulary: five transition types, party roles, requirement categories, applicability rules, legacy mapping) or an extension of `redelivery-case-model.ts` with re-exports.
  - Generalized case normalization, type-specific validation, conflict checks, lifecycle actions and readiness in `lib/redelivery-case.ts` and `lib/redelivery-readiness.ts` (or renamed transition modules re-exported for compatibility).
  - New domain modules for inspection/records audit, requirements/obligations, and digital handover packages when Phase 2/3 starts.
- **Record layer:** base case stays one `extension_items` record. Large or workflow-heavy child data uses dedicated controlled kinds linked by `caseId` and aircraft id:
  - `transition_requirement` for case-specific requirements/obligations with source, clause, applicability, evidence and verification status.
  - `transition_inspection` for inspection sessions/checklists and links to existing findings (defects/damage/work cards remain authoritative).
  - `transition_package` for digital handover manifest, recipient, delivery, receipt, verification, acceptance and version history.
  - Contract scope for non-lease transitions uses existing `document`/evidence where no structured contract exists, or a future controlled kind only if the owner approves it. No new party master table is proposed; parties are stored on the case with references where a registry exists.
- **API layer:**
  - Keep `/api/control` kind `redelivery_case` for save/approval/actions to preserve audit and etag behavior. Add new validation/action branches for generalized fields and child kinds.
  - Add `/api/transition-cases` read model (or serve the same route under a new path) returning scoped cases, available aircraft, contracts, amendment/condition data and live readiness. Keep `/api/redelivery-cases` as a compatibility alias for existing consumers until an approved removal.
  - Add case-scoped external access only if approved, with hashed revocable tokens, expiry and least-privilege read scope.
- **UI layer:** `TransitionCases.tsx` (or refactored `RedeliveryCases.tsx`) under the existing Fleet section; tab key can stay `redelivery_cases` for navigation compatibility and the label becomes Aircraft Transition Management. English-only operational content. Type selection drives creation fields and visible sections. Creation, list, case detail, readiness with applicability, requirements, acceptance, handover, digital package, financial and report views are added by phase.

### 7.3 Proposed case data additions

| Field | Purpose | Compatibility |
| --- | --- | --- |
| `schemaVersion` | Case data shape version | Absent on old rows means legacy shape |
| `transitionType` | One of the five transition types | Derived from `caseType` when absent; `caseType` retained for legacy traceability |
| `aircraftSnapshot` | Registration, MSN, model, owner, operator, authority, country at creation and at key events | New; built from authoritative aircraft record without editing it |
| `parties` | Structured roles: owner, operator, lessor, lessee, receiving owner/operator, CAMO, AMO, authority, finance, legal, representative | New; legacy `lessor`/`lessee` map to roles; kept as derived display aliases |
| `contractScope` | Governing/affected contract references with kind (`lease`, `sale`, `operator_agreement`, `transition_agreement`, `other`), reference, etag/version and evidence | Lease case keeps existing `contractId`/`contractReference`/`contractEtag`; non-lease cases use scope entries |
| `regulatory` | State of registry before/after, authority before/after, export/import flag, requirement records and evidence | New; populated conditionally; no hard-coded legal rule |
| `applicability` | Per-dimension required/conditional/N/A decision, reason, actor, approval reference | New; legacy recorded states remain valid |
| `receivingAcceptance` | Generic receiving-party acceptance with reviewer, state, conditions and evidence | Legacy `lessorAcceptance` read as alias; write canonical field after approval, keep history entries |
| `readinessSnapshots` | Bounded immutable assessments at package submission, acceptance, handover and closure with source references/digests | New array with size cap; detailed evidence stays in child records |
| `requirements` | Case-specific requirements summary | Detailed items in `transition_requirement` records; summary kept for display |
| `packages` / digital handover | Manifest reference, digest, recipient, verification and receipt | Linked to `transition_package`; legacy `package` fields remain readable |
| `financial` | Add currency, linked settlement record ids, calculated/approved/disputed/settled amounts | Legacy fields remain; missing values stay null and are never treated as zero |
| `responsibilities` / milestones | Add assignee user id, status, due date and notification link | Existing free-text entries remain valid |

### 7.4 Backward-compatibility mapping

| Legacy field/value | Unified behavior |
| --- | --- |
| `caseType: end_of_lease` / `early_termination` / `extension_redelivery` | `transitionType = lease_redelivery`; keep `caseType` and contract lock |
| `caseType: lessor_change` / `lessee_change` | `transitionType = lessor_lessee_transition` |
| `caseType: aircraft_transfer` | Map to `ownership_transfer` only by explicit owner-approved mapping rule or recorded legacy confirmation; do not guess from data |
| `caseType: other` | `transitionType = other_contractual_transition` |
| `contractId` required, frozen | Required and frozen only for lease-based types; other types store contract scope entries; aircraft remains frozen for all types |
| `lessor`, `lessee` | Projected from `parties`; retained as display aliases for old records |
| `lessorAcceptance` | Read as `receivingAcceptance` alias; new writes use the generic field; old histories keep original text |
| Stage keys | Keep all 17 keys to preserve history; UI labels become generic (for example receiving review/decision), and type-specific applicability controls skip/waive actions with approval |
| Existing package/handover/custody/financial/exception records | Unchanged and readable; new fields are additive |

## 8. Proposed lifecycle and workflow

### 8.1 Type-aware lifecycle

- Keep the existing 17 stage keys and linear advance behavior for lease redelivery so current cases and tests remain valid.
- Each transition type has an applicability rule per stage. A stage that is not applicable is skipped only by an approved `waive_stage` action with reason, actor and date, or by a deterministic rule recorded in case history. Skipped stages appear in history and cannot be silently omitted.
- Stage gates become conditional: for example, a lease redelivery still requires lessor decision and conditions; an ownership transfer without a lessor maps the receiving-review/decision gates to the receiving owner or contractual receiver, and does not require a lease contract. Financial and reserve gates apply only when those dimensions are applicable.
- Internal readiness, external receiving acceptance, physical handover, custody change, digital handover and closure remain separate recorded events with separate actor, time, evidence and history entries. None converts automatically into another.
- New information after an assessment must not rewrite the old assessment. A live readiness change flags the current state; a new snapshot/event records the reassessment. Closure and reopening use the same rule.

### 8.2 Stage applicability proposal

| Stage | Lease redelivery | Ownership transfer | Operator transition | Lessor/lessee transition | Other contractual |
| --- | --- | --- | --- | --- | --- |
| case_initiated | Required | Required | Required | Required | Required |
| contract_scope_review | Required | Required (contract scope) | Required | Required | Required |
| redelivery_planning | Required | Required (transition planning) | Required | Required | Required |
| technical_assessment | Required | Required | Required | Required | Conditional |
| physical_inspection | Required | Conditional | Conditional | Conditional | Conditional |
| records_evidence_audit | Required | Required | Required | Required | Required |
| financial_reconciliation | Required | Conditional | Conditional | Required | Conditional |
| internal_readiness_review | Required | Required | Required | Required | Required |
| package_preparation | Required | Required (data/handover package) | Required | Required | Required |
| package_submitted | Required | Conditional | Required | Conditional | Conditional |
| lessor_review (label: receiving review) | Required | Conditional | Conditional | Required | Conditional |
| lessor_decision (label: receiving decision) | Required | Conditional | Conditional | Required | Conditional |
| outstanding_items_resolution | Required | Required | Required | Required | Required |
| handover_preparation | Required | Conditional | Conditional | Conditional | Conditional |
| physical_handover | Required | Conditional | Conditional | Conditional | Conditional |
| final_documentation_settlement | Required | Required | Required | Required | Required |
| closed | Required | Required | Required | Required | Required |

"Conditional" means the stage is skipped only through an approved, recorded applicability decision. This table is a proposed default, not a regulatory statement.

### 8.3 Closure and reopening

- Closure criteria are computed from the applicable dimensions, mandatory requirements, unresolved exceptions and open receiving conditions for the actual transition type. The existing lease closure rules stay as the lease-specific branch.
- Closure records the readiness snapshot, requirement verification state, handover/custody/digital package state, financial state if applicable, and the approving actor.
- Reopening stays approver-only. It preserves the previous closure record, package versions, findings, handover events and history. A reopened case returns to `final_documentation_settlement` as today; later work is appended, never replaces old entries.
- New information that invalidates an earlier assessment sets the live state and requires a new recorded assessment; the old snapshot remains readable.

## 9. Data model, migration and backward compatibility

- Base storage remains `extension_items` JSON. No SQL table migration is required for Phase 1 field additions. New controlled kinds in Phase 2/3 require registration in `lib/control-types.ts`, `lib/controlled.ts`, `lib/approval-labels.ts`, `lib/backup-format.ts` and relevant routes, plus tests.
- No destructive migration and no rewrite of existing case rows in a batch. Legacy rows are read through a normalizer that derives missing `transitionType` from `caseType` and projects old fields. New fields are written only when an approved case action or edit saves the new shape; `schemaVersion` marks the shape.
- Preserve: record IDs, `code`, `state`, etag history, approval bindings, audit entries, evidence snapshots, package metadata, handover, closure, reopen count and append-only history. Never delete or reinterpret old values.
- Backup/restore validation must accept both legacy and unified shapes, and reject malformed new shapes. Test restore of a pre-change backup and a backup containing mixed legacy/new cases.
- API compatibility: keep `/api/redelivery-cases` and `/api/control` kind `redelivery_case` readable; add the unified read route/UI without removing old endpoints until approved. Response shape is additive.
- Rollback plan: since changes are additive JSON fields and new controlled kinds, revert application code and restore from a validated backup for any new kinds created during a rollback window. Document the exact restore procedure in the phase runbook before release.

## 10. Security and permission analysis

| Area | Current control | Gap / risk | Proposed control |
| --- | --- | --- | --- |
| Authentication and workspace membership | `access()` requires authenticated headers and active member | No change proposed | Keep unchanged |
| Role permissions | `rolePermissions`; case save `manage_technical`; case actions `manage_technical` or approver/admin; reopen/waiver/exception approval require approver | New actions and child kinds must not rely on UI checks; N/A decisions for mandatory dimensions are currently allowed without approver | Server-side permission check per action; require approver confirmation for N/A on mandatory dimensions, stage waivers and closure exceptions |
| Aircraft scope | `requireAircraftIdInScope` and `scopedAircraftSet` on read and write | New child records and read API must apply the same scope | Scope every new route/record by case aircraft; add tests for out-of-scope reads/writes |
| Concurrency | Etag check and `domainLock` in `/api/control`; atomic guarded update | New child records and multi-record actions must stay atomic | Single guarded commit per action; idempotency key for receipt/delivery actions that can be retried |
| Approval authority | `policyGate`, `workflowTransition`, no self-approval; ordered approvers | Unchanged permission semantics unless owner approves | Reuse existing approval engine; policy per module already supported through approval settings |
| Evidence | Published `document_versions` only; evidence snapshot; digest verification on strict save | Case package `signed` flag is manual; no manifest verification; file type/size checks only on existing upload routes | Generate manifest from stored version digests and sizes; verify server-side; never claim digital signature or non-repudiation unless cryptographic identity controls exist |
| External party access | Lessor portal token: hashed, active, optional expiry; aircraft-scoped read-only return package | Not case-scoped; risk of exposing data beyond intended case or financial confidentiality | Case-scoped token with explicit case id and minimal read scope; revoke/expiry; no financial fields by default; audit every access |
| Sensitive financial/contract data | Aircraft scope and role permissions | New parties/external access must not expose contract/financial data by default | Separate read scopes; redact by default; explicit owner approval for external exposure |
| Audit integrity | Audit rows and approval bindings; signed chain on self-host per domain audit | Cloudflare/D1 path lacks signed audit chain; audit key placement caveat | Do not overclaim integrity; keep audit entries for every transition action; document deployment difference; optional hardening in Phase 4 security review |
| JSON data integrity | Source-reference checks (`newDependencies`), guarded commits, backup validation | Most extension kinds lack DB-enforced foreign keys (F-01/F-04) | Continue application validation and backup validation; validate every cross-reference on save; no raw client trust |
| File upload | Existing document upload routes validate type/size/signature | New digital package files must reuse those controls | Reuse document pipeline; reject mismatched hashes; cap size/count; server-side checks |

No existing permission is weakened and no new external role is introduced without approval. Any change to permissions, external access or approval authority requires explicit owner approval.

## 11. Developer-selected scenarios

These scenarios are selected to cover all five transition types, conditional rules, history and security. They are not copied from illustrative prompt examples.

| ID | Type | Scenario | Why selected | Key checks |
| --- | --- | --- | --- | --- |
| TS-01 | Lease redelivery | End-of-lease redelivery with conditional acceptance, condition resolution, handover, settlement and closure | Protects existing capability and regression | Existing tests stay green; live gate; closure requires accepted, no open exceptions, custody transferred, zero balance, package |
| TS-02 | Ownership transfer | Sale while aircraft stays with same operator and registration; no lease exists | Proves lease is not a universal prerequisite | Creation succeeds without lease; sale agreement optional; dimensions and closure recorded |
| TS-03 | Ownership transfer | Cross-border sale with registration change and export/import | Tests conditional regulatory transition | Regulatory requirements recorded from verified sources; no hard-coded checklist; evidence required; closure blocked until satisfied |
| TS-04 | Operator transition | New operator takes over operation while owner/lessor keeps ownership; lease exists | Tests operator/records focus and conditional lessor consent | Operator parties, CAMO/records/digital handover required; lessor acceptance conditional; custody unchanged only with approved justification |
| TS-05 | Lessor/lessee transition | Lessee change with contract amendment; acceptance and reserve reconciliation | Tests contract version binding and financial/reserve link | Assessment records contract/amendment version; amendment later does not overwrite earlier basis; reserves reconciled; acceptance recorded |
| TS-06 | Other contractual transition | Documented management or wet-lease arrangement without a lease contract | Tests configurable scope | Documented scope required; requirements derived from scope; no lease prerequisite; conditional dimensions justified |
| TS-07 | Conflict and identity | Two active cases for the same aircraft; sequential cases; related concurrent cases | Tests duplicate/conflict rules | Duplicate active case rejected; sequential closed case allowed; concurrent case allowed only with related link and approver justification; history preserved |
| TS-08 | Historical compatibility | Existing lease redelivery case opened and actioned after upgrade; old backup restored | Tests migration and compatibility | IDs, state, approval, evidence, history and closure preserved; no field lost; restore validates old and new shapes |
| TS-09 | Negative and security | Unapproved contract on lease type; ownership transfer missing receiver; viewer action; out-of-scope aircraft; missing evidence; recorded PASS with live FAIL; stale etag; revoked external token | Tests boundaries and server-side controls | All refused with correct status and message; no partial writes; audit unchanged on failed requests |
| TS-10 | Reopen and reassessment | Closed case reopened after new AD or component expiry; new snapshot recorded | Tests history and live/recorded separation | Previous closure and snapshot remain; live FAIL blocks closure; new assessment appended |

## 12. Testing and verification strategy

- **Unit tests** for each domain module: transition type mapping, conditional validation, duplicate/conflict rules, stage applicability, readiness applicability, snapshot immutability, closure rules, manifest verification.
- **Integration tests** through the real `/api/control` and read API with the SQLite fixture pattern in `tests/controlled-fixture.mjs`: save/submit/review/approve, actions, permissions, source-reference checks, evidence, backup/restore compatibility.
- **Authorization tests**: each role, aircraft scope, external token scope, revoked/expired token, no self-approval.
- **Migration compatibility tests**: legacy rows, mixed backup, restore validation, no rewrite before action.
- **UI tests**: DOM simulation for English-only labels, type-driven creation fields, conditional sections and action visibility. The existing UI test environment error (JSDOM/undici) must be fixed separately or run in a compatible runtime; do not mark the test passed until it actually runs.
- **Regression**: all existing redelivery, lease, return-package, approval and backup tests.
- **Build and CI**: `tsc --noEmit`, production build, CI workflow on the feature branch, followed by browser acceptance on the running app. `finalClosure` remains false until real acceptance is recorded.
- **Actual baseline executed in this Gate 0 session**: five test files passed as listed in Section 0; one UI test file did not start due to the environment error; no source-based check was run because no source changed.

## 13. Requirements traceability matrix

Status values: **Partial** = some capability exists; **Missing** = no capability; **Preserved** = existing capability that the plan must keep. Phase is the proposed implementation phase. Verification is the evidence required before that phase gate closes.

| ID | Requirement | Status now | Phase | Verification method |
| --- | --- | --- | --- | --- |
| TR-01 | Support all five transition types in one framework | Missing (lease-only types) | 1 | Unit + integration tests for each type; UI creation |
| TR-02 | Conditional validation per type; no universal lease prerequisite | Missing | 1 | Unit + integration tests: lease required only where applicable; ownership transfer without lease passes |
| TR-03 | Unified transition case identity and fields | Partial | 1 | Model tests, legacy mapping tests, backup validation |
| TR-04 | Case creation interface with type-driven fields | Missing | 1 | UI integration test and browser acceptance |
| TR-05 | Duplicate and conflicting active transition control; related cases | Missing | 1 | Unit + integration conflict tests |
| TR-06 | Preserve historical redelivery cases and migration | Preserved/Partial | 1 | Legacy fixture, backup restore, no field loss, regression tests |
| TR-07 | Reuse authoritative modules; no duplicate sources | Partial | 1-3 | Source-reference checks and source-map review |
| TR-08 | Type-specific readiness applicability; justified N/A | Missing | 2 | Applicability unit tests; missing data stays PENDING |
| TR-09 | Separate live and recorded readiness; immutable snapshots | Partial | 2 | Snapshot tests; old snapshot unchanged after source change |
| TR-10 | Live derivation for records completeness, physical inspection, regulatory transition, digital handover | Missing | 2 | Derivation tests; no PASS from missing data |
| TR-11 | Inspection and findings linked to existing defect/work-card modules | Missing | 2 | Integration test; no duplicate defect record |
| TR-12 | Technical records completeness and traceability audit | Partial manual | 2 | Records audit tests with source references |
| TR-13 | Contract scope, versions, amendments and conditions across transition types; version used per decision | Partial (lease only) | 3 | Tests binding assessment to contract version; non-lease scope tests |
| TR-14 | Parties, responsibilities and coordination | Partial | 1-3 | Party validation and assignment tests |
| TR-15 | Financial reconciliation linked to settlements/invoices/reserves; currency and amount states | Partial | 3 | Integration tests with settlement records; no null treated as zero |
| TR-16 | Custody, possession, operational control, risk/insurance separation | Partial | 3 | Custody tests; separate from acceptance and handover |
| TR-17 | Physical handover with checklist, items, representatives and evidence | Partial | 3 | Handover tests; historical event preserved |
| TR-18 | Digital handover manifest with SHA-256, recipient, receipt, verification, acceptance, versions | Missing | 3 | Manifest integrity tests; tamper detection; version history |
| TR-19 | Conditional regulatory transition requirements from verified sources | Missing | 2-3 | Requirement tests; source citation for each regulatory item |
| TR-20 | Receiving-party acceptance separate from internal readiness and physical handover | Partial | 2-3 | State-model tests; no automatic conversion |
| TR-21 | Notifications, milestones, escalations and review requests | Missing for transitions | 3 | Notification tests with role/permission recipients |
| TR-22 | Final transition report with current vs historical data | Missing | 4 | Report tests for each type; deterministic output |
| TR-23 | Type-specific closure and reopening; preserve history | Partial | 4 | Closure tests per type; reopen tests; old snapshots preserved |
| TR-24 | Security and authorization review | Partial | 4 | API authorization tests; external token tests; review checklist |
| TR-25 | Data integrity, auditability and idempotency | Partial | 1-4 | Guarded commit tests, audit entries, retry/idempotency tests |
| TR-26 | Safe migration and backup compatibility | Preserved | 1, 4 | Restore old and mixed backups; rollback runbook |
| TR-27 | Automated tests for all phases | Partial | 1-4 | Unit, integration, API, authorization, backup, UI tests in CI |
| TR-28 | Documentation and traceability updates | Partial | 1-4 | Updated architecture, API, lifecycle, permissions and matrix docs |
| TR-29 | English-only new/modified operational UI | Partial | 1-4 | English UI tests; no new Arabic operational text |
| TR-30 | No duplicate sources; no permission weakening; preserve existing data | Preserved in plan | 1-4 | Source-map review; permission diff review; backup and audit unchanged |

## 14. Phased implementation plan and gates

Each phase starts only after the previous gate is approved. do not commit directly to `main`; use a feature branch and keep the existing working state. No merge, deploy or release without explicit approval.

| Phase | Scope | Deliverables | Exit criteria / gate |
| --- | --- | --- | --- |
| Gate 0 (this report) | Investigation, research status, gap analysis, architecture, plan | This report and owner decisions on open questions | User approval required. Recommended precondition: re-run external research and verify sources before rule coding |
| Phase 1 (Gate 1) | Unified model in place, five transition types, conditional validation, parties snapshot, conflict rules, case creation UI, unified read API, backup compatibility | Model/validation code, route, UI tab English, tests, docs, traceability update | Unit/integration/UI tests pass; legacy compatibility tests pass; typecheck/build pass; no schema migration; no permission weakening |
| Phase 2 (Gate 2) | Type-aware readiness applicability; fill four live dimensions; snapshots; inspection/findings linked to existing modules; records audit; receiving acceptance generalized | Readiness engine, new child record kinds, UI readiness/requirements display, tests, docs | All five types have applicability tests; live vs recorded proven; N/A requires approval; regression passes |
| Phase 3 (Gate 3) | Contract scope/amendment binding, parties/assignments, financial links and currency, custody/possession details, physical handover checklist, digital handover package manifest/receipt/verification, regulatory requirement records, notifications/milestones | New modules and controlled kinds, UI workflows, API, tests, docs | End-to-end flow per type passes; manifest tamper detected; notifications respect permissions; backup validation covers new kinds |
| Phase 4 (Gate 4) | Final report, type-specific closure/reopen, security review, data-integrity verification, migration/restore verification, full regression/CI, delivery report | Report engine, security and restore evidence, documentation, requirements matrix, known limits | All approved requirements verified; CI passes; browser acceptance and any required operational acceptance recorded; finalClosure remains false until those are complete |

## 15. Risks, assumptions and unresolved questions

### 15.1 Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| External research could not be executed; regulatory provisions are unverified | Wrong hard-coded regulatory rules could be presented as requirements | Do not hard-code regulatory rules before source verification; store requirement records with cited sources; re-run research before Phase 1 validation and Phase 2/3 regulatory work |
| Existing UI integration test cannot start due to JSDOM/undici environment error | UI regressions cannot be verified | Fix or isolate the environment issue before Phase 1 UI work; keep the failure visible; run browser checks later |
| Backward-compatible evolution of shared validation breaks existing lease cases or tests | Regression and data loss risk | Additive fields, legacy mapping on read, keep existing tests as regression, mixed backup tests, no batch rewrite |
| JSON records lack database-enforced references for these kinds | Orphan or mismatched links | Server-side source-reference checks, backup validation, no client trust; document F-01/F-04 limit |
| Record size limit (400 KB per control write) | Large cases, inspection or package data could fail to save | Keep large child data in dedicated controlled records; cap snapshot/array sizes; test limits |
| Audit integrity differs by deployment | Overstated compliance claim | State actual deployment protection; keep audit entries; address in Phase 4 security review |
| Mixed Arabic/English UI content | New operational screens may show Arabic in English mode | New/modified UI English-only; keep i18n tests; translate existing redelivery labels as part of the UI work |
| Scope is large across four phases | Partial delivery | Strict phase gates; each phase independently verified; no phase starts before approval |
| External party access and financial confidentiality | Data exposure | Case-scoped revocable tokens, read-only least privilege, no financial data by default, explicit owner approval |
| Currency and financial semantics missing | Misstated balances | Require currency, keep null distinct from zero, link to settlement records, test calculations |

### 15.2 Assumptions

- AeroPlan remains a single-workspace application for this work; no multi-tenant redesign is included.
- The existing controlled-record, approval, evidence, backup and audit patterns remain the platform base.
- Existing stored `redelivery_case` rows are all lease-based and keep their current `caseType`, states and history.
- The owner has approved the previous redelivery work and wants it evolved, not replaced or restarted.
- No production data will be modified during implementation and verification; tests use synthetic fixtures.
- Browser and operational acceptance remain separate from automated tests and are not claimed until performed.

### 15.3 Unresolved questions for owner decision

1. **Storage identity:** Do you approve keeping the internal controlled kind `redelivery_case` (with a documented unified model) to preserve IDs, approvals and backup compatibility, while the module, UI and read API are named Aircraft Transition Management? Alternative: new kind with explicit migration, higher risk.
2. **Legacy `aircraft_transfer` mapping:** Should legacy `caseType: aircraft_transfer` map to `ownership_transfer`, `operator_transition`, or require explicit per-case confirmation during upgrade? Recommendation: explicit confirmation at first edit, default read label "Legacy aircraft transfer".
3. **Approval of non-applicable dimensions and stage skips:** Should N/A on mandatory dimensions, stage waivers and closure exceptions require approver confirmation? Recommendation: yes.
4. **Non-lease contract records:** Is a contract reference plus published evidence (document) sufficient for ownership/operator/other contractual scope, or do you want a new controlled `transition_contract` record type? Recommendation: reference + evidence first; add structured kind only if the contract scope list needs independent approval workflow.
5. **External party access:** Do you want case-scoped external tokens (for receiving party review/acceptance) in addition to the existing aircraft-scoped lessor portal? Recommendation: yes, in Phase 3, read-only and least-privilege.
6. **Research precondition:** Do you approve starting Phase 1 only after external references are re-run and verified, or do you want Phase 1 data-model/UI work to start while regulatory requirement content waits for verified sources? Recommendation: re-run research first; allow Phase 1 structural work only if you explicitly accept that regulatory rule content is deferred.

## Approval request

Gate 0 is complete as a repository-based assessment, architecture and plan. No code, database schema, migration, permission or application behavior was changed. The only new file is this report.

Please review this report and answer Section 15.3. Phase 1 must not start until you approve Gate 0. If you approve with the recommended research precondition, the next step is to re-run the external research, record the verified references, then start Phase 1 on a feature branch with the first Gate 1 deliverable.
