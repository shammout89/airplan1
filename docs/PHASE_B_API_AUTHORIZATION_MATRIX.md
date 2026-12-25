# Phase B — API authorization and workflow matrix

Status: source review and verification complete (2026-12-24); corrective regression coverage and remaining evidence Areas A–D added (2026-12-25). Phase B remains OPEN pending owner closure decision; finalClosure=false.

## Verification

- All regression integration tests pass: approval-registry 152, approval-policy-module 73, approval-policy-ordered 59, approval-return-permissions 22, approval-reassignment 27, task-approval-policy 204, ad-compliance-post 90, component-compliance 35, advanced-domain 34, advanced 361.
- Lint gate: 3123 errors / 191 warnings vs baseline 3247 / 193 (PASS).
- Build: PASS.
- GitHub Actions run 51600355952 (commit c843ab5): success, 31/31 steps (GitHub Actions audit commit).
- GitHub Actions run 51623661337 (commit a59aed3): success, 31/31 steps (final Phase B documentation commit).
- es-toolkit advisory GHSA-mc5p-3gj7-h877 / CVE-2026-144776: resolved at installed version 1.53.2 (patched 1.53.1).
- Corrective regression coverage (2026-12-25, local run): gap1 72 PASSED; gap2 33 PASSED; gap3 34 PASSED; gap4 60 PASSED; gap5 6 PASSED; gap6 6 PASSED. Approval suites: approval-registry 152, approval-policy-module 73, approval-policy-ordered 59, approval-return-permissions 22, approval-reassignment 27, task-approval-policy 204, ad-compliance-post 90, component-compliance 35, advanced-domain 34, advanced 361 — all PASSED (exit 0).
- TypeScript: 0 errors (exit 0); lint gate: 3123 errors / 191 warnings vs baseline 3247/193 (exit 0); check:consistency: PASSED (exit 0); build: Build complete (exit 0). GitHub Actions run 51739138514 (commit e877753): success, 31/31 steps (docker job).
- Phase B remains OPEN (finalClosure=false). Area A–D regression evidence (2026-12-25 second increment, Node v24.21.0): opening-status return 36 checks, schedule-variation return 40 checks, named-chain x return/reject/reopen 105 checks, notification transport integration 94 checks; all six gap tests and all four new tests exit 0. TypeScript 0 errors; lint gate 3123/191 vs baseline 3247/193; consistency PASSED; build Build complete. `.github/workflows/docker.yml` step `Run Phase B approval and notification integration tests` invokes all ten files directly with node. GitHub Actions run 51745326908 (commit 4e5d808): success, 32/32 steps; the new step succeeded. Owner closure decision and non-software acceptance remain open.

No conclusion here establishes regulatory approval or certifying-staff authorization.

## Shared identity and membership boundary

- `lib/access.ts` rejects callers without an active workspace membership before returning an access context.
- `allowed` / `requirePermission` in `lib/permissions.ts` apply role permissions and the member's granted permission ceiling.
- `lib/approval-policy.ts` freezes the approval policy in `approval_bindings` at submission. Named approvers are checked for active membership when submitted and the outstanding suffix is checked again at each named review/approval step.
- A named approver can act without holding the corresponding role permission; the ordered list itself is the authority for that step. The submitter is rejected if included in that list.
- This is application authorization behavior only. It does not establish regulatory certifying-staff authorization, licence scope, or CRS authority.

## Approval-bearing API routes reviewed

| Route / workflow | Transition authority | Record / evidence controls observed |
|---|---|---|
| `control` | `policyGate` + `workflowTransition` for submit/review/approve | `policyWrites`, domain commit and audit guard |
| `etl` | `policyGate` + `workflowTransition` | ETL validation and policy writes |
| `units`, `assemblies`, `opening-status` | `policyGate` + `workflowTransition` | planning/component scope checks and guarded writes |
| `defects`, `technical` | `policyGate` + `workflowTransition` | technical validation, aircraft scope and policy writes |
| `inventory`, `documents` | `policyGate` + `workflowTransition` | module permission checks; published document-version controls |
| `schedule-variations` | `policyGate` + `workflowTransition` | task/aircraft context validation and guarded writes |
| `programs` | `routePolicy` + `workflowTransition` | aircraft readiness, schedule evidence, ETag and audit guards |
| `planning` | `routePolicy` + `workflowTransition` | planning mutex, dependency snapshots, aircraft/component scope and audit guards |
| `operations` (corrections) | `routePolicy` + `workflowTransition` | correction ETag, aircraft snapshot, correction plan, evidence and audit guards |
| `execution` | `routePolicy` + `workflowTransition` | task/program/aircraft snapshots and guarded completion writes |
| AD / component compliance | dedicated `runComplianceWorkflow`, which uses `policyGate` and `workflowTransition` for approval decisions | compliance-specific preconditions and domain commit |
| Task approval | dedicated `transitionTask` and task approval store; not the generic policy engine | content/technical hashes, policy-head guard, evidence checks, immutable task events and active-member/role actor guard |
| Release acceptance | dedicated acceptance workflow | `record_acceptance` permission, reviewer/owner checks, release fingerprint and evidence snapshots; not the generic policy engine |

The route-level review covered these approval-bearing paths and their shared transition helpers. It was not an exhaustive review of every read-only or unrelated API route.

## Distinct non-approval actions

The following actions are intentionally not treated as a named approver's review/approval decision in the current code. They use module/edit permissions and their own state rules; where applicable, `policyGate(..., 'return')` supplies notification context rather than authorizing a named approver decision.

