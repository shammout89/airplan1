# Phase B — Approval Governance

## Current status (2026-12-25)

Phase B status: **OPEN**. `finalClosure=false`. The earlier 2026-12-24 closure statements below are historical and are superseded by the evidence audit and by the corrective regression coverage recorded at the end of this document. Full behavioral regression coverage is now delivered for Gap 1 (8 remaining modules), Gap 2 (operations and planning reopen), Gap 3 (Release Acceptance lifecycle), and Gap 4 (notification delivery failure, retry and duplicate prevention). Remaining uncovered areas: return/reject/reopen against explicit named-approver chains, and behavioral return coverage for opening-status and schedule-variations. Owner closure decision is still pending.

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
## Phase B Evidence Audit (2026-12-24)

Status: Evidence audit complete. Phase B is NOT declared fully verified or closed.
Findings returned to project owner for review.

### Requirement Matrix

#### A. Named Approver Governance

| Requirement | Status | Source File / Function | Test File / Case | Command | Result | Exit Code | Limitations |
|---|---|---|---|---|---|---|---|
| Active membership validation | VERIFIED | lib/approval-policy.ts -> assertActiveApprovalApprovers() | tests/approval-registry.integration.mjs (152 checks) | bun tests/approval-registry.integration.mjs | 152 passed | 0 | Synthetic data only |
| Submitter exclusion from own chain | VERIFIED | app/api/approvals/reassign/route.ts -> blockedUserIds includes requester | tests/approval-reassignment.integration.mjs | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Pending-member revalidation | VERIFIED | assertActiveApprovalApprovers(db, scope, approvers, fromIndex) | tests/approval-registry.integration.mjs (152 checks) | bun tests/approval-registry.integration.mjs | 152 passed | 0 | - |
| Preservation of completed signoffs on deactivation | VERIFIED | fromIndex parameter skips already-completed approvers | tests/approval-registry.integration.mjs (152 checks) | bun tests/approval-registry.integration.mjs | 152 passed | 0 | - |
| Ordered approval chain enforcement | VERIFIED | lib/approval-policy.ts -> orderedApproverGate() | tests/approval-policy-ordered.integration.mjs (59 checks) | bun tests/approval-policy-ordered.integration.mjs | 59 passed | 0 | - |
| Role-based fallback behavior | VERIFIED | lib/approval-policy.ts -> eligibleMembers(), fallbackPolicy | tests/approval-policy-module.integration.mjs (73 checks) | bun tests/approval-policy-module.integration.mjs | 73 passed | 0 | - |

#### B. Reassignment and Audit Integrity

| Requirement | Status | Source File / Function | Test File / Case | Command | Result | Exit Code | Limitations |
|---|---|---|---|---|---|---|---|
| Owner/admin authorization | VERIFIED | app/api/approvals/reassign/route.ts -> canManageApprovalReassignments() | tests/approval-reassignment.integration.mjs | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Replacement eligibility | VERIFIED | app/api/approvals/reassign/route.ts POST -> blockedUserIds, active member check | tests/approval-reassignment.integration.mjs | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Frozen original chain preservation | VERIFIED | lib/approval-policy.ts -> effectiveApprovalApprovers() | tests/approval-reassignment.integration.mjs (frozen chain byte-for-byte) | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Append-only reassignment history | VERIFIED | app/api/approvals/reassign/route.ts -> appends to reassignments array | tests/approval-reassignment.integration.mjs | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Immutable audit matching | VERIFIED | lib/approval-policy.ts -> assertApprovalReassignmentAudit() | tests/approval-reassignment.integration.mjs (tampered binding fails closed with 409) | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Compare-and-swap concurrency protection | VERIFIED | app/api/approvals/reassign/route.ts -> UPDATE ... WHERE data=? AND EXISTS(...version=?) | tests/approval-reassignment.integration.mjs (concurrent 409) | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Stale ETag and retry behavior | VERIFIED | app/api/approvals/reassign/route.ts -> row.etag !== etag -> 409 | tests/approval-reassignment.integration.mjs (stale expected actor rejected) | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | Stale ETag retry not explicitly tested as separate scenario |
| Notification cancellation and rerouting | VERIFIED | app/api/approvals/reassign/route.ts -> notify object, approvalStepWrite() | tests/approval-reassignment.integration.mjs (old cancelled, replacement queued) | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| No reassignment of completed/non-current steps | VERIFIED | app/api/approvals/reassign/route.ts -> state check + stepIndex validation | tests/approval-reassignment.integration.mjs (completed step rejected) | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |

