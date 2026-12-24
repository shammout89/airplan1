# AeroPlan Phase 7 – Approval Policy Architecture Audit

Date: 2026-12-23
Scope: Read-only source-code and runtime audit. No source code, database records, schema, configuration, commits, or deployments were changed.
Method: Full repository search and file reading, read-only SQLite snapshot of the running container database, and pure-function runtime checks executed from a temporary build (deleted after use). No HTTP approval transition was executed against the live system because that would change data.

---

## 1. Executive summary

The application has a central approval engine in `lib/approval-policy.ts` (`policyGate`, `policyWrites`, `approvedStepWrite`, `orderedApproverGate`) used by 58 module codes listed in `approvalModuleCodes`. When a module has a configured policy with named approvers, the engine enforces the named list and its order, freezes the policy in `approval_bindings` at submission, blocks skipping, blocks self-approval, and writes per-step notifications and audit rows.

However, the audit found that the system does not enforce one single architecture everywhere:

1. **Two approval engines exist.** Tasks use a separate engine (`lib/task-approval.ts`, `lib/task-approval-store.ts`, `/api/workflow`, `/api/workflow/bulk`, `/api/task-approval-policy`). It reads its own policy shape from `settings` (`kind='approval'`, `code='task'`), uses only role lists, has no named approvers, and freezes its policy at task preparation, not at submission. It is excluded from `approvalModuleCodes` and from the main approval policy screen.
2. **Role-based fallback is always available.** For every entity except `ad_compliance` and `component_compliance`, a missing setting silently falls back to a hardcoded policy (`reviewerRoles:['admin','reviewer']`, `approverRoles:['admin','approver']`, `requireDocument:false`). A missing binding on review/approve falls back to the same role policy in `three_person` mode. In the running database, only two approval settings exist (both compliance, both with `approvers: []`), so almost every module runs on role-based fallback today.
3. **Two policyGate-enabled modules cannot be configured in the policy interface.** `etl_entry` and `component_opening` call `policyGate`, but they are missing from `approvalModuleCodes`, `normalizeSetting`, and `approval-labels.ts`. They always use the fallback role policy.
4. **The "return / reject" path bypasses the engine on almost every module.** Only `/api/control` calls `policyGate(..., 'return')` and writes approval step rows. Other routes (`programs`, `planning`, `operations` corrections, `execution`, `documents`, `inventory`, `defects`, `units`, `technical`, `assemblies`, `opening-status`, `schedule-variations`) handle return locally: any permission holder can return a pending request regardless of named-approver order, and no notification closure, rejection notification, or signoff row is written.
5. **Two user interfaces write the same approval settings with different semantics.** `app/components/TaskApprovalPolicy.tsx` (new screen) always saves `mode:'three_person'`, hardcoded role lists and `requireDocument:false`; `app/components/Configuration.tsx` (legacy editor) edits mode, role lists, and `requireDocument`. Editing a module in the new screen silently resets those fields.
6. **Named approvers act without role permissions by design.** `policyGate` and `workflowTransition` skip `requirePermission` when the actor is in the frozen named-approver list. Pure-function runtime check confirmed a `viewer`-role user named as approver can advance a request.
7. **Named-approver edge cases can stall a request.** If the sole named approver is also the submitter, `orderedApproverGate` accepts the actor but `workflowTransition` rejects self-approval; no other actor can act. If state is `reviewed` with an empty `reviewed_by`, the chain is broken. A disabled configured approver has no reassignment or skip path.
8. **Independent approval paths exist outside the policy.** Release acceptance (`/api/acceptance`) uses its own reviewer/signoff role logic. Hangar bookings are inserted as `approved` directly. Component imports insert `approved` rows directly. Approving an `opening_status` record writes the linked task as `reviewState:'approved'`, bypassing task approval policy.
9. **Notifications are mostly correct for named chains, but incomplete.** Role-based submit notifies only the first eligible reviewer by email (all eligible reviewers in-app); return notifications exist only for control-route modules; the client-side action inbox (`lib/action-inbox.ts`) shows review/approve actions based on permissions without reading the approval policy or named list, so it can show actions the server will reject.

Runtime state confirms the code findings: 4 active members (admin, planner, reviewer, approver); 2 approval settings (`ad_compliance`, `component_compliance`, both seeded by `system` with empty approvers, `three_person`); 1 approval binding (entity `correction`, `two_person`, 0 named approvers); 3 task drafts; 1 approved correction; approved lease rows with no binding rows (pre-existing records).

No implementation was done. Every recommendation below needs explicit owner approval.

---

## 2. Complete approval-enabled module inventory

### 2.1 Registry sources compared

| Source | Contents |
|---|---|
| `lib/approval-labels.ts` `mainLabels` (25 codes) | program, correction, execution, package, component, movement, document, material, stock_move, technical_revision, applicability, technical_execution, unit_classification, unit_usage, unit_correction, unit_service, deferral_rule, deferral, defect_extension, ad_compliance, component_compliance, rectification, assembly, opening_status, schedule_variation |
| `lib/control-types.ts` `controlLabels` / `controlEntities` (33 codes) | integration_contract, integration_acceptance, reliability_action, reliability_review, report_snapshot, access_grant, authorization, calibration, stock_lot, lot_issue, work_template, work_card, engineering_change, storage_plan, return_to_service, compliance_mapping, sector_plan, program_transition, unit_task, unit_execution, unit_execution_correction, unit_variation_revocation, unit_variation, lease_contract, damage_finding, repair_order, repair_receipt, component_pool, pool_loan, lease_settlement, lease_invoice, component_reserve, redelivery_settlement |
| `approvalModuleCodes` (`lib/approval-labels.ts` L71) | mainLabels + controlEntities = 58 codes. `task` is explicitly excluded by comment. |
| `normalizeSetting` allow-list (`lib/settings.ts` L17) | 33 control codes + 26 main codes, including `task`. Total 59. |
| Actual approval engines/routes | See 2.2. |
| `policyWrites` table map (`lib/approval-policy.ts` L156) | task, program, execution, correction, package, component, movement, component_opening, document, material, stock_move, technical_revision, applicability, technical_execution, unit_classification, unit_usage, unit_correction, unit_service, deferral_rule, deferral, defect_extension, schedule_variation, assembly, opening_status, rectification, component_compliance, ad_compliance, plus all `controlEntities`. Note `component_opening` appears here but not in the UI registry or settings allow-list. `etl_entry` is **not** in this map and not in `controlEntities`. `policyGate` still returns `fallbackPolicy` for it (it is not a compliance entity), so `policyWrites` resolves `table` to null and throws `مسار موافقة غير مدعوم`. See finding 6.8. |
| `myApprovalSteps` table map (`lib/approval-policy.ts` L170) | program, execution, correction, package, component, movement, component_opening (others default `extension_items`). Task excluded. |

### 2.2 Modules and endpoints implementing approval-related actions

| Route | Entities / kinds | Actions |
|---|---|---|
| `/api/workflow` (`POST`) | task (`records` kind task) | submit, review, approve, return (close rejected at L18) |
| `/api/workflow/bulk` (`POST`) | task | submit, review, approve |
| `/api/task-approval-policy` (`GET`, `POST`) | task policy, program mode | policy read/write (owner-only POST) |
| `/api/control` (`POST`) | all 33 `controlEntities` | save, submit, review, approve, return, reject, pay |
| `/api/programs` (`POST`) | program (`program_revisions`) | save, revise, submit, review, approve, return, reopen |
| `/api/planning` (`POST`) | planning_items kinds package, component, movement, component_opening (profile, unit_profile, resource excluded from workflow) | save, submit, review, approve, return, reopen, start, complete, cancel |
| `/api/execution` (`POST`) | execution (`accomplishments`) | save, submit, review, approve, return, initialize |
| `/api/operations` (`POST`) | correction (`corrections`) | saveCorrection, submit, review, approve, return, reopen, delegate, flight, counter maintenance actions |
| `/api/defects` (`POST`) | defect (no workflow), deferral_rule, deferral, defect_extension, rectification | save, revise, submit, review, approve, return |
| `/api/technical` (`POST`) | technical_revision, applicability, technical_execution | save, revise, submit, review, approve, return |
| `/api/units` (`POST`) | unit_classification, unit_usage, unit_correction, unit_service | save, submit, review, approve, return |
| `/api/inventory` (`POST`) | material, stock_move (stock no workflow) | save, submit, review, approve, return, cancel |
| `/api/documents` (`POST`) | document | upload, link, submit, review, approve, return |
| `/api/assemblies` (`POST`) | assembly | save, submit, review, approve, return |
| `/api/opening-status` (`POST`) | opening_status | save, submit, review, approve, return |
| `/api/schedule-variations` (`POST`) | schedule_variation | save, submit, review, approve, return, cancel |
| `/api/airworthiness-directives/compliance/workflow` and `/api/component-compliance` (`POST`) | ad_compliance, component_compliance | submit, review, approve, apply, return |
| `/api/etl` (`POST`) | etl_entry | save, submit, review, approve (no return) |
| `/api/acceptance` (`POST`) | release acceptance checks | result, review (accept/reject), signoff |
| `/api/imports` (`POST`) | aircraft, task, stock, component, directive | preview, commit |
| `/api/hangar-planning` (`POST`) | hangar_booking | create (state `approved`), cancel |
| `/api/data` (`POST`) | aircraft master data, fields | direct save with permission, no approval state |

