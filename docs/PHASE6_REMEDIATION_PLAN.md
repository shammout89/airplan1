# AeroPlan Phase 6 – Remediation Preparation Report

Date: 2026-12-23
Scope: Read-only investigation and design. No code, database, configuration, or data changes were made.

## 1. Executive summary

Three approved issues from Phase 5 were investigated and turned into implementation-ready designs. No implementation was performed.

1. Aircraft master data Add button: The button is disabled when the catalog is not ready or has an error. Runtime inspection shows the catalog loads successfully for an admin user and the button then works. The defect is a silent disabled state with no user-facing reason or retry. Root cause: UI defect (partially confirmed).
2. Approval notifications: Notification routing is defined in approval-policy.ts and approvalStepWrite. In two_person mode, submit notifies reviewers, not approvers; approve notifies requester and reviewers. This matches the merged review/approve step, but the reviewer cannot approve and sees an actionable-looking notification. Proposed routing keeps workflow transitions unchanged and notifies users who can act next. Root cause: intended behavior with a notification/UI inconsistency (confirmed).
3. AD compliance matrix date validation: Server-side validation already rejects a Compliant status without a compliance date. The UI only relies on the HTML required attribute and reports server errors as a generic top-level message. Proposed UI adds an in-field error, focus, and value preservation. Root cause: UI gap over existing server rule (confirmed).

## 2. Evidence collected

### 2.1 Aircraft master data

Files inspected:
- app/components/AircraftReferences.tsx
- app/components/AircraftCatalogProvider.tsx
- app/aircraft-catalog-store.ts
- app/api/aircraft-references/route.ts
- lib/aircraft-references.ts

Runtime evidence:
- GET /api/aircraft-references as admin returns items: [] and permissions including all six reference permissions.
- Database query: extension_items has 0 rows with kind = aircraft_reference.
- The browser snapshot shows the Add button rendered and enabled after catalog sync, and clicking it opens the "New definition" form.

Code evidence:
- catalogUnavailable is defined as !catalog.ready || !!catalog.error.
- The Add button uses disabled={busy || catalogUnavailable}.
- open() is the click handler and sets form to a non-null object.
- The catalog store sets ready=true only after a successful fetch with an items array.

### 2.2 Approval notifications

Files inspected:
- lib/approval-policy.ts
- lib/permissions.ts
- app/api/operations/route.ts
- app/components/Operations.tsx
- app/components/NotificationBell.tsx

Runtime evidence from the database:
- approval_bindings for correction 56ee4709-856d-468b-ab26-bb3c7b8aaecb: mode=two_person, reviewerRoles=[admin,reviewer], approverRoles=[admin,approver], approvers=[].
- user_notification rows: 3. On submit, reviewer received "Approval required: Correction requests". On approve, admin and reviewer received "Approved: Correction requests (approver@test.com)".
- notification_job row: cancelled, recipientId = reviewer user id.
- alert_incident row: resolved.
- Self-approval prevention verified in Phase 4 and by workflowTransition checks on submittedBy/modifiedBy.

### 2.3 AD compliance date validation

Files inspected:
- app/components/AirworthinessDirectives.tsx
- app/api/airworthiness-directives/compliance/route.ts
- app/api/airworthiness-directives/compliance/workflow/route.ts
- lib/fleet-compliance.ts (normalizeCompliance)
- lib/compliance-workflow.ts

Runtime evidence:
- normalizeCompliance throws "تاريخ الامتثال مطلوب عند حالة «ممتثل»" when status is compliant and complianceDate is empty.
- normalizeCompliance throws "مرجع الامتثال مطلوب عند حالة «ممتثل»" when complianceReference is empty.
- The UI marks the date input required only when status is compliant.
- saveCompliance validates applicability reasons but does not validate the compliance date before submit.
- Server errors are shown through modalError, a generic top-level message.

## 3. Root cause classification

- Issue 1 (Aircraft Add button): Partially confirmed. The disabled state and its cause are proven by code. Live runtime for admin shows the button works after catalog load. Missing evidence: a captured failure case where catalogUnavailable is true, plus console/network logs for that case.
- Issue 2 (Approval notifications): Confirmed. Current routing is intentional two_person behavior; the inconsistency is that reviewers receive an actionable notification they cannot act on.
- Issue 3 (AD compliance date): Confirmed. Server validation exists; the UI lacks field-level handling.

