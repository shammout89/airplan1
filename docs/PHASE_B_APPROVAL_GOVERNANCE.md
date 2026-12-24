# Phase B — Approval Governance

## Scope of this implementation slice

This branch begins the approved Phase B governance work without changing database schema, production data, or deployment configuration.

### Named approver chain safeguards

- A request submitter cannot be included in the named approver chain for that request.
- All named approvers must be active workspace members when the request is submitted.
- Before each named review or approval step, every still-pending approver is checked again against active workspace membership.
- A member who has already completed their review step is not revalidated as a pending approver, so later deactivation does not invalidate completed decisions.
- If a pending named approver is no longer active, the operation fails closed with a conflict response. The workflow does not silently skip that person or allow another actor to impersonate them.

## Existing behavior preserved

- The submitted approval policy remains frozen in `approval_bindings`.
- The ordered named-approver sequence remains unchanged.
- The role-based workflow remains unchanged.
- Task approval remains in its specialized engine.
- AD/component compliance and acceptance workflows remain specialized.
- No schema migration is introduced in this slice.

## Audited named-approver reassignment

The detailed Phase B reassignment design is documented in [PHASE_B_APPROVER_REASSIGNMENT.md](./PHASE_B_APPROVER_REASSIGNMENT.md). It preserves the frozen original approver chain and uses compare-and-swap plus the existing append-only audit log; no schema migration is required.

## Follow-up work within Phase B

1. Design and implement an audited, permission-controlled reassignment procedure for an unavailable pending approver. Reassignment must preserve the original frozen policy and record who changed the pending assignment, when, why, and which user replaced whom.
2. Complete the API route authorization matrix, including return/reject/reopen and specialized workflows.
3. Verify requester independence and permission checks across every specialized path.
4. Align audit evidence and notification semantics without treating notifications as decision evidence.
5. Add integration tests for role changes, membership deactivation, reassignment, retries, stale evidence, and concurrent decisions.

## Validation

The approval registry integration test includes unit-level checks for active membership validation, including the rule that already-completed approvers are not part of the remaining chain.

## Status (verified 2026-12-24)

Phase B Approval Governance implementation and verification complete. All named-approver chain safeguards, reassignment, audit integrity, notification rerouting, and specialized engine independence are implemented and covered by regression tests (approval-registry 152, approval-policy-module 73, approval-policy-ordered 59, approval-return-permissions 22, approval-reassignment 27, task-approval-policy 204, ad-compliance-post 90, component-compliance 35, advanced-domain 34, advanced 361). Lint gate: 3123 errors / 190 warnings vs baseline 3247 / 193 (PASS). Production build: PASS. No schema migration. es-toolkit advisory resolved (installed 1.53.2 >= patched 1.53.1). Phase B is VERIFIED COMPLETE pending owner authorization to mark CLOSED.

This document describes the verified Phase B state. Completed Phase A and GitHub Actions Audit deliverables remain untouched.

## Phase B – Approval Governance: CLOSED

- Closure date: 2026-12-24.
- Original scope: Approval Governance — named approver chain safeguards, audited reassignment, immutable audit verification, notification rerouting, compare-and-swap concurrency protection, preservation of completed decisions on deactivation, and separation of Task/Compliance/Acceptance specialized engines. No schema migration.
- Previously implemented: Active named-approver validation, requester exclusion from own chain, revalidation of pending approvers, preservation of completed decisions, controlled reassignment, frozen original chain preservation, append-only audit events, immutable audit verification, CAS concurrency protection, notification rerouting, specialized engine separation (Task, Compliance, Acceptance).
- Final verification evidence: approval-registry 152, approval-policy-module 73, approval-policy-ordered 59, approval-return-permissions 22, approval-reassignment 27, task-approval-policy 204, ad-compliance-post 90, component-compliance 35, advanced-domain 34, advanced 361 — all PASSED. Lint gate: 3123/190 vs 3247/193 PASS. Build: PASS. TypeScript: PASS. Consistency: PASS.
- Final GitHub Actions run: 51623661337 (commit a59aed3) — success, 31/31 steps.
- Final commit hash: a59aed331693246de50748c7515e81bea0b39cb5 (documentation correction commit to follow).
- No application code or approval permissions were changed in this closure task.
- Phase A remains closed and untouched.
- GitHub Actions Audit (commit c843ab5, report docs/GITHUB_ACTIONS_FAILURE_AUDIT_FINAL.md) remains closed and untouched.
- Return, Reject, and Reopen behavior remains unchanged.
- Remaining unrelated AeroPlan work: operational acceptance items (SLO 7-day monitoring, company-data sign-off, NVDA 5 dialogs, 62 acceptance cases, independent review, owner sign-off), owner decision on unifying return/reject notifications for modules that bypass the policy engine.
- No next phase was automatically started.
- Overall project finalClosure remains false.