### 2.3 Modules not listed in the Approval Policy interface but performing approval-like actions

- `task` (separate task approval policy / endpoint; not in `approvalModuleCodes`).
- `etl_entry` (calls `policyGate`; not in `approvalModuleCodes`; not in `normalizeSetting`; not in `policyWrites` table map).
- `component_opening` (calls `policyGate` through `/api/planning`; in `policyWrites` and `myApprovalSteps` table maps; not in `approvalModuleCodes`, `normalizeSetting`, or `approval-labels.ts`).
- `acceptance` (release acceptance review and signoff; independent role logic).
- `hangar_booking` (created directly with state `approved` by users with `edit_planning`).
- `import_batches` component/stock/directive/aircraft commit (component inserted `approved` with `submitted_by=reviewed_by=approved_by=actor`; other kinds inserted directly).
- `opening_status` approval effect on `task` (`reviewState:'approved'` written directly; bypasses task policy).
- `execution` recurrence (`nextTask` inserted as `reviewState:'approved'`; system-generated, intentional per `validateTaskApproval` comment).

### 2.4 Saved Excel/backup compatibility references

`lib/backup-format.ts` L99 validates `settings_versions` approval `task` data through `normalizeTaskPolicy`; any change to task policy schema must keep that validator working (risk section).

---

## 3. Approval Policy coverage matrix

Classification key:
- **FULL** – uses central Approval Policy and enforces its configured users and order.
- **PARTIAL** – reads the policy but retains hardcoded or fallback behavior.
- **BYPASS** – uses another approval mechanism or bypasses central policy.
- **NOT APPLICABLE** – no approval is required.
- **UNVERIFIED** – evidence is insufficient.

| Module / entity | Route | Classification | Notes |
|---|---|---|---|
| program | `/api/programs` | FULL | `routePolicy` L14, `workflowTransition` L43, `policyWrites` L49; return/reopen are local (L36–L42) and bypass engine. |
| correction | `/api/operations` | FULL | `routePolicy` L56, `workflowTransition` L127, `policyWrites` L130; return/reopen local (L125–L126). |
| execution | `/api/execution` | FULL | `routePolicy` L52, `workflowTransition` L140, `policyWrites` L174; return local (L125). |
| package, component, movement | `/api/planning` | FULL | `routePolicy` L19, `workflowTransition` L37, `policyWrites`; return/reopen local (L32–L36). |
| document | `/api/documents` | FULL | `policyGate` L43, `policyWrites` L44; return local (L41). |
| material, stock_move | `/api/inventory` | FULL | `policyGate` L23, `policyWrites` L38; return/cancel local (L21–L22). |
| technical_revision, applicability, technical_execution | `/api/technical` | FULL | `policyGate` L19, `policyWrites` L26; return local (L18). |
| unit_classification, unit_usage, unit_correction, unit_service | `/api/units` | FULL | `policyGate` L16, `policyWrites` L18; return local (L15). |
| deferral_rule, deferral, defect_extension, rectification | `/api/defects` | FULL | `policyGate` L19, `policyWrites` L21; return local (L18). |
| ad_compliance, component_compliance | `/api/airworthiness-directives/compliance/workflow`, `/api/component-compliance`, `/api/planning` | FULL | `lib/compliance-workflow.ts` L52/L54/L61; policy setting is mandatory on submit. |
| assembly | `/api/assemblies` | FULL | `policyGate` L18, `policyWrites` L20; return local (L16). |
| opening_status | `/api/opening-status` | FULL | `policyGate` L18, `policyWrites` L22; return local (L16); approval also writes linked task approved (findings 3.8). |
| schedule_variation | `/api/schedule-variations` | FULL | `policyGate` L44, `policyWrites` L47; return local (L41), cancel local. |
| All 33 `controlEntities` (integration_contract, integration_acceptance, reliability_action, reliability_review, report_snapshot, access_grant, authorization, calibration, stock_lot, lot_issue, work_template, work_card, engineering_change, storage_plan, return_to_service, compliance_mapping, sector_plan, program_transition, unit_task, unit_execution, unit_execution_correction, unit_variation_revocation, unit_variation, lease_contract, damage_finding, repair_order, repair_receipt, component_pool, pool_loan, lease_settlement, lease_invoice, component_reserve, redelivery_settlement) | `/api/control` | FULL | `policyGate` L134/L141/L146, `workflowTransition` L146, `policyWrites` L150; return/reject correctly call `policyGate(...,'return')` L134/L141. |
| component_opening | `/api/planning` | PARTIAL | Not in `approvalModuleCodes`, `normalizeSetting`, `approval-labels`; always fallback role policy; cannot configure named approvers. |
| etl_entry | `/api/etl` | PARTIAL | `policyGate` L57, `workflowTransition` L58; missing from registries; `policyWrites` table map has no `etl_entry` → with any configured/frozen policy present, `policyWrites` throws (verify in implementation before changing). No return action. |
| task | `/api/workflow`, `/api/workflow/bulk`, `/api/task-approval-policy` | PARTIAL | Independent engine; policy stored under central settings but separate schema; role-based only; no named approvers; frozen at preparation; not in main screen. |
| acceptance | `/api/acceptance` | BYPASS | Review requires `allowed(a.role,'review') \|\| allowed(a.role,'approve')` (L17); signoff owner-only; no approval policy, no named approver, no binding. |
| hangar_booking | `/api/hangar-planning` | NOT APPLICABLE | No approval stage; record inserted `state='approved'` at L66 by `edit_planning` permission. |
| imports: component | `/api/imports` | BYPASS | Components inserted `state='approved'` with `submitted_by=reviewed_by=approved_by=a.userId`; no policy gate. |
| imports: task | `/api/imports` | PARTIAL | `prepareTaskApproval` uses task policy; task engine rules apply. |
| imports: aircraft, stock, directive | `/api/imports` | NOT APPLICABLE | Master/direct records inserted directly; no approval workflow. |
| defects (`defect` kind) | `/api/defects` | NOT APPLICABLE | Defect reports open directly; no review state machine. |
| stock (`stock` kind) | `/api/inventory` | NOT APPLICABLE | Stock master saved directly (`active`). |
| profile, unit_profile, resource | `/api/planning` | NOT APPLICABLE | Explicitly excluded from workflow actions (L37) and saved as `active`. |
| aircraft master data, custom fields | `/api/data` | NOT APPLICABLE | Direct save with `edit_aircraft`/`configure`; no approval state. |
| aircraft certificates, component documents, aircraft references, aircraft opening balance files | respective routes | NOT APPLICABLE | Direct upload/save with `manage_technical`; no approval state. |
| airworthiness directive import / AD feed providers | `/api/airworthiness-directives/publications`, `/api/ad-feed-providers` | NOT APPLICABLE | Imported directly `active` by `manage_technical`; no approval state. |
| recovery, ingest-tokens, webhooks, connectors, assignments, hangar asset views, leasing/pools/component-reserves/redelivery views, future projection, frozen report read | relevant routes | NOT APPLICABLE | Admin/configure/read-only operations; no approval transition. |

Global caveats that apply to every FULL row:
- **Fallback when no setting exists** (all entities except `ad_compliance`, `component_compliance`): submit uses `fallbackPolicy` (admin/reviewer + admin/approver, `requireDocument:false`, mode `three_person` except correction kind default). See 3.2.
- **Fallback when no binding exists on review/approve**: `{...fallbackPolicy, mode:'three_person'}` is used, so legacy pending records run role-based three-person even if a configured policy exists now. See 3.2.
- **Named approvers bypass role permissions**: by design in `policyGate` and `workflowTransition`. See 3.4.
- **Return/reject order is not enforced** outside `/api/control`; those routes also skip `policyWrites`. See 3.5.
- **UI/server mismatch**: live ActionInbox shows actions based on permissions for planning/execution without consulting policy roles/named approvers. See section 7.

---

## 4. Modules correctly using named approvers

The following routes and engine functions correctly enforce a configured named approver list (order, next actor, no skipping, self-approval checks for named chains, frozen policy snapshot at submit, per-step notifications and signoffs), when the policy contains `approvers: [...]` and the submit occurred with that policy:

- `lib/approval-policy.ts` `orderedApproverGate` (L10–L18), called from `policyGate` (L53) for `review` and `approve`.
- `policyGate` submit freezes `approvers` (deduplicated) into `policy` returned to `policyWrites`; `policyWrites` inserts the binding via `INSERT OR IGNORE INTO approval_bindings` (L158) with `data = JSON.stringify(pending.policy)`; review/approve reads the latest binding (`ORDER BY rowid DESC LIMIT 1`, L50–L51).
- `lib/permissions.ts` `workflowTransition` receives `pending.policy.approvers` and dispatches to the named-approver branch (single approver combined approve/review at `submitted`, multi-approver review steps then final approval), with independence checks on `submittedBy`, `modifiedBy`, `reviewedBy`.
- `approvalStepWrite` writes `alert_incident` (`approval-step:` code), one queued `notification_job` to the next approver, in-app `user_notification` for the next approver only (named branch uses `pendingRecipientId`; `notify.recipients` is empty), resolves incident and cancels queued jobs on final approval, and closes previous open notifications for the record.
- `myApprovalSteps` returns `targetId|action` keys only for named approvers whose turn is next, and `managedApprovalTargets` returns named-managed target IDs for the bell filter (task excluded).
- Runtime pure-function checks confirmed: approver 2 cannot act first (`403 الاعتماد بانتظار المعتمد التالي في الترتيب`); single approver cannot call separate review (`409` merged-step message); single approver approves in one step; reviewer cannot also approve in three-person role path.