## 4. Current behavior

### 4.1 Aircraft Add button

- catalogUnavailable = !ready || error.
- When true, Add, Edit, disable/enable, and history buttons are disabled.
- The catalog error is shown as a top-level message, but the disabled button has no explanation.
- A user with no reference permissions sees a permission error instead of the catalog.

### 4.2 Approval notifications

Current routing:

- Submit in two_person mode:
  - reviewerRoles members, excluding submitter, receive "Approval required".
  - No notification is sent to approverRoles.
  - The submitter is excluded.
- Review action in three_person mode:
  - approverRoles members, excluding actor, receive "Approval required".
  - Requester receives an informational "Reviewed" notification.
- Approve action:
  - Requester and reviewerRoles members, excluding actor, receive "Approved".
- Return action:
  - Requester and all approvers/reviewers receive "Rejected".
- Final decision closes open notifications for the record and resolves the alert incident.

### 4.3 AD compliance date

- Status "compliant" requires complianceDate and complianceReference on the server.
- The UI date input has required={status==='compliant'}.
- saveCompliance checks only applicability reasons.
- Server errors are shown as modalError.
- Other entered values remain in modal state on error.

## 5. Proposed design

### 5.1 Aircraft Add button

- Show the disabled reason next to the button or as helper text when catalogUnavailable.
- Add a retry control that calls catalog.refresh(true).
- Keep the button disabled while catalogUnavailable is true.
- Keep permission-based behavior: users without any reference permission see the existing permission message.
- Do not change catalog fetch logic or data.

### 5.2 Approval notifications

Proposed routing for two_person mode:
- Submit: notify users who can approve. In two_person mode that is approverRoles plus admin, excluding the submitter. Do not notify reviewer-only users with an actionable approval message.
- Approve: notify requester and relevant roles with "Approved".
- Return: notify requester and relevant roles with "Rejected" and reason.
- Preserve self-approval prevention and transition rules.

Proposed routing for three_person mode:
- Submit: notify reviewerRoles with "Approval required".
- Review: notify approverRoles with "Approval required"; requester receives "Reviewed".
- Approve: notify requester and reviewers with "Approved".
- Return: notify requester, reviewers, and approvers with "Rejected" and reason.

Recipient-selection rules:
- Exclude the acting user from actionable notifications.
- Exclude the submitter from actionable approval notifications where applicable.
- Notify only users with the required role and active membership.
- Use user_notification rows for in-app bell items; keep alert_incident and notification_job behavior for queued email.

Proposed titles and messages:
- Actionable: "Approval required: {entity label}".
- Informational reviewed: "Reviewed: {entity label} ({actor})".
- Informational approved: "Approved: {entity label} ({actor})".
- Rejected: "Rejected: {entity label} ({actor})" with rejection reason.

Impact analysis:
- Existing user_notification rows remain valid; no migration needed.
- New routing changes only future notifications.
- No changes to approval_bindings or workflow transitions.

### 5.3 AD compliance date validation

Proposed UI behavior:
- When status is Compliant and complianceDate is empty, show an in-app error tied to the date field.
- Mark the date input with an error style and aria-invalid.
- Focus the date input.
- Preserve all other entered values.
- Keep the generic server error display for unexpected failures.
- Keep server-side validation unchanged.

Proposed error message:
- "Compliance date is required when status is Compliant."

API validation requirements:
- Keep the existing required checks for complianceDate and complianceReference.
- Keep ISO date format validation.
- Keep counter and applicability rules.

## 6. Files and functions likely to be affected

Issue 1:
- app/components/AircraftReferences.tsx: open, catalogUnavailable handling, Add button.
- app/components/AircraftCatalogProvider.tsx: catalog state exposure.
- app/aircraft-catalog-store.ts: ready/error/refresh.

Issue 2:
- lib/approval-policy.ts: policyGate, approvalStepWrite.
- lib/permissions.ts: workflowTransition (no change required).
- app/api/operations/route.ts: notification consumption (no change required).
- app/components/Operations.tsx: action button visibility (no change required).
- app/components/NotificationBell.tsx: display (no change required).

