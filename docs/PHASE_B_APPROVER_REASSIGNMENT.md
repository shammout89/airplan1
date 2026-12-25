# Phase B — Audited named-approver reassignment

## Status

Status: IMPLEMENTED AND VERIFIED (2026-12-24). The API is `GET/POST /api/approvals/reassign`, and workspace governance users receive a global management panel through `ApprovalAccessProvider`.

## Verification

- approval-reassignment integration test: 27 checks passed (frozen chain, owner/admin gate, active replacement, step continuity, audit, notifications, effective UI actions, concurrency).
- approval-registry: 152 passed; approval-return-permissions: 22 passed; approval-policy-ordered: 59 passed.
- Lint gate PASS; build PASS; GitHub Actions run 51623661337 (commit a59aed3): success, 31/31 steps (final Phase B documentation commit). Earlier run 51600355952 (commit c843ab5) also passed.
- No schema migration; original chain preserved byte-for-byte.

Phase B corrective regression update (2026-12-25): gap1 72, gap2 33, gap3 34, gap4 60, gap5 6, gap6 4 checks PASSED locally. See docs/PHASE_B_APPROVAL_GOVERNANCE.md for the updated evidence matrix. Remaining evidence closure (2026-12-25 second increment, Node v24.21.0): opening-status return 36, schedule-variation return 40, named-chain x return/reject/reopen 105 (verifies frozen approval-chain integrity across Return/Reject/Reopen; does not exercise reassignment during those actions), notification transport integration 94 checks; all six gap tests re-verified under Node v24.21.0 and now invoked by `.github/workflows/docker.yml` step `Run Phase B approval and notification integration tests`. Named-chain reassignment remains unchanged; Return/Reject are still not restricted to the pending named approver, and no permissions changed. Phase B remains OPEN (finalClosure=false) pending owner closure decision. GitHub Actions run 51739138514 (commit e877753): success, 31/31 steps. GitHub Actions run 51745326908 (commit 4e5d808): success, 32/32 steps; new step `Run Phase B approval and notification integration tests` succeeded. The final documentation commit's own run is verified in the delivery report. The implementation deliberately uses the existing `approval_bindings` JSON record and append-only `audit` log; it does not require a new table, migration, or production-data rewrite.

## Regulatory and product basis

- EASA AMC1 145.A.55 expects maintenance records to remain traceable and retrievable, and computer record systems to include safeguards against unauthorised alteration. It does not prescribe a named-approver reassignment workflow.
- FAA AC 120-78B describes electronic-record and signature controls including unique signer identity, authentication, sole control, intent, deliberate action, non-repudiation, and permanence. It is guidance, not a regulation, and it does not prescribe this application's reassignment procedure.
- Therefore, the reassignment mechanism below is a product-governance control designed to preserve traceability and signer accountability. It is not represented as an EASA/FAA-mandated workflow, nor as a certifying-staff authorization.

Official references:
- EASA Easy Access Rules for Continuing Airworthiness, AMC1 145.A.55: https://www.easa.europa.eu/en/document-library/easy-access-rules/online-publications/easy-access-rules-continuing-airworthiness
- FAA AC 120-78B: https://www.faa.gov/regulations_policies/advisory_circulars/index.cfm/go/document.information/documentID/1043396

## Data model

The original frozen `approval_bindings.data.approvers` array is never rewritten.

A reassignment appends one event to `approval_bindings.data.reassignments`:

- `eventId`
- `stepIndex` (zero-based position in the frozen chain)
- `fromApproverId`
- `toApproverId`
- `actorId` and `actorEmail`
- `reason`
- `createdAt`
- `sourceEtag`
- `policySettingId`

The existing `audit` table receives a corresponding human-readable append-only event containing the same event ID and decision details. The audit-integrity layer protects audit rows from update/delete and anchors the event in the existing audit chain. Every use of a reassigned chain verifies that each embedded event exactly matches its immutable audit entry; a mismatch fails closed with HTTP 409. The binding retains the original chain and the sequence of effective substitutions.

## Effective chain

The effective chain is calculated from the original frozen approvers plus reassignment events in append order. Each event must replace the approver currently assigned at its `stepIndex`; a later reassignment of the same step must name the previous replacement as `fromApproverId`.

No event may alter a completed step. Only the currently pending step can be reassigned. A replacement who later becomes unavailable may be replaced again, producing another event.

The shared policy gate, `myApprovalSteps`, `managedApprovalTargets`, the reassignment queue, and approval notification routing use the same effective-chain helper. The task engine and acceptance workflow remain separate and are not routed through this mechanism.

## Authorization and eligibility

- Only the workspace owner or an active workspace administrator with the existing `manage_members` permission may reassign.
- Reassignment is allowed only while the target is `submitted` or `reviewed`, and only for the currently pending named approver.
- The replacement must be an active member of the same workspace. A workspace administrator must also have full aircraft scope to initiate reassignment; the workspace owner is always eligible.
- The replacement cannot be the requester/submitter, the reassignment actor, any previous signoff actor, or another member already present in the effective chain.
- A non-empty reason is mandatory (10–1,000 characters).
- Role-based fallback policies with no named approver list are not reassigned through this endpoint.

## Concurrency and persistence

The operation uses compare-and-swap on the exact `approval_bindings.data` value plus the target record's expected state and ETag and the workspace write-version. The binding update, audit insert, cancellation of the old pending notification, and creation of the replacement notification are committed in one database batch. If a signoff or another reassignment wins the race, the stale operation returns HTTP 409 and creates no audit or notification event.

The existing binding update is limited to appending the reassignment event; it does not change `approvers`, `settingId`, or prior signoffs. The audit event is written only when the compare-and-swap update succeeds.

## Notifications

- Cancel the old pending email job and close the old in-app pending notification.
- Send the pending action to the replacement only.
- Send an informational reassignment notice to the original approver, requester, and already-completed approvers as applicable.
- Notifications are delivery aids, not evidence of a review or approval.

## Implemented surfaces

- `GET /api/approvals/reassign` returns pending named-approver steps and active member candidates to the workspace owner or an administrator with `manage_members` and full aircraft scope.
- `POST /api/approvals/reassign` performs the compare-and-swap, audit append, and notification reroute.
- `ApprovalReassignmentCenter` is dynamically loaded by `ApprovalAccessProvider`, so the admin panel is not part of the initial static UI bundle.

## Regression tests

1. Owner/admin can reassign; ordinary reviewer/approver cannot.
2. Inactive, cross-workspace, submitter, reassignment actor, prior signoff actor, and duplicate-chain replacements are rejected.
3. Original frozen approvers remain byte-for-byte unchanged.
4. The replacement sees the pending step; the former approver no longer sees the action.
5. The replacement can perform the expected review/approval; the former approver receives 403.
6. Reassignment of a completed or non-current step is rejected.
7. Missing/short reason is rejected.
8. Audit event includes old/new approver, actor, reason, step, target, source ETag, and timestamp.
9. Old notification is cancelled; replacement notification is queued.
10. A stale/concurrent reassignment returns 409 and does not create duplicate events.
11. A second reassignment of the same pending step appends a new event with a continuous from/to chain.
12. Task and acceptance workflows remain unaffected.

## Explicit boundaries

- No database schema migration is needed; existing `approval_bindings.data`, `audit`, and `planning_mutex` are reused.
- No production data is changed by the design or tests.
- The original approval policy is not edited; only a separately auditable reassignment history is appended.
- This workflow does not grant regulatory certifying-staff authority or authorize CRS issuance.