Limits of this "correct" set:
- The engine covers non-task entities only. Task named approvers do not exist.
- The stored binding for `correction` in the running DB has `approvers: []`, so today the production correction runs role-based.
- Named approver acting without role permission is intentional but is a separation-of-duties question the owner must confirm.

---

## 5. Modules using hardcoded roles or fallback policies

Classification of each finding:
- **Design inconsistency / legacy** unless stated as gap.

1. **`fallbackPolicy` hardcoded in `lib/approval-policy.ts` (L21)**: `{reviewerRoles:['admin','reviewer'], approverRoles:['admin','approver'], requireDocument:false}`. Used on submit for every non-compliance entity with no setting, and on review/approve when no binding exists (with `mode:'three_person'` at L51). Legacy implementation, security/workflow gap because a module can submit and be approved without any configured policy.
2. **Compliance-only fail-closed**: `isComplianceEntity` check at L34–L37 requires a setting for `ad_compliance` and `component_compliance` only. Design inconsistency: other safety-relevant modules (`document`, `technical_*`, `deferral_*`, `rectification`, `assembly`, `schedule_variation`, `unit_*`, all control entities) accept submissions without a configured policy.
3. **Role-based branch hardcodes valid role lists in `normalizeSetting`**: `reviewerRoles` must be subset of `['admin','reviewer']`, `approverRoles` subset of `['admin','approver']` (`lib/settings.ts` L17). Design constraint/legacy. `TaskApprovalPolicy.tsx` writes exactly these lists plus `mode:'three_person'` and `requireDocument:false` unconditionally (L58), overwriting any previous mode/requireDocument when a module is saved from the simple screen. Design inconsistency (two editors).
4. **Task engine hardcoded defaults**: `defaultTaskPolicy` (`lib/task-approval.ts`) with `routineMode:'two_person'`, `technicalMode:'three_person'`, role lists `['admin','reviewer']`/`['admin','approver']`; `normalizeTaskPolicy` restricts roles to those lists and requires `changeReason`, `procedureReference`, and `combinedAcknowledged` for two-person. Legacy design; intentional separate policy.
5. **Task role gating in `transitionTask`**: `const roles = action==='review'?policy.reviewerRoles:policy.approverRoles; if(!roles.includes(a.role)) throw ...`; plus `requirePermission(a, action)` and contributors check. No named approvers, no order list. Design inconsistency relative to the central policy.
6. **Correction mode resolution**: `approvalLevel = storedMeta.priority==='critical' ? 'three_person' : (pendingPolicy?.policy?.mode || kindCfg?.approvalLevel || kindApprovalLevel(old.kind))` in `app/api/operations/route.ts` L127. Intentional safety override for critical priority; it can silently override a configured `two_person` policy. Design inconsistency by design (critical priority escalates to three-person).
7. **Control route `pay` action sets/keeps `state='approved'`** (`app/api/control/route.ts` L145) for lease invoice/settlement payment registration, requiring existing state `approved` and `requirePermission(a, controlPermission(kind))`. This is not an approval transition; intentional exception (financial recording on already-approved record), but it is a direct write of `state='approved'` that must not be mistaken for an approval bypass.
8. **Correction kind fallback `kindApprovalLevel`** (`lib/correction-reasons.ts` L63) returns `two_person` default for unknown/absent kind metadata. Legacy default; used only when no policy setting exists.
9. **`TaskApprovalPolicy.tsx` user list filter** uses `members.filter(m=>m.userId && m.state!=='disabled')`; server `normalizeSetting` only checks `typeof x==='string'` for `approvers`, not membership, active state, or role. Legacy/validation gap: an API caller can store arbitrary user IDs, including disabled or non-members, in a policy. (The UI only shows active users, but server is authoritative.)
10. **Legacy approved rows without bindings**: runtime DB has approved `lease_contract`, `lease_invoice`, `lease_settlement` rows with no `approval_bindings` rows. This is expected for data seeded/approved before the binding table or outside submit; any review/approve action on such a legacy pending row would fall back to role-based three-person. Backward-compatibility fact, not a current exploit.

---

## 6. Modules bypassing the central policy

Ordered by severity of workflow gap:

1. **Task (`/api/workflow`, `/api/workflow/bulk`, `/api/task-approval-policy`)** — BYPASS of `policyGate`/`policyWrites`. Independent `lib/task-approval.ts` and `lib/task-approval-store.ts`; policy stored in `settings` `kind='approval', code='task'` but with different schema and separate owner-only endpoint. Submit (`transitionTask`) does **not** read the policy at submission; the policy snapshot is created when the task is prepared (saved/submitted draft) by `prepareTaskApproval`, with `taskPolicyHeadGuard` only at preparation. No named approvers or order list; roles only. `validateTaskApproval` validates independence and two-person confirmation fields. This is a legacy implementation and a design inconsistency.
2. **Opening-status approval writes task `reviewState:'approved'` directly** — `app/api/opening-status/route.ts` L22: on `opening_status` approval, the linked task is written with `taskApproval: undefined`, `planningApprovalOrigin:{type:'opening_status', id}`, `reviewState:'approved'`, `approvedBy:a.userId`. This bypasses task policy checks (`transitionTask`, contributor/independence checks, task role policy) and `validateTaskApproval` explicitly allows tasks without `taskApproval`. Security/workflow gap (intentional shortcut for opening balance tasks, but not routed through the task engine).
3. **Execution recurrence creates next task as approved** — `app/api/execution/route.ts` L159: when an execution record is approved, the next recurring task is inserted with `reviewState:'approved'`, `planningApprovalOrigin:{type:'approved_completion', ...}`, `taskApproval` deleted. Intentional exception (system-generated recurrence), documented in `validateTaskApproval` comment about historic/system-generated tasks.
4. **Acceptance review/signoff** — `app/api/acceptance/route.ts` L17: independent review (`allowed(a.role,'review')||allowed(a.role,'approve')`, independence from tester) and owner-only signoff. No approval policy, no binding, no notifications via approval engine. Independent implementation (release acceptance is owner/governance-controlled). Design inconsistency.
5. **Component import commits as approved** — `app/api/imports/route.ts`: component insert uses `state='approved'` and sets `submitted_by/reviewed_by/approved_by = a.userId` in the same statement; no `policyGate`, no approval binding, no independence checks. Security/workflow gap (component records are an approval-gated entity everywhere else, in `/api/planning`).
6. **Hangar booking inserted as approved** — `app/api/hangar-planning/route.ts` L66: `INSERT ... state='approved'` by `edit_planning` permission; no approval stage exists by design. Intentional design, but it writes `approved` without any policy entity; should stay documented as NOT APPLICABLE.
7. **Imported tasks** — `/api/imports` uses `prepareTaskApproval` (task engine). Not a bypass relative to task engine, but inherits task engine bypass of central engine.
8. **`etl_entry` and `component_opening`** — call `policyGate` but are unconfigurable in the approval registry (PARTIAL, not full bypass). They fall back to hardcoded role policy. `etl_entry` additionally has no entry in `policyWrites` table map, so once it stores a binding or runs `policyWrites`, it throws `مسار موافقة غير مدعوم`. This is a confirmed code evidence finding; runtime proof would require submitting an ETL entry (not performed).
9. **Return path bypass of order** — not a separate module, but a bypass of the approval engine for every non-control module: local handlers in `programs` L36, `planning` L32, `operations` L125, `execution` L125, `documents` L41, `inventory` L21, `defects` L18, `units` L15, `technical` L18, `assemblies` L16, `opening-status` L16, `schedule-variations` L41 authorize by permission (`manage_technical`/`edit_planning`/`edit_task`/`edit_program`/`request_correction`/review/approve as coded) and set draft/rejected directly. They do not call `policyGate(...,'return')`, do not check named approver order, and do not call `policyWrites`, so no rejection notification is queued, no open approval-step incident is resolved, and no signoff row is appended. Control route (`/api/control` L134/L141) is the only module that routes return/reject through the engine.
10. **`aircraft_configuration` route** creates a draft movement request through `/api/planning` (comment L43–L45) — correctly defers approval to planning; not a bypass.
11. **Document/other `/api/data` writes**: aircraft master data and custom field definitions have no approval workflow at all (`edit_aircraft`/`configure`); not listed as belonging to approval policy. NOT APPLICABLE but should be an explicit owner decision whether aircraft master-data changes need approval.

---

## 7. Notification routing findings

Sources: `lib/approval-policy.ts` `policyGate`/`approvalStepWrite`, `lib/notifications.ts` `evaluateNotifications`/`claimNotifications`, `app/api/notifications/inbox/route.ts`, `app/api/settings/route.ts` POST, `app/components/NotificationBell.tsx`, `lib/action-inbox.ts`, `app/api/approvals/mine/route.ts`.

### 7.1 Who receives notifications per event