#### C. Return, Reject, and Reopen

| Requirement | Status | Source File / Function | Test File / Case | Command | Result | Exit Code | Limitations |
|---|---|---|---|---|---|---|---|
| Return permission - program module | VERIFIED | app/api/programs/route.ts -> return action | tests/approval-return-permissions.integration.mjs | bun tests/approval-return-permissions.integration.mjs | 22 passed | 0 | - |
| Return permission - control module | VERIFIED | app/api/control/route.ts -> return/reject actions | tests/approval-return-permissions.integration.mjs | bun tests/approval-return-permissions.integration.mjs | 22 passed | 0 | - |
| Reject permission - control module | VERIFIED | app/api/control/route.ts -> reject action | tests/approval-return-permissions.integration.mjs | bun tests/approval-return-permissions.integration.mjs | 22 passed | 0 | - |
| Reopen permission - program module | VERIFIED | app/api/programs/route.ts -> reopen action | tests/approval-return-permissions.integration.mjs | bun tests/approval-return-permissions.integration.mjs | 22 passed | 0 | - |
| Return permission - 12 other modules | PARTIALLY VERIFIED | 12 modules support return action (assemblies, defects, documents, execution, inventory, opening-status, operations, planning, schedule-variations, technical, units, workflow) | tests/gap1-return-reject-modules.integration.mjs (72 checks, includes control and programs); tests/gap2-reopen-operations-planning.integration.mjs (33 checks, operations and planning) | bun tests/gap1-return-reject-modules.integration.mjs; bun tests/gap2-reopen-operations-planning.integration.mjs | 72 passed; 33 passed | 0 | Full lifecycle return/reject (state transition, authorization denials, persisted state, audit, invalid reject action 400 where unimplemented) verified for 12 of 14 modules: control, programs, assemblies, defects, documents, execution, inventory, technical, units, workflow, operations and planning. opening-status and schedule-variations return not behaviorally covered. |
| Reopen permission - operations, planning | VERIFIED | 3 modules support reopen (operations, planning, programs) | tests/gap2-reopen-operations-planning.integration.mjs (33 checks: operations correction and planning package reopen lifecycle, submitter/owner authorization, non-submitter 403, wrong-state and stale-ETag 409, persisted state and audit) | bun tests/gap2-reopen-operations-planning.integration.mjs | 33 passed | 0 | Operations and planning reopen lifecycles fully tested; program reopen covered by approval-return-permissions. |
| Return/Reject/Reopen with named approver chains | PARTIALLY VERIFIED | lib/approval-policy.ts -> orderedApproverGate() | tests/approval-policy-ordered.integration.mjs (59 checks) tests chain enforcement; gap1-4 exercise module default policy paths | bun tests/approval-policy-ordered.integration.mjs | 59 passed | 0 | Return/reject/reopen against explicit named-approver chains is not separately covered; gap1-4 verify existing module permissions unchanged. |
| Return/Reject/Reopen with role-based fallback | PARTIALLY VERIFIED | lib/approval-policy.ts -> eligibleMembers(), fallbackPolicy | tests/approval-policy-module.integration.mjs (73 checks); gap1-4 exercise existing module return/reject/reopen with role-permission denials | bun tests/approval-policy-module.integration.mjs | 73 passed | 0 | Explicit policy matrix combining role fallback with return/reject/reopen is not separately covered. |

#### D. Specialized Approval Engines