Issue 3:
- app/components/AirworthinessDirectives.tsx: saveCompliance, modal error state, date input.
- lib/fleet-compliance.ts: normalizeCompliance (no change required).
- app/api/airworthiness-directives/compliance/route.ts: error response (no change required).

## 7. Risk and regression impact

- Issue 1: Low. UI-only change; no data or API impact.
- Issue 2: Medium. Notification routing affects user experience and alert records. Requires regression tests for both workflow modes.
- Issue 3: Low. UI validation only; server rules remain strict.

## 8. Detailed test cases

### 8.1 Aircraft Add button

TC-A1: Catalog loads successfully. Expected: Add button enabled; click opens form.
TC-A2: Catalog fetch fails. Expected: Add button disabled; reason and retry shown; no silent failure.
TC-A3: User lacks all reference permissions. Expected: permission message shown; no catalog.
TC-A4: Catalog still loading on first render. Expected: disabled state is temporary and resolves.

### 8.2 Approval notifications

TC-B1: two_person submit by admin. Expected: approver receives actionable notification; reviewer does not.
TC-B2: two_person approve by approver. Expected: requester and reviewer receive "Approved".
TC-B3: two_person return. Expected: requester and relevant roles receive "Rejected" with reason.
TC-B4: three_person submit. Expected: reviewers receive "Approval required".
TC-B5: three_person review. Expected: approvers receive "Approval required"; requester receives "Reviewed".
TC-B6: three_person approve. Expected: requester and reviewers receive "Approved".
TC-B7: self-approval attempt. Expected: rejected by server; no notification change.
TC-B8: existing notifications remain readable after routing change.

### 8.3 AD compliance date

TC-C1: Status Compliant with valid date. Expected: save succeeds.
TC-C2: Status Compliant with empty date. Expected: in-app field error; focus on date; values preserved; no server call or server rejection handled.
TC-C3: Status Compliant with invalid date. Expected: in-app or server error; values preserved.
TC-C4: Status Pending with empty date. Expected: save succeeds.
TC-C5: Status Not Applicable with empty date. Expected: save succeeds.
TC-C6: Status Compliant with empty reference. Expected: server error shown; values preserved.

## 9. Implementation sequence and dependencies

1. Implement Aircraft Add button UI fix (independent).
2. Implement AD compliance date UI validation (independent).
3. Implement approval notification routing changes after owner approval (depends on test cases TC-B1 to TC-B8).
4. Run regression tests for all three issues.
5. Owner review before any code change.

## 10. Items requiring owner approval

- Change notification recipients in two_person mode (reviewer-only users no longer receive actionable approval notifications).
- Add UI validation and focus behavior for AD compliance date.
- Add disabled-state explanation and retry for the Aircraft Add button.
- Confirmation that no database migration or data change will be performed.

## 11. Research and design validation

Documented facts:
- FAA AC 39-9 states AD records must include the date and time the required action was accomplished, and for recurring ADs the next due point. Source: https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC%2039-9.pdf
- 14 CFR 91.417(a)(2)(v) requires the current status, method of compliance, AD number and revision date, and for recurring ADs the time and date when the next action is due. Source: https://ecfr.gov/current/title-14/chapter-I/subchapter-F/part-91/subpart-E/section-91.417
- EASA guidance notes the CRS date is the legal accomplishment date for maintenance tasks, including ADs, and calendar-based repetitive tasks need attention to lag. Source: https://www.easa.europa.eu/en/faq/19496
- IFS aviation maintenance documentation describes approval workflows where a requester submits and authorized approvers review and approve, with rejection returning for correction. Source: https://docs.ifs.com/ifsclouddocs/26r2/AviationMaintenanceProgramManagement/ActivityApproveOrRejectChanges.htm
- OpexMX documentation describes no self-approval and notifications to named approvers and requesters on decision. Source: https://mx.opexcg.com/docs/en/workflows

Design recommendations (not documented facts):
- Notify only users who can perform the next action, rather than all reviewers.
- Show an in-app field error and focus the missing compliance date instead of relying on browser validation.
- Explain disabled catalog actions and provide retry.

No claim is made that any external system supports a feature unless the linked documentation supports it.