| Event | Named approvers configured | Role-based / fallback |
|---|---|---|
| Submit | `notify.pendingRecipientId=approvers[0]`, `inboxRecipients=[approvers[0]]`; one queued email job to approver[0]; alert incident `approval-step:<entity>:<id>` created/open; previous open notifications closed. Requester receives no submit notification. | `eligibleMembers(reviewerRoles)` minus actor; all get in-app `user_notification` (`notify.recipients=rids` in `approvalStepWrite` L139–L143); only `rids[0]` gets queued email job (`pendingRecipientId`); if no eligible reviewer exists `notify=null` so `policyWrites` writes only the binding/signoff and **no incident or notifications**. |
| Review (intermediate) | Next approver only (`pendingRecipientId=next`); requester and previous approvers get informational in-app notifications (`infoRecipients`, `step:-1` title "تمت المراجعة: ..."); next approver's email job but **no email job for infoRecipients** (info recipients only get `user_notification` rows). | All active members in `approverRoles` minus actor get in-app pending notifications and first gets email job (`pendingRecipientId=rids[0]`, `recipients=rids`); requester gets info in-app. |
| Approve (final) | `final:true`: alert incident resolved, queued jobs cancelled; requester + previous approvers get info in-app notifications; no email job for info recipients. | Requester + active `reviewerRoles` members get info in-app notifications; other `approverRoles` colleagues are not notified. No email job for info. |
| Return/reject | Only `/api/control` calls `policyGate(...,'return')`; notify requester + all named approvers (`infoRecipients`), `final:true` action `'return'`, title "تم الرفض: ..." with `rejectionReason` appended in `routePolicy`/control handler. | Same only for `/api/control`: requester + active `reviewerRoles` ∪ `approverRoles` members. For all other modules: no policyGate return call → **no notification, no incident resolution, no job cancellation** (stale open notification/job from submit remains in queue until `evaluateNotifications` resolves it; `evaluateNotifications` keeps `approval-step:` incidents in `active` while open, so it will not resolve automatically). |
| Policy update (`/api/settings` POST when approvers present) | Creates `alert_incident` code `approval-policy:<code>:<saved.id>` with roles `['admin']` and queued `notification_job` for each approver with valid email; no `user_notification` bell rows for policy changes. | Same job block only runs when `data.approvers` is non-empty; role-only policy updates create no approval-policy notification. |

### 7.2 Is the notification sent to the actual next eligible approver?

- Named chain: yes. `orderedApproverGate` returns `next` and `approvalStepWrite` targets only `pendingRecipientId` (plus `managedApprovalTargets` filters bell live actions). `myApprovalSteps` computes the same next actor and action for UI.
- Role-based chain: partially. Submit notifies all active members of `reviewerRoles` in-app, email to the first alphabetically by `user_id`; review notifies all `approverRoles` in-app, email to first; no check that the member holds the `review`/`approve` permission (the allowed role lists imply it: reviewer/admin have `review`; approver/admin have `approve`, so server-side recipients can act by role). Does not account for access grants that remove permissions: `access()` applies `access_grant` permission narrowing; a member with role `reviewer` whose grant removed `review` still receives role-based notification but `workflowTransition` `requirePermission` will reject the action (role permissions effective from grant). This is a real "notification without permission" case when access grants narrow permissions.
- `MyApprovalSteps` only returns named approver steps, so role-based users rely on permission arrays in the UI (`ApprovalAccess.tsx` `useApprovalAccess` returns true if permissions include action).
- `action-inbox.ts` live items: task items respect `taskApproval.policy.reviewerRoles/approverRoles` and independence; planning items (package/component/movement) show review to anyone with `review` permission and approve to anyone with `approve` permission without reading approval policy or named approver list; execution items show execute_review/execute_approve to anyone with `review`/`approve` permission without reading the `execution` policy. `NotificationBell` only hides live actions for named-managed targets (`managedApprovalTargets`, entity !== 'task'); for role-restricted or no-binding targets the live item is shown to users the server will reject (`دورك غير مؤهل...` or `ليس لديك صلاحية`). `NotificationBell.tsx` L40–L46 `concerns()` implements this filter; task execution live actions are always hidden (`execute_review`/`execute_approve` return false) and rely on server `user_notification`.

### 7.3 Duplicate or missing notifications

- No duplicate per step: `approvalStepWrite` first closes open `user_notification` rows for the same `entity+targetId` (UPDATE state='read'), then inserts new ones with random codes; `INSERT OR IGNORE` prevents identical job codes; old queued jobs are cancelled per step.
- Missing: (a) return/reject notifications for every non-control module; (b) no notification/incident at all on submit when no eligible role member exists (non-compliance modules); (c) email notifications only to first role recipient and to next named approver, never to infoRecipients; (d) no notification to the requester when a policy is updated; (e) task approval has no `user_notification`/email routing through `approvalStepWrite` (task engine writes task events only; bell relies on permission-based live inbox items for tasks, except execution items hidden); (f) `NotificationBell.TAB_BY_ENTITY` lacks many entity codes (`ad_compliance`, `component_compliance`, `authorization`, `lease_contract`, `lease_invoice`, `lease_settlement`, `work_card`, `component_pool`, `pool_loan`, `program_transition`, `unit_task`, `unit_execution`, `unit_variation`, `unit_execution_correction`, `unit_variation_revocation`, etc.) so clicking those notifications opens the dashboard instead of the module; (g) return/reject from non-control modules leaves the submit-time `approval-step:` `alert_incident` and its queued job/notification unresolved (stale bell item; `evaluateNotifications` keeps approval-step incidents active while open).
- `approvalStepWrite` only triggers on `policyWrites`, which only runs on submit/review/approve for routes that pass `pending`; task events do not create incidents. `app/api/notifications/route.ts` GET shows incidents filtered by role for non-owners (admin roles vs `roles`/`escalationRoles`), but approval-step incidents have `roles: []` and `escalationRoles: []` (set in `approvalStepWrite` alert insert), so non-owner users never see approval-step incidents in the notifications screen; owners see all. The bell (`/api/notifications/inbox`) is per-user `user_notification`, independent of incident visibility.

---

## 8. Security and authorization findings

### Verified controls (code + pure runtime where noted)

1. **Server-side authorization on transitions**: every approval transition is handled by a server route; `access()` resolves member from authenticated headers, rejects non-active members, applies role permissions and access grants; `checkOrigin` enforces same-origin; `acquireWrite`/`releaseWrite` serialize writes per workspace.
2. **Named approver order**: `orderedApproverGate` rejects any actor not equal to `approvers[expected]` (403) and rejects actions that do not match the step (review vs final approve, 409). Runtime confirmed: approver 2 cannot act first; single approver cannot submit a separate review.
3. **Self-approval prevention**: `workflowTransition` blocks `submittedBy===actor || modifiedBy===actor` for first review/approve and `reviewedBy===actor` for three-person approval; named multi-approver branch checks `submittedBy`, `modifiedBy`, `reviewedBy`; `contributors` check in task `transitionTask`; authorization kind explicit check `old.data.userId===a.userId` in `/api/control` L146. Runtime confirmed: submitter as sole named approver → gate passes but transition rejects.
4. **Separation of duties**: role-based three-person prevents reviewer from approving (`reviewedBy===actor`); two-person merges review+approve only for actor other than submitter/modifier; critical corrections forced to three-person in `/api/operations` L127; compliance workflow blocks review/approve if `submitted_by` empty (`lib/compliance-workflow.ts` L52 area) and applies approval requirement before `apply` (`requirePermission(a,'approve')`, state must be approved, L18–L20).
5. **Skipping**: blocked in named chains by `orderedApproverGate`; in role-based chains state machine only allows `review` at `submitted` and `approve` at `reviewed` (three-person) or `approve` at `submitted` (two-person); direct `approve` at `submitted` in three-person returns 409.
6. **Unauthorized direct API calls**: route handlers always call `access()` and `policyGate`/`workflowTransition` before write; `policyWrites` uses guarded SQL (`guard.sql` proof) and route-level optimistic guards (`etag`/`data=?`) so a failed update writes no binding/notification/incident; `acquireWrite` lease prevents parallel writes; tests assert direct transitions fail with 403/409.
7. **Approval order enforcement over policy change**: policy is frozen into `approval_bindings.data` at submit (`policyWrites` L158) and read from binding on later steps (`policyGate` L50–L51); changing the setting affects only future submissions (settings route preview says `appliesToNextSubmission`). Task policy freezes at preparation (`taskApproval.policy`) and `taskPolicyHeadGuard` guards policy head during preparation writes. Runtime DB shows binding for correction with frozen `two_person`.
8. **Audit trail**: `approval_bindings` stores policy snapshot plus `signoffs` array appended per review/approve/return step (`policyWrites` L159); route `audit` rows record actor email + action for transitions; task events store `taskEvent` with `sequence`, `actorId`, `actorRole`, `requestId`, `mode`, `risk`, `snapshot`, and return/rejection extra payloads. `approvalStepWrite` alert incidents and notification jobs provide separate delivery audit.
9. **Actual approving user identity**: `reviewed_by`, `approved_by` columns; `signoffs[].userId`; task `approvedBy`/`decision.actorId`; audit rows include `a.email`. `frozen-reports` exposes `approval:{preparedBy, reviewedBy, approvedBy, approvedAt}` from the approved extension row.