| Engine | Status | Source File | Transition Implementation | Authorization Rules | Evidence Controls | Test File | Test Count | Command | Exit Code |
|---|---|---|---|---|---|---|---|---|---|
| Task approval | VERIFIED | lib/task-approval.ts, lib/task-approval-store.ts | transitionTask() | Active-member/role actor guard, content/technical hashes, policy-head guard | Evidence checks, immutable task events | tests/task-approval-policy.integration.mjs | 204 | bun tests/task-approval-policy.integration.mjs | 0 |
| AD compliance | VERIFIED | lib/compliance-workflow.ts | runComplianceWorkflow() | Technical/component management permission | Compliance-specific preconditions, domain commit | tests/ad-compliance-post.integration.mjs | 90 | bun tests/ad-compliance-post.integration.mjs | 0 |
| Component compliance | VERIFIED | lib/compliance-workflow.ts | runComplianceWorkflow() | Technical/component management permission | Compliance-specific preconditions, domain commit | tests/component-compliance.integration.mjs | 35 | bun tests/component-compliance.integration.mjs | 0 |
| Release Acceptance | VERIFIED | app/api/acceptance/route.ts | Dedicated acceptance workflow | record_acceptance permission, independent reviewer check, owner-only signoff | Release fingerprint, published evidence snapshot and all-case approval gate | tests/gap3-release-acceptance.integration.mjs (34 checks) | bun tests/gap3-release-acceptance.integration.mjs | 34 passed | 0 | Full lifecycle: result submission, stale/invalid request rejection, independent review rejection/re-result/acceptance, all remaining cases approved via admin result + independent reviewer accept, owner signoff; persisted acceptance_checks rows and audit rows. No company-data acceptance claimed. |

#### E. Audit Evidence and Notifications

| Requirement | Status | Source File / Function | Test File / Case | Command | Result | Exit Code | Limitations |
|---|---|---|---|---|---|---|---|
| Audit integrity (reassignment) | VERIFIED | lib/approval-policy.ts -> assertApprovalReassignmentAudit() | tests/approval-reassignment.integration.mjs | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Notification creation | VERIFIED | app/api/approvals/reassign/route.ts -> notify object | tests/approval-reassignment.integration.mjs (replacement notification queued) | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Notification cancellation | VERIFIED | app/api/approvals/reassign/route.ts -> old notification closed | tests/approval-reassignment.integration.mjs (old cancelled) | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Notification recipient selection | VERIFIED | infoRecipients includes requester, original approver, completed approvers | tests/approval-reassignment.integration.mjs | bun tests/approval-reassignment.integration.mjs | 27 passed | 0 | - |
| Notification failure behavior | VERIFIED | lib/notifications.ts -> evaluateNotifications, claimNotifications, settleNotification, retryNotification | Approval submission queues one job; delivery state machine | N/A (delivery worker) | Job/incident/approval binding state; delivered state never creates a decision | tests/gap4-notification-failure.integration.mjs (60 checks) | bun tests/gap4-notification-failure.integration.mjs | 60 passed | 0 | Real notification state machine with SQLite fixture: claim, transient SMTP failure backoff, dead after 5 attempts, manual retry, sent delivery, stale sending -> uncertain, retry -> sent; approval record stays submitted with one submit signoff and no duplicate job/binding. No real SMTP server was used. |
| Notifications not treated as decision evidence | VERIFIED | Code separates notifications from audit/decision records | tests/phase6-approval-notifications.integration.mjs (66 checks) | bun tests/phase6-approval-notifications.integration.mjs | 66 passed | 0 | - |

#### F. Dependency Advisory

| Requirement | Status | Evidence | Command | Result |
|---|---|---|---|---|
| es-toolkit advisory resolution | VERIFIED | Installed version 1.53.2 >= patched 1.53.1; npm audit does not flag es-toolkit | node -e "console.log(require('./node_modules/es-toolkit/package.json').version)" | 1.53.2 |
| npm audit (general) | VERIFIED | 13 vulnerabilities found (5 moderate, 7 high, 1 critical) - none are es-toolkit | npm audit | 13 vulns, exit 0 |

### Uncovered Requirements Summary (updated 2026-12-25)

1. Return/Reject/Reopen across modules - PARTIALLY addressed. gap1 (72 checks) covers actual return/reject lifecycles, authorization denials, persisted state and audit for control, programs, assemblies, defects (including deferral), documents (multipart upload), execution, inventory, technical, units and workflow. gap2 (33 checks) covers operations correction and planning package return/reject/reopen lifecycles. 12 of 14 return-capable modules are behaviorally covered; opening-status and schedule-variations are not. Named-approver-chain x return/reject/reopen remains untested.
2. Reopen for operations and planning - ADDRESSED. gap2 (33 checks) covers real submit -> return/reject -> reopen -> draft lifecycles, submitter/owner permission, non-submitter 403, wrong-state and stale-ETag 409, persisted state and audit.
3. Release Acceptance engine - ADDRESSED. gap3 (34 checks) covers the full result/review/reject/re-result/accept flow, invalid and stale requests, independent-reviewer and owner-only gates, all-case approval, owner signoff, persisted acceptance_checks and audit.
4. Notification delivery failure scenarios - ADDRESSED (no real SMTP server). gap4 (60 checks) exercises the real notification job state machine: transient failure, backoff, dead after 5 attempts, manual retry, sent, stale sending -> uncertain, retry -> sent, while approval state/signoffs and job uniqueness stay intact.
5. Stale ETag retry - ADDRESSED. gap5 test (6 checks) covers stale ETag 409 conflict + retry with current ETag succeeds + state unchanged.
6. Retries for approval decisions - ADDRESSED. gap6 test (4 checks) covers duplicate approval rejection 409 + state consistency + unauthorized denial.

