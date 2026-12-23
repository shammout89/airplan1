# Approval module registry — Phase A

## Purpose

The central approval engine uses a canonical module registry in `lib/approval-labels.ts`.

- `approvalModuleCodes` is the UI/setting selector list for central approval modules.
- `approvalModuleStorage` defines the backing table, workspace/owner scope column, and optimistic proof column used by `policyWrites`.
- `approvalModuleLabel` provides the display label in Arabic and English.

The registry is the source used by `lib/settings.ts` to validate approval-setting module codes and by `lib/approval-policy.ts` to select the guarded write target.

## Registered module exceptions

- `etl_entry`: stored in `extension_items`, scoped by `workspace_id`, guarded by `etag`.
- `component_opening`: stored in `planning_items`, scoped by `workspace_id`, guarded by `etag`.
- `task`: intentionally excluded from `approvalModuleCodes` because it uses the separate task-policy engine and endpoint. Its storage metadata remains present for compatibility with shared policy helpers.

## Named approver validation

Before saving a central approval setting, the API validates that every named approver:
- is a non-empty, trimmed string;
- is unique in the ordered list;
- belongs to an active membership in the current workspace.

An empty list remains valid for role-based approval policies. Invalid identifiers are rejected; they are not silently filtered out.

The program-policy endpoint applies the same validation. The task-specific policy remains separate.

## Preserving policy fields

The ordered-approver editor uses `updateApprovalApprovers` to update only the ordered list while preserving existing reviewer roles, approver roles, mode, document requirement, and additional policy fields. Defaults are supplied only where the previous policy has no valid value. The legacy Configuration editor also preserves the saved ordered approver list when editing other approval-policy fields.

## Compatibility

This phase does not rewrite existing `approval_bindings`, change task-engine behavior, change role/fallback semantics, or alter return/reject behavior. New policy validation applies when a policy is saved; existing frozen approval bindings remain unchanged.

## Regression checks

Run:

```sh
npm run test:approval-registry
node tests/etl.integration.mjs
```

The registry test checks module coverage, labels, storage metadata, active-member validation, duplicate/malformed identifier rejection, policy-field preservation, and the ETL/component-opening guarded write targets.