### Gaps and risks (evidence-based; not labelled vulnerabilities)

1. **Return authorization is not policy-driven outside `/api/control`** (section 6.9): any user with the route's edit/review/approve permission can return a pending record regardless of being the current named approver, and no signoff/notification is recorded. Confirmed by code in 12 route files; runtime test not performed. Classification: security/workflow gap (separation-of-duties bypass for rejection/return) — evidence: route handlers and `/api/control` L134–L141 contrast.
2. **Named approver bypasses role/permission checks** (`lib/permissions.ts` `workflowTransition` comment "A user named in the ordered approver list may act even without the role permission"; `policyGate` L52–L70 skips `requirePermission` in named branch). Runtime confirmed viewer named approver acts. Intentional design (documented comment in `approval-policy.ts` and `myApprovalSteps`), but a named user with minimal role can approve; owner must confirm whether this is acceptable or named list should be restricted to eligible roles.
3. **Fallback policy permits unreviewed policy configuration** (section 5.1); combined with API `POST /api/settings` requiring only `configure` permission (admin role has it), an admin can submit any module with no setting and default roles. Legacy/design gap.
4. **No server-side validation of named approver membership/state/role** in `normalizeSetting` (only string type). UI filters active members but API can store arbitrary userIds; a stored non-member/disabled user blocks the chain at that step because only that userId can act (`orderedApproverGate` compares `a.userId`, and `access()` rejects disabled members). Confirmed by code evidence; runtime API test not performed. Security/workflow gap.
5. **Disabled or removed configured approver stalls pending request**: `access()` rejects non-active members; no reassignment or skip; policy change does not affect frozen binding. Confirmed by code; runtime test not performed. Workflow gap. (If the approver remains active but loses role/permissions, named approver can still act because permission is skipped — so only account disable/removal or member deletion stalls.)
6. **First approver is also submitter deadlock**: runtime confirmed via pure functions (gate accepts approver[0], transition rejects self-approval; no other actor accepted). Workflow gap: request cannot progress except return; return resets to draft so submitter can no longer be approver only if policy changes before resubmission (binding is reset on new submit because a new binding row is inserted and latest rowid is used, so policy change before resubmit does take effect; while pending it is stuck).
7. **Chain breaks if `reviewed_by` is null at `reviewed` state**: `orderedApproverGate` computes `expected=-1` and returns 409 `لا يوجد اعتماد متوقع في هذه الحالة`; runtime confirmed. This can happen if legacy data has state reviewed without reviewed_by; minor backward-compatibility gap.
8. **Policy `mode` with named approvers**: when named approvers exist and length >= 2, `policyGate` returns `mode:'three_person'` regardless of the configured `two_person` mode (`{...policy, mode:'three_person'}` in named branch); `orderedApproverGate` enforces review steps for all but last. This is consistent with "N named approvers = sequence" but means a `two_person` policy with 2 named approvers behaves as a review + approve sequence, not merged. Design behavior to document.
9. **Simultaneous approvals**: write lease + optimistic guards make one request succeed and the other fail; pure-function prediction only; not runtime-tested with two live users (would require DB writes, not performed).
10. **`opening_status` → task direct approved** and **component import direct approved** (section 6.2, 6.5) bypass independence/policy; confirmed code evidence. Opening-status is intentional shortcut but lacks task-policy validation; component import is a workflow gap.
11. **Acceptance uses role permission, not policy** (section 6.4); release acceptance can be reviewed by any reviewer/approver (not owner-only), subject to independence from tester and evidence checks. Design inconsistency; no approval binding/notification.
12. **`etl_entry` `policyWrites` missing table mapping**: submitting an `etl_entry` with a non-null pending policy will call `policyWrites`, resolve `table` to null and throw `مسار موافقة غير مدعوم`. With no setting, `policyGate` returns `fallbackPolicy` as `policy` (not null) because not compliance entity, so `policyWrites` would run and throw. This suggests ETL submit/approve is currently broken at runtime whenever `policyGate` returns a policy. Code-inspection finding; not executed (no runtime test to avoid DB changes). Mark as confirmed code defect requiring verification in a safe test DB before fixing.
13. **No environment/role bypass via repository**: no direct API allowed without `access()`; token-based ingest routes (`/api/ingest/oooi`, `/api/ingest-tokens`) are machine paths with signature/token auth and do not perform approval transitions; `pools`, `leasing`, `redelivery-settlements`, `component-reserves`, `future`, `frozen-reports`, `reliability` GETs are read-only.

---

## 9. Confirmed root causes and unresolved questions

### Confirmed root causes (evidence-backed)

1. **Dual-engine architecture**: central `policyGate` engine for 58 registry codes + independent task engine. Root cause of task not honoring named approvers and not appearing in central policy UI.
2. **Unregistered policy entities**: `etl_entry`, `component_opening` implemented with `policyGate` but omitted from `approvalModuleCodes`/`normalizeSetting`/`approval-labels`; `etl_entry` also omitted from `policyWrites` map. Root cause of fallback-only behavior and ETL `policyWrites` defect.
3. **Return path duplicated per route**: only control route routes return/reject through `policyGate`; other routes bypass order enforcement, notifications, and signoffs.
4. **Two settings UIs with conflicting payloads**: new simple screen hardcodes role lists/mode/requireDocument and can reset a policy configured through the legacy editor; legacy approval editor remains in `Configuration.tsx` topic `approval` (L59–L69).
5. **Missing server validation for named approvers** and fallback-based fail-open policy resolution for non-compliance modules.
6. **Named approver independence/permission assumptions**: named approvers act without role permission; naming the submitter as first approver deadlocks the chain.
7. **Notification routing gaps**: return notifications missing outside control; role-based first-recipient-only email; live inbox ignores policy for planning/execution; focused role/access-grant mismatch can notify a user blocked by narrowed permissions.
8. **Independent direct-approved paths**: acceptance, hangar booking, component import, opening-status task write, execution recurrence write.
9. **Task policy freeze at preparation vs central freeze at submission**; task `POST /api/task-approval-policy` always requires owner, while `POST /api/settings` task is blocked (`kind==='approval' && code==='task'` throws) and program mode change is owner-only in settings route.

### Unresolved questions (need owner decisions)

1. Should returning/rejecting a pending request be limited to the current expected approver, or is any reviewer/approver intentionally allowed? If any is allowed, should it be audited as an approval step and close notifications?
2. Are named approvers intentionally allowed to act without role permissions (e.g., a `viewer` named as approver)? If not, should `normalizeSetting` and `policyGate` enforce a role allow-list at submit/act time?
3. Should the task engine be merged into `policyGate` (named approvers, order, submit-time freeze), or is the separate engine intentionally retained for task routine/technical modes? If retained, should tasks support named approvers and appear in the unified policy screen?
4. Should non-compliance modules fail closed like compliance when no policy setting exists, or keep the `admin/reviewer` + `admin/approver` fallback for backward compatibility?
5. Should `defect` reports, aircraft master data edits, AD imports, certificates, and hangar bookings remain without approval (NOT APPLICABLE), or are any of them intended to enter the approval policy?
6. Should `opening_status` approval be allowed to approve the linked task without task policy/independence checks, or should it route through the task engine?
7. Should component import continue to create approved components directly, or import as draft/submitted for approval?
8. Should acceptance review become policy-driven, or remain a separate owner-controlled release acceptance process?
9. What should happen when a named approver is disabled/removed while a request is pending: owner reassignment with audit, automatic skip to next, or explicit cancel/return?
10. Should a `two_person` policy with two named approvers keep the observed "review then approve" sequence, or should the first named approver be the single merged reviewer/approver in two-person mode?
11. Should policy changes produce in-app bell notifications for named approvers (currently only alert incident + email jobs) and requester notifications?

---

## 10. Evidence index (file paths, functions, line references)