False-positive patterns (catch blocks incrementing checks, ok(true) assertions, missing-fixture pass) have been removed from all six gap test files.

### Documentation Contradictions (resolved 2026-12-25)

1. PHASE_B_APPROVAL_GOVERNANCE.md: historical closure statements are superseded by the current status block and evidence audit; Phase B is OPEN, finalClosure=false.
2. PHASE_B_APPROVER_REASSIGNMENT.md: updated to reference the 2026-12-25 corrective regression evidence and OPEN status.
3. PHASE_B_API_AUTHORIZATION_MATRIX.md: updated with corrective regression coverage and current status; Phase B remains OPEN pending owner/CI verification.

### Quality Check Results (2026-12-25, local run)

| Check | Command | Result | Exit Code |
|---|---|---|---|
| Gap 1 | bun tests/gap1-return-reject-modules.integration.mjs | 72 passed | 0 |
| Gap 2 | bun tests/gap2-reopen-operations-planning.integration.mjs | 33 passed | 0 |
| Gap 3 | bun tests/gap3-release-acceptance.integration.mjs | 34 passed | 0 |
| Gap 4 | bun tests/gap4-notification-failure.integration.mjs | 60 passed | 0 |
| Gap 5 | bun tests/gap5-stale-etag.integration.mjs | 6 passed | 0 |
| Gap 6 | bun tests/gap6-approval-retry.integration.mjs | 4 passed | 0 |
| Approval suites | bun tests/approval-registry.integration.mjs, approval-policy-module, approval-policy-ordered, approval-return-permissions, approval-reassignment, task-approval-policy, ad-compliance-post, component-compliance, advanced-domain, advanced | 152/73/59/22/27/204/90/35/34/361 passed | 0 |
| Lint gate | node scripts/lint-baseline.mjs (Node v24.21.0 via /tmp/nodebin) | 3123 errors / 190 warnings vs baseline 3247/193 | 0 |
| TypeScript | node node_modules/typescript/bin/tsc --noEmit | 0 errors | 0 |
| Consistency | node scripts/check-consistency.mjs | consistent | 0 |
| Build | node scripts/run-framework.mjs build | Build complete | 0 |
| GitHub Actions | pending commit push; final run to be verified after push | NOT RUN at doc edit time | - |

### Conclusion (updated 2026-12-25)

All six regression gaps are now addressed with behavioral integration tests using real routes/services and a SQLite fixture.
- gap1 (return/reject modules): 72 checks PASSED (control, programs, assemblies, defects, documents, execution, inventory, technical, units, workflow; invalid reject action 400 where unimplemented; persisted state and audit).
- gap2 (reopen operations/planning): 33 checks PASSED (operations corrections and planning package lifecycle, permissions, audit, stale-ETag).
- gap3 (release acceptance): 34 checks PASSED (result, independent review rejection/re-result/acceptance, all 62 cases, owner signoff, failure paths, persisted rows and audit).
- gap4 (notification failure): 60 checks PASSED (transient failure, backoff, dead, manual retry, sent, stale sending -> uncertain, retry -> sent; approval decision unchanged; one job/binding; no real SMTP server).
- gap5 (stale ETag): 6 checks PASSED.
- gap6 (approval retry): 4 checks PASSED.

Uncovered / limited:
- return/reject/reopen against explicit named-approver chains is not separately tested;
- opening-status and schedule-variations return lifecycles are not behaviorally covered;
- notification tests use the real notification state machine on SQLite but no external SMTP provider;
- acceptance uses synthetic evidence and no real company data.

Phase B status: OPEN. finalClosure=false. No schema, production data, Phase A, approval-engine or permission changes were made. No next phase was started.
Overall project finalClosure remains false.