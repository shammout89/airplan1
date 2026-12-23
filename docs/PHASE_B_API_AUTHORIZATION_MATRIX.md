# Phase B — API authorization and workflow matrix

Status: source review on branch `phase-b-approval-governance` (incremental; not a certification or penetration test).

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

These differences are not labelled as authorization bypasses by this review. They are separate business actions with module-specific permission rules. A future policy decision is required if the product should instead require the currently pending named approver to perform or authorize a return/rejection.

## Product-owner decision — return and reject authority

Decision confirmed on 2026-12-23: preserve the current module-specific return/reject permissions. Do not restrict these actions to the currently pending named approver. Return/reject remain distinct business actions governed by each module's existing edit/manage/review permissions and state rules. This decision does not grant new permissions or alter the existing matrix.

## Follow-up items before Phase B can be considered complete

1. Add targeted integration tests for the return/reject/reopen permission matrix, including named-approver chains and role-based fallback policies.
2. Add regression tests proving the current module-specific return/reject permissions remain unchanged, including role-based fallback and named-approver policies.
3. Complete an explicit deactivation/reassignment design. Reassignment must preserve the frozen original chain and produce an immutable, concurrency-safe audit event identifying old approver, replacement, actor, reason and time.
4. Continue testing task, compliance and acceptance independence boundaries separately.
5. Resolve the existing production dependency audit blocker (`es-toolkit` high-severity advisory) in a separate, reviewed dependency change; this matrix change does not modify dependencies.

## Boundaries

- No database schema or production data changes were made for this review.
- No deployment or merge was performed.
- No conclusion here establishes regulatory approval or certifying-staff authorization.