Central engine and policy:
- `lib/approval-policy.ts`: `orderedApproverGate` L10–L18 (state -> expected index; N=1 merged step; N>1 review steps then final approve); `fallbackPolicy` L21; `eligibleMembers`; `policyGate` L29–L88 (submit L30–L47, compliance mandatory setting L34–L37, named branch L53–L60, role-based branch L61–L76, return branch L78–L87); `routePolicy` L91–L95; `approvalStepWrite` L101–L152 (closing prior notifications L106; final resolution L113–L116; info notifications L117–L124; incident creation L125; next-approver job L137; pending in-app recipients L139–L143; intermediate info L145–L151); `policyWrites` L156–L160 (approval binding insert L158, signoffs append L159); `myApprovalSteps` (tables map L170); `managedApprovalTargets`; `programApprovalMode`.
- `lib/permissions.ts`: `rolePermissions` (admin includes submit/review/approve/configure; planner submit + edit permissions; reviewer review/audit; approver approve/close/audit; viewer read); `requirePermission`; `workflowTransition` (names bypass rule comment; single approver L?–; three-person self-approval checks; two-person merged approve).
- `lib/settings.ts` L17: `normalizeSetting` `kind==='approval'` allowed code list (includes `task`, excludes `etl_entry` and `component_opening`; validates role lists and approvers only as strings; `requireDocument=code!=='document' && d.requireDocument===true`).
- `lib/approval-labels.ts` L5–L70 main labels; L71 `approvalModuleCodes = [...Object.keys(mainLabels), ...controlEntities]`; `approvalModuleLabel`.
- `lib/control-types.ts`: `controlLabels` (33 keys), `controlEntities`, `controlEditPermissions`.
- `app/api/settings/route.ts`: GET filters approval settings by `kind` list or `configure` permission/isOwner; POST requires `configure`; rejects `kind==='approval' && code==='task'`; program mode change owner-only; `saveSetting`; creates `approval-policy:<code>:<id>` incident + queued jobs for named approvers.
- `app/components/TaskApprovalPolicy.tsx`: L24 load `/api/settings`; L28 filters `kind==='approval'`; L33 `chooseModule` reads `p.data.approvers`; L52 `available=users.filter(u=>!approvers.includes(u.userId))`; L58 save payload hardcodes `reviewerRoles/approverRoles/requireDocument/mode:'three_person'`; L88 options from `approvalModuleCodes`.
- `app/components/Configuration.tsx`: `start` L34 merges existing setting data; `defaults` L33 approval default; `topic==='approval'` L59–L69 legacy module dropdown/mode/role checkboxes/requireDocument; `save` L48 posts `kind:'settings'` body.
- `app/components/ApprovalAccess.tsx`: `useApprovalAccess` (permission OR pending step key); `useManagedApproval`; `usePendingApproval`; context provider loads `/api/approvals/mine`.
- `app/api/approvals/mine/route.ts`: GET returns `{keys: myApprovalSteps, managed: managedApprovalTargets}`.
- `app/api/notifications/inbox/route.ts`: GET user_notification rows by `data.userId` + notification_read; POST ownership-checked mark-read.
- `lib/notifications.ts`: `evaluateNotifications` (keeps approval-step incidents active while open, L25; creates jobs by role); `claimNotifications`; `settleNotification`; `acknowledgeIncident`; `retryNotification`.
- `app/components/NotificationBell.tsx`: `TAB_BY_ENTITY` L11–L21 (missing entities); `concerns` L40–L46; server inbox + live items merge L54–L55.
- `lib/action-inbox.ts`: task approval items (state/draft, submitted/reviewed, contributors, `taskApproval.policy.reviewerRoles/approverRoles`); planning items loop (package/component/movement only, no policy check); execution items `execute_review`/`execute_approve` based on `review`/`approve` permission only.

Task engine:
- `lib/task-approval.ts`: `defaultTaskPolicy`; `normalizeTaskPolicy`; `transitionTask` (`return` eligible check based on permissions/roles; `requirePermission(a, action)`; roles from frozen `policy.reviewerRoles/approverRoles`; contributors independence; two-person combined `taskReviewDecision`); `validateTaskApproval` (two-person decision/independence validation; allows undefined `taskApproval` for historic/system tasks).
- `lib/task-approval-store.ts`: `currentTaskPolicy` (reads settings `approval/task`); `prepareTaskApproval` (freezes policy at preparation, sets `legacy`); `taskPolicyHeadGuard`; `workflowTaskSnapshot` (legacy path); `taskEvidence`; `checkTaskEvidence`; `evidenceGuard`; `taskEventWrites` (approval_bindings entity `task` with taskEvent sequence); `taskActorGuard`.
- `app/api/workflow/route.ts`: POST; L18 close rejected; L24 return recovery; L27 transitionTask; actions submit/review/approve/return/close; guarded batch + task event + audit.
- `app/api/workflow/bulk/route.ts`: POST bulk submit/review/approve per task.
- `app/api/task-approval-policy/route.ts`: GET (task policy/history/program policy), POST (owner-only; `target==='program'` saves program mode via settings; otherwise `normalizeTaskPolicy` and `saveSetting` for `approval/task`).
- `app/api/programs/route.ts` L36–L42 return/reopen local; L43 `programApprovalMode` + `workflowTransition`; L49 `policyWrites`; L50 supersede approved revision; L51 audit.
- `app/api/planning/route.ts` L19 `routePolicy(...,'planning',body)`; L29 cancel requires `approve`; L32–L36 return/reopen local; L37 `workflowTransition`; `policyWrites` after write; planning kinds in `lib/planning-context.ts` (L14 resource, L16 package, L26 component_opening).

Other module routes:
- `app/api/operations/route.ts` L56 `routePolicy(...,'correction',body)`; L62 delegate; L125 return local (`allowed(request_correction|review|approve)`), state rejected; L126 reopen; L127 `workflowTransition` with critical override/approvers; L130 `policyWrites`; correction kinds `lib/correction-reasons.ts` L46, L63, L84–L89.
- `app/api/execution/route.ts` L52 `routePolicy`; L96 initialize calls `prepareTaskApproval`; L125 return local; L138 task must be approved; L140 `workflowTransition` with execution policy; L159 next recurrence approved; L174 `policyWrites`.
- `app/api/control/route.ts` L132/L134 return via `policyGate`; L139/L141 reject via `policyGate`; L145 pay keeps/sets approved; L146 `policyGate` + authorization self-check + `workflowTransition`; L150 `policyWrites` + `controlledEffects`; `lib/controlled.ts` `controlledKinds=controlEntities`, `controlPermission`.
- `app/api/documents/route.ts` L41 return requires `manage_documents`; L43 submit/review/approve `policyGate`; L44 `policyWrites`, publish active version on approved.
- `app/api/inventory/route.ts` L21–L22 return/cancel local; L23 `policyGate`; L25 material approved reserves stock; L38 `policyWrites`.
- `app/api/defects/route.ts` L18 return local (`manage_technical`); L19 `policyGate` for non-defect kinds; L21 `policyWrites`.
- `app/api/technical/route.ts` L18 return local; L19 `policyGate`; L26 `policyWrites`; L27–L29 supersede on approved.
- `app/api/units/route.ts` L15 return local; L16 `policyGate`; L18 `policyWrites`.
- `app/api/assemblies/route.ts` L16 return local; L18 `policyGate`; L20 `policyWrites`.
- `app/api/opening-status/route.ts` L16 return local; L18 `policyGate`; L22 `policyWrites` + task written `reviewState:'approved'`.
- `app/api/schedule-variations/route.ts` L41 return local; L44 `policyGate`; L47 `policyWrites`; L29 requires task approved.
- `app/api/etl/route.ts` L3 import; L52 submit/review/approve; L57 `policyGate(db,a,etlKind,old,b.action)`; L58 `workflowTransition`; L78 `policyWrites` (entity `etl_entry` absent from table map).
- `lib/compliance-workflow.ts` L18 apply; L52 `policyGate`; L53 submit permission `managePerm`; L54 `workflowTransition`; L61 `policyWrites`.
- `app/api/airworthiness-directives/compliance/route.ts`, `.../workflow/route.ts`, `app/api/component-compliance/route.ts`: delegate to `runComplianceWorkflow`.
- `app/api/acceptance/route.ts` L17 review role check/independence/accept conditions; signoff owner-only; no approval binding.
- `app/api/hangar-planning/route.ts` L66 direct `state='approved'`.
- `app/api/imports/route.ts`: component insert `'approved'` with actor as submitted/reviewed/approved; task uses `prepareTaskApproval`; aircraft/stock/directive direct inserts.
- `app/api/data/route.ts`: aircraft/field save with `edit_aircraft`/`configure`; task prepare via `prepareTaskApproval`; no aircraft approval state.
- `lib/backup-format.ts` L99 task approval setting validation; L120 planning kind validation.

Runtime evidence (read-only copy of container DB `aeroplan-app-1:/var/lib/aeroplan/aeroplan.sqlite`, snapshot 2026-12-23):
- `members`: admin `shammout89@gmail.com` (`local:2620b3c1-...`), planner `planner@test.com`, reviewer `reviewer@test.com`, approver `approver@test.com`, all `state='active'`.
- `settings_versions` kind `approval`: only `ad_compliance` (`id=approval-seed-ad_compliance`) and `component_compliance` (`id=approval-seed-component_compliance`), `created_by='system'`, `created='2026-12-22T15:38:31.872Z'`, data `{reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,mode:'three_person',approvers:[]}`.
- `approval_bindings`: 1 row, entity `correction`, mode `two_person`, named approvers count 0.
- `corrections`: 1 row, kind `counters`, state `approved` (id `56ee4709-856d-468b-ab26-bb3c7b8aaecb`).
- `extension_items` approved rows: `lease_contract` 1, `lease_invoice` 1, `lease_settlement` 1 (no approval_bindings rows for these); `planning_items` 0; `program_revisions` 0; `accomplishments` 0; tasks: 3 with `reviewState='draft'`.
- `user_notification` count 3; `alert_incident` `approval-step:correction:56ee4709-...` state `resolved`.
- Pure-function runtime checks (temporary build of `lib/permissions.ts` and `lib/approval-policy.ts`, deleted after use):
  - `orderedApproverGate(['u1','u2'],'submitted',null,'u2','review')` → throws 403 `الاعتماد بانتظار المعتمد التالي في الترتيب`.
  - `orderedApproverGate(['u1'],'submitted',null,'u1','review')` → throws 409 `هذا المسار يدمج المراجعة والاعتماد في خطوة واحدة`.
  - `orderedApproverGate(['u1'],'submitted',null,'u1','approve')` → `{expected:0,next:null,final:true}`.
  - `workflowTransition({reviewState:'submitted',submittedBy:'u1',modifiedBy:'u1'},'approve','u1','viewer','three_person',['u1'])` → throws `يلزم اعتماد مستقل عن الإعداد والإرسال` (deadlock case).
  - `workflowTransition({reviewState:'submitted',submittedBy:'p',modifiedBy:'p'},'review','u1','viewer','three_person',['u1','u2'])` → succeeds with `reviewState:'reviewed'` (named viewer acts).
  - `workflowTransition(...,'review','r','reviewer','two_person')` → throws 409 merged-path message.
  - `workflowTransition(...,'review','x','planner','three_person')` → throws `ليس لديك صلاحية لتنفيذ هذا الإجراء`.
  - `orderedApproverGate(['u1','u2'],'reviewed',null,'u2','approve')` → throws 409 `لا يوجد اعتماد متوقع في هذه الحالة`.
  - `workflowTransition(...,'approve','r','approver','three_person')` with `reviewedBy:'r'` → throws independence message.
  - two-person combined approve by independent approver → `reviewState:'approved', reviewedBy/approvedBy=ap`.
  - `orderedApproverGate(['u1','u2'],'submitted',null,'u1','review')` → `{expected:0,next:'u2',final:false}` (multi-approver sequence).

Tests explicitly **NOT** performed (reason: they would modify DB/config or require live writes):
- Live HTTP submit/review/approve/return on any route with real accounts (would create records, bindings, notifications, audit rows).
- Simultaneous two-user approval race on live server.
- Disabled configured approver flow on live server.
- ETL submit/approve runtime failure check (code-evidence only).
- Component import commit runtime check (code-evidence only).
- UI click checks of TaskApprovalPolicy/Configuration/NotificationBell/ActionInbox (not executed; code inspection only).
- Browser screenshots/preview (not performed for this phase).

---

## 11. Recommended unified architecture

Goal: one policy registry, one engine, one policy schema, one return path, one notification path, explicit exceptions.

1. **Single module registry** (`lib/approval-labels.ts` + `normalizeSetting`): derive both `approvalModuleCodes` and the settings allow-list from one exported list so they cannot diverge. Add `etl_entry` and `component_opening`; either add `task` with a documented separate schema or move task into the same schema (see 2).
2. **Single policy schema**: `{version, mode:'two_person'|'three_person', reviewers:{roles,users?}, approvers:{roles,users}, requireDocument, ...}` stored in `settings` `kind='approval'` for every module including task (task-specific fields `routineMode/technicalMode/procedureReference/combinedAcknowledged/changeReason` kept in the task record or embedded in a `task` sub-object to preserve backup validation). Freeze the policy snapshot into `approval_bindings` at **submit** for all modules (task freezes at submit, not preparation; preparation may store a draft reference only).
3. **Single server engine** (`lib/approval-policy.ts`): `submit/review/approve/return` all call `policyGate`; add a shared `returnGate` that enforces the same actor eligibility as approve (current expected approver, or explicit reviewer-role policy), validates reason, calls `policyWrites` so the binding signoff is appended, open notifications close, incident resolves, requester is notified, and queued jobs cancel. Remove local return branches from routes; routes only call the engine.
4. **Fail-closed by default with explicit opt-in fallback**: require a configured policy for every approval-gated module (return 409 `يلزم تهيئة سياسة الاعتماد` like compliance); if backward compatibility demands fallback, make it an explicit `legacyFallback` flag in code/test fixtures, not an implicit path. For records whose binding is missing on review/approve, return a clear 409 instead of silently using hardcoded roles (or migrate them at deploy).
5. **Named approver validation**: `normalizeSetting` must validate each approver ID exists in `members` for the workspace, is active, and (if owner approves) holds a role in `reviewerRoles ∪ approverRoles`; reject unknown/disabled IDs. Define precedence explicitly: named list first; if empty, role lists. State it in UI and tests.
6. **Self-approval rule for named chains**: at submit, reject a policy whose first expected approver is the submitter, or skip to the next non-submitter with audit (choose with owner). At minimum return a clear 409 and allow only return-to-draft, not a deadlock. If a named approver is disabled/removed, add an owner-authorized reassignment endpoint that records an audit event and re-freezes the approver list (or explicit cancel), rather than silent skip.
7. **Unified task approval**: either (a) route task submit/review/approve/return through `policyGate` with task's routine/technical sub-policy and named approver list, keeping `transitionTask` logic as a domain validator called by the engine; or (b) if separate engine is retained, add named approvers + ordered gate + submit-time freeze + unified notifications to it and expose task in the central policy screen. Option (a) removes the dual-engine risk.
8. **Unified notifications**: one routing function reads the frozen binding (next approver(s), requester, previous approvers, role fallback recipients). Notify next approver(s) via in-app + email; notify requester/previous approvers in-app (and email if desired); on return notify requester + all approvers; on final approval resolve incident and notify requester + prior approvers; never notify a user whose effective permissions (including access grants) cannot perform the action. Make `myApprovalSteps` return role-based steps too using effective permissions, so the bell and live inbox use one source. Update `TAB_BY_ENTITY` from the registry.
9. **Single policy UI**: keep `TaskApprovalPolicy.tsx` as the only editor for all modules (including task), show mode/requireDocument/role lists only when relevant, prevent silent resets, and either remove the legacy `approval` topic from `Configuration.tsx` or redirect it to the new screen. Server `POST /api/settings` should accept both old and new payload shapes during migration without dropping `approvers`.
10. **Explicit exception list**: mark `acceptance`, `hangar_booking`, `imports` non-task, `opening_status` task write, `execution` recurrence, and `data` master data as documented exceptions in code comments and the audit matrix. Convert component import to draft+submit (or explicit policy) unless owner keeps the exception. Keep `opening_status` task approval routed through the task engine or record a documented exception.
11. **Audit completeness**: append signoffs for return/reject via `policyWrites`; include `policy.settingId`, policy version hash, and frozen approver list in binding (already partially); keep audit rows for all transitions. Add a read-only admin report endpoint for approval chain status if needed.

---

## 12. Proposed implementation plan (after owner approval; do not start before)

Sequence (smallest safe changes first; each step gated by tests and progress-file update):

- **Phase A – Registry and validation hardening (no behavior change for configured paths)**
  1. Derive `approvalModuleCodes` and `normalizeSetting` allow-list from one registry; add `etl_entry`, `component_opening`; add `etl_entry` to `policyWrites` table map; add `approvalModuleLabel` entries; add `etl_entry` return action or mark ETL not-returnable.
  2. Add server validation for approver IDs (active member, role check per owner decision) and reject invalid IDs with 400.
  3. Fix `TaskApprovalPolicy.tsx` save payload to preserve existing `mode`, `requireDocument`, role lists; expose mode/requireDocument with owner-only control matching `settings` route rules; show validation error when no policy exists.
- **Phase B – Unified return path and notifications**
  4. Add `return` handling to `routePolicy`/`policyGate` contract and call it from all module routes (programs, planning, operations, execution, documents, inventory, defects, units, technical, assemblies, opening-status, schedule-variations, etl) with the same permission/approver check; route `policyWrites` so binding signoff, incident resolution, and requester notification occur. Keep existing response shapes (state `rejected` vs `draft`) per module unless owner changes.
  5. Fix role-based notification recipient calculation to use effective permissions (access grants) and role lists; add email/in-app parity; fix missing return notifications; fill `TAB_BY_ENTITY` from registry.
  6. Make `myApprovalSteps` include role-based next steps; make `action-inbox.ts` policy-aware for planning/execution or hide live actions for policy-managed targets and rely on server steps.
- **Phase C – Named approver edge cases and task unification**
  7. Decide and implement self-approval/named-approver policy (reject submitter-as-first-approver at submit, or skip with audit), disabled-approver reassignment endpoint, and reviewed_by-null chain recovery/invalid-state error message.
  8. Migrate task to unified schema/engine (or add named approvers + ordered gate + submit-time freeze to task engine), preserving `normalizeTaskPolicy` backup validation and task two-person confirmation rules. Update `POST /api/settings` and `/api/task-approval-policy` accordingly (owner-only retained for task/program mode changes if required).
- **Phase D – Close bypasses / explicit exceptions**
  9. Component import: import as draft/submitted through approval (or document owner-approved exception).
  10. Opening-status task write: route through task approval or document exception.
  11. Acceptance/hangar/master-data exceptions documented; decide whether any should enter policy.
  12. Fail-closed policy resolution for non-compliance modules (or explicit opt-in fallback flag); migrate existing pending records without bindings per owner decision.

Each phase: update `docs/IMPLEMENTATION_PROGRESS_AR.md` and `docs/PROGRESS_STATE.json` with result, evidence, limitations, next step; never claim runtime pass without an executed check.

---

## 13. Regression test cases for every affected module

Minimum cases per module/engine (existing suites that should be extended or preserved: `tests/approval-policy-ordered.integration.mjs`, `tests/approval-policy-module.integration.mjs`, `tests/task-approval-policy.integration.mjs`, `tests/program-approval-policy.integration.mjs`, `tests/access.integration.mjs`, `tests/extensions.cases.mjs`, `tests/technical.cases.mjs`, `tests/ad-compliance-post.integration.mjs`, `tests/component-compliance.integration.mjs`):