- Return/reject in `control`: requires the module's `controlPermission`, or the review/approve permission. The return notification is generated from the frozen binding.
- Return in `programs`: requires `edit_program`, review, or approve permission. Reopen requires `edit_program` and the submitter or workspace owner.
- Return in `operations` corrections: requires `request_correction`, review, or approve permission. Reopen is restricted to the submitter or workspace owner.
- Return in `planning`, `units`, `assemblies`, `opening-status`, `defects`, `technical`, `inventory`, and `documents`: uses the corresponding module edit/manage permission and state constraints.
- Task return is implemented in the dedicated task engine; it requires edit-task permission or an eligible policy reviewer/approver role, and a reason.
- Compliance return uses the relevant technical/component management permission.
- Acceptance review/sign-off follows its dedicated reviewer/owner rules.

These differences are not labelled as authorization bypasses by this review. They are separate business actions with module-specific permission rules. The product-owner decision below confirms that these current permissions are to be preserved.

## Corrective regression coverage (2026-12-25)

| Gap | Test file | Checks | Verified behavior |
|---|---|---|---|
| Gap 1 — remaining return/reject modules | tests/gap1-return-reject-modules.integration.mjs | 72 | Real return/reject lifecycle with state transition, authorization denials, persisted state and audit for control, programs, assemblies, defects (including approved deferral rule/deferral), documents (multipart upload), execution, inventory (material and stock_move), technical revision, units usage and workflow task; invalid `reject` action returns 400 where unimplemented; task approval binding events verified. |
| Gap 2 — reopen operations/planning | tests/gap2-reopen-operations-planning.integration.mjs | 33 | Operations correction and planning package create -> submit -> return/reject -> reopen -> draft; submitter/owner rule; non-submitter 403; wrong-state and stale-ETag 409; persisted state and audit rows. |
| Gap 3 — Release Acceptance lifecycle | tests/gap3-release-acceptance.integration.mjs | 34 | GET state, permission/validation/stale-definition failures, result submission with published evidence, independent review rejection/re-result/acceptance, all cases approved, owner signoff; persisted acceptance_checks rows and audit rows. |
| Gap 4 — notification delivery failure | tests/gap4-notification-failure.integration.mjs | 60 | Real notification state machine on SQLite: claim, transient SMTP failure backoff, dead after 5 attempts, manual retry reason validation and reset, sent delivery, stale sending -> uncertain, retry -> sent; approval record stays submitted with one submit signoff and no duplicate job/binding; evaluation does not duplicate jobs. No real SMTP server used. |
| Gap 5 — stale ETag | tests/gap5-stale-etag.integration.mjs | 6 | Stale ETag 409 and retry with current ETag. |
| Gap 6 — approval retry | tests/gap6-approval-retry.integration.mjs | 6 | Duplicate approval rejection 409, state consistency, unauthorized denial. |
| Area A — opening-status return | tests/opening-status-return.integration.mjs | 36 | Save/submit/return from submitted/reviewed -> draft; edit_task permission, viewer/reviewer2/approver 403, admin return; stale ETag 409; invalid reject 400 unchanged; persisted state/audit; task/aircraft isolation; post-return approval. |
| Area A — schedule-variation return | tests/schedule-variation-return.integration.mjs | 40 | Variation save/submit/return from submitted/reviewed -> draft; permission denials; stale ETag 409; invalid reject 400 unchanged; audit; no authorizedVariation before approval; aircraft data unchanged; post-return approval applies granted limits. |
| Area B — named chain x return/reject/reopen | tests/named-chain-return-reopen.integration.mjs | 105 | Explicit named chains on program, control, operations correction and planning package; role fallback; frozen bindings; existing module permissions preserved for return/reject/reopen; ordered review/approve enforced; incidents/jobs/audit/signoffs consistent. |
| Area C — notification transport integration | tests/notification-transport.integration.mjs | 94 | Real NativeServices worker + real /api/system-service route + local TLS SMTP test server: 250 success, 451 transient + backoff + retry, 550 permanent + manual retry, failure recording, single job/binding, approval state independent of delivery. No external email. |

## Product-owner decision — return and reject authority

Decision confirmed on 2026-12-23: preserve the current module-specific return/reject permissions. Do not restrict these actions to the currently pending named approver. Return/reject remain distinct business actions governed by each module's existing edit/manage/review permissions and state rules. This decision does not grant new permissions or alter the existing matrix.

## Follow-up items before Phase B can be considered complete

1. Targeted regression integration tests for the existing return/reject/reopen permission matrix — COMPLETE (software coverage): gap1 (72), gap2 (33), gap3 (34), gap4 (60), gap5 (6), gap6 (6), opening-status return (36), schedule-variation return (40), named-chain x return/reject/reopen (105), notification transport integration (94), all passing under Node v24.21.0. CI step runs all ten files. Permissions remain unchanged; Return/Reject are not restricted to pending named approvers. Remaining non-software acceptance items and owner closure decision are outside this software matrix.
2. Explicit deactivation/reassignment design — IMPLEMENTED AND VERIFIED (approval-reassignment 27 checks; frozen chain, immutable audit, concurrency safety).
3. Task, compliance and acceptance independence boundaries — task-approval-policy 204, ad-compliance-post 90, component-compliance 35, gap3 34 all passing.
4. Production dependency audit blocker (`es-toolkit` advisory) — resolved at installed 1.53.2 (patched 1.53.1) per evidence audit; no dependency change in this matrix update.

## Boundaries

- No database schema or production data changes were made for this review.
- No deployment or merge was performed.
- No conclusion here establishes regulatory approval or certifying-staff authorization.