1. **Registry parity**: every code in `approvalModuleCodes` is accepted by `POST /api/settings` with valid policy; every `policyGate` entity is in registry; `normalizeSetting` rejects unknown code; `etl_entry`/`component_opening` accepted after Phase A; `policyWrites` succeeds for every entity in the registry and for `etl_entry`.
2. **Named approver order (per module: program, correction, execution, package, component, movement, document, material, stock_move, technical_revision, applicability, technical_execution, unit_classification, unit_usage, unit_correction, unit_service, deferral_rule, deferral, defect_extension, rectification, ad_compliance, component_compliance, assembly, opening_status, schedule_variation, and every control entity)**:
   - N=1: submitter distinct from approver → approve at submitted succeeds, state approved; separate review returns 409.
   - N=2: approver[1] first → 403; approver[0] review → reviewed; approver[1] approve → approved; approver[0] approve again → 409; approver[1] review skipped.
   - N=3: sequence approver[0] review, approver[1] review, approver[2] approve; out-of-order rejected.
   - Submit binding snapshot equals policy; changing setting after submit does not change pending expected approver or mode; a new submission uses the new policy.
   - Return by non-expected approver (if owner restricts) → 403; return by expected approver (or reviewer per owner decision) → draft/rejected, signoff appended, incident resolved, requester notified, queued job cancelled.
   - Self-approval: submitter as expected approver → defined error (no deadlock); submitter as non-first approver (if allowed) → error at their step.
   - Named approver with `viewer` role: allowed or rejected per owner decision (lock behavior in test).
   - Approver disabled/removed → defined behavior (reassignment endpoint or explicit stall error with owner path); member without active state cannot act.
   - Simultaneous approval: two parallel requests for same step → exactly one succeeds, other 409/403; binding has one signoff.
3. **Role-based/fallback behavior**: with no policy setting for a non-compliance module → either 409 fail-closed (post Phase D) or explicit fallback test; with setting but no named approvers → reviewerRoles/approverRoles enforced by effective permissions; access-grant narrowed permission → action rejected and notification not sent to that user; two_person mode: combined approve allowed for independent approver, review rejected 409; three_person same reviewer cannot approve; critical priority correction forces three_person even with two_person policy.
4. **Task engine**: current `task-approval-policy` tests pass; routine two_person vs technical three_person; contributors independence; missing document evidence when requireDocument; freeze at preparation vs submit after Phase C; bulk workflow per-task results; opening-status task write behavior; execution recurrence next-task approved behavior; task in central policy screen if Phase C changes UI.
5. **ETL**: save draft; submit with/without approval setting; approve; RTS signed; webhook `etl.approved`; policyWrites does not throw after registry map fix; no return action unless added.
6. **Compliance**: submit without setting → 409; with setting named approvers sequence; apply requires approved and approver permission; submit permission manage_technical/manage_components; return requires reason; evidence/date validation unchanged.
7. **Return path regressions**: each module's existing return test still passes; returned record state matches existing UX (`draft` for most, `rejected` for programs/planning/operations corrections); `reopen` still creator/owner only; no success notification remains open for the returned record; stale queued job canceled.
8. **Notifications**: submit named → only next approver in-app/email; submit role → all eligible effective-permission reviewer-role members in-app, first email; review intermediate → next + requester/previous info; final approve → requester + previous/reviewer info, incident resolved; return/reject → requester + approvers, title includes reason; no recipient who lacks effective permission; NotificationBell `TAB_BY_ENTITY` covers every registry code; inbox mark-read ownership (only own notifications); policy update creates admin incident and named-approver jobs.
9. **UI policy screen**: selecting a module loads its current approvers and mode; save preserves mode/requireDocument/roles; add/remove/reorder persists; read-only for non-owner; server rejects invalid module/approver; legacy `Configuration.tsx` approval editor does not overwrite named approvers; both editors show consistent state.
10. **Security**: `checkOrigin` rejection; non-active member rejected; access grant expiry/narrowing; read-only user cannot submit/review/approve via API; self-review of authorization kind blocked; `policyWrites` guard writes nothing when record update didn't land (fault injection/etag mismatch); audit trail contains actor email and signoffs for every step incl. return.
11. **Backward compatibility**: backup capture/validate/restore for legacy task approvals (existing `task-approval-policy` restore tests), legacy approval settings without `approvers`/`mode` normalize to defaults, legacy pending records without bindings handled per owner decision, seeded compliance settings still load, settings history preserved and version increments.
12. **Import/hangar/acceptance**: component import behavior test (currently approved directly; after Phase D draft/submitted); hangar booking creation as approved; acceptance review role/independence/signoff unchanged or policy-driven per decision.

Runtime evidence for each test must come from executed tests; mark any not executed as NOT TESTED.

---

## 14. Risks and backward-compatibility considerations

1. **In-flight records with frozen bindings**: production has 1 correction binding (`two_person`, no named approvers). Making fallback fail-closed or validating bindings must not break it; migration/compat path needed. Any pending task in `submitted`/`reviewed` uses `taskApproval.policy` frozen at preparation; changing task schema must keep `validateTaskApproval` accepting existing records (it currently allows `taskApproval===undefined` for historic/system tasks and validates `legacy===true` with `normalizeTaskPolicy(...,true)`).
2. **Backup compatibility**: `lib/backup-format.ts` validates `settings_versions` approval `task` data via `normalizeTaskPolicy` (L99) and planning kinds (L120). Adding new policy fields or changing task shape requires updating `validateSnapshot`/`normalizeTaskPolicy` while keeping old snapshots valid; tests in `task-approval-policy.integration.mjs` (restore/legacy tests) must pass.
3. **Seeded compliance settings**: `approval-seed-ad_compliance` and `approval-seed-component_compliance` (created_by `system`) have `approvers: []`; policy UI must expose them and saving must keep validation (mode/roles). Do not delete seeded settings.
4. **Settings versioning**: `saveSetting` uses optimistic `previousId` and append-only `settings_versions`; changes to policy payload must preserve `previousId` checks and `settings_versions` history; `POST /api/settings` blocks `approval/task` (use `/api/task-approval-policy`), and program mode change requires owner in settings route — preserve these owner constraints or update tests intentionally.
5. **Existing tests asserting role-based fallback**: `tests/extensions.cases.mjs` configures `material` with reviewerRoles `['reviewer']`, then changes to `['admin']` and expects owner review 403/reviewer review success, approver approve; `tests/program-approval-policy.integration.mjs` expects admin settings write 403 and owner mode change; `tests/task-approval-policy.integration.mjs` expects owner-only task policy and settings write approval/task 403. Fail-closed or role-validation changes must update these intentionally, not silently break them.
6. **Existing `approval-policy-module` test** expects every `approvalModuleCodes` code accepted by settings route and no `workflowTransition` call omitting ordered approver list; adding `etl_entry`/`component_opening`/`task` codes must be matched in `normalizeSetting` and tests.
7. **Return state semantics differ per module** (`draft` vs `rejected`; programs/planning/corrections use `rejected` with `reopen`; control has both `return`→draft and `reject`→rejected). Unifying return must preserve each module's client expectations or update UI/tests together.
8. **Notification payload shape**: `approvalStepWrite`/`user_notification` data fields (`entity`, `targetId`, `step`, `rejectionReason`, `userId`) are consumed by `notifications/inbox`, `NotificationBell.TAB_BY_ENTITY`, and tests; new entity codes need tab mapping to avoid dashboard fallback.
9. **Concurrency and leases**: write-gate lease serializes per workspace, so long approval flows do not race, but a dual-approval race test must use separate HTTP requests and expect 409/403; keep optimistic `etag`/`data=?` guards in `policyWrites` to avoid binding writes when the record update fails.
10. **Performance**: `policyGate` does multiple queries per action (setting, binding, eligible members, published docs) and `myApprovalSteps` loads all bindings/chunks; adding role-based step computation and per-entity policy checks must keep bounded queries and existing caching/guards to avoid slowing workspace lists.
11. **UI owner-lock and permissions**: `TaskApprovalPolicy` uses `canEdit = isOwner` while server POST uses `configure` permission (admin); preserve owner-exclusive task/program mode rules while allowing admin owner to save modules. Do not expose policy editing to non-admin roles accidentally.
12. **Direct writes and reporting**: `hangar_booking`, `acceptance`, `imports` component, `opening_status` task write, and `execution` recurrence writes affect downstream reports (`frozen-reports`, `reliability`, `backup-format`); any change to their state must preserve report invariants and audit trails.
13. **No environment/role bypass via repository**: no direct API allowed without `access()`; token-based ingest routes (`/api/ingest/oooi`, `/api/ingest-tokens`) are machine paths and do not perform approval transitions; `pools`, `leasing`, `redelivery-settlements`, `component-reserves`, `future`, `frozen-reports`, `reliability` GETs are read-only.

---

## 15. Status

- Investigation completed; report written to `docs/PHASE7_APPROVAL_POLICY_AUDIT.md`.
- No source code, database, schema, configuration, commits, or deployments were changed.
- Temporary files used for read-only queries and pure-function checks were deleted.
- Implementation is stopped pending explicit owner approval of the findings and plan, especially the decisions listed in section 9 (unresolved questions).
