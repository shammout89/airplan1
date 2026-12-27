# AeroPlan Phase B — Complete Evidence and Owner Review Report

| Field | Value |
|---|---|
| Report date | 2026-12-26 |
| Repository | https://github.com/shammout89/airplan1 |
| Branch inspected | `main` |
| HEAD commit inspected | `ab287eb36a02a1bff3dec872fb23f8dcafa300af` |
| Remote `origin/main` at inspection | `ab287eb36a02a1bff3dec872fb23f8dcafa300af` |
| Working tree at inspection | Clean (`git status --porcelain` returned no rows) |
| Report scope | Read-only evidence collection and documentation only |
| Changes made for this report | Only this new file, `docs/PHASE_B_COMPLETE_OWNER_REVIEW_REPORT.md` |
| Phase B status | **OPEN** |
| `finalClosure` | `false` |
| Closure recommendation | **None. This report does not recommend closing Phase B.** |
| Supersession note | Historical report at `ab287eb`/run 966. Later repository evidence at `485ff77` with successful CI run #52056357801 supersedes the older HEAD/run reference; see `docs/DEPLOYMENT_TRUST_DECISION.md` for the 2026-12-27 F-02/F-03/F-07 decision. Phase B remains **OPEN** and `finalClosure=false`. |

**Reporting conventions used in this report**

- Every check has a status: `PASSED`, `FAILED`, `SKIPPED`, `NOT RUN`, or `BLOCKED`.
- Findings are labelled by type where useful: **Confirmed fact**, **Source-code observation**, **Test evidence**, **Historical record**, **Architectural risk**, or **Inference**.
- "PASSED" for the lint gate means the ratchet passed, not that lint debt is zero.
- "PASSED" for the production dependency audit covers production dependencies only, not all dependencies.
- Synthetic fixtures, local test SMTP, and automated NVDA runs are not treated as operational acceptance.
- The large state file `docs/PROGRESS_STATE.json` was not read in full; see Section 6 and Section 13 for exactly what was examined.

---

## 1. Executive Summary

1. **Repository state is clean and reproducible.** `main` is at `ab287eb36a02a1bff3dec872fb23f8dcafa300af`, equal to `origin/main`. No branches or pull requests were created. No application source, schema, migration, permission, or Phase A file was changed since the prior Phase B audit commit `3228b71`; the corrective commits touched `tests/`, `docs/`, and `.github/workflows/docker.yml` only.
2. **Phase B remains OPEN and `finalClosure=false`.** This is recorded in `docs/PROGRESS_STATE.json` (top-level `finalClosure: false`, `updatedAt: 2026-12-25T22:45:00.000Z`) and in `docs/PHASE_B_APPROVAL_GOVERNANCE.md:5`.
3. **Phase B software tests run locally at the inspected HEAD and all passed.** Ten Phase B integration tests exited 0 with these check counts: gap1 72, gap2 33, gap3 34, gap4 60, gap5 6, gap6 6, opening-status 36, schedule-variation 40, named-chain 105, notification-transport 94. Ten approval-related suites also exited 0 (counts 152, 73, 59, 22, 27, 204, 90, 35, 34, 361).
4. **Local quality gates passed with the expected legacy debt.** `tsc --noEmit` returned 0 errors (exit 0); build printed `Build complete.` (exit 0); `scripts/lint-baseline.mjs` printed `ESLint: 3123 errors, 191 warnings in 163/682 files; baseline 3247/193` (exit 0); consistency check passed (exit 0).
5. **The lint gate is a ratchet, not a clean lint result.** 3123 ESLint errors and 191 warnings remain, mostly in untouched legacy files. Passing means the count did not grow above the baseline 3247/193.
6. **Production dependency audit is clean, but the full dependency audit is not.** `npm audit --omit=dev --audit-level=high` reported `found 0 vulnerabilities` (exit 0). Full `npm audit` reported 13 vulnerabilities (5 moderate, 7 high, 1 critical, all in development/transitive tooling; `c8` is the one direct dev dependency) and exited 1. CI runs only the production-only audit.
7. **Gap 6 now has six meaningful checks with no double count.** The test file creates two real records, verifies duplicate approval returns HTTP 409, unauthorized approval returns HTTP 403 on an existing record, the `submitted` record remains `submitted`, and the `approved` record remains `approved`. Actual local output: `6 gap6 approval retry checks completed` (exit 0).
8. **Documentation counts for Gap 6 (6) and lint warnings (191) are correct in current claims.** Earlier values (Gap 6 = 4; 190 warnings) remain only in dated historical records: `docs/IMPLEMENTATION_PROGRESS_AR.md:33`, and two historical `docs/PROGRESS_STATE.json` checkpoints. These were not silently rewritten.
9. **Two documentation inaccuracies are confirmed.** `docs/PHASE_B_APPROVAL_GOVERNANCE.md:137` claims `npm audit` returned exit 0; in this review `npm audit` exited 1 with 13 vulnerabilities. NVDA records conflict: the header says 5 blocked dialogs (`docs/NVDA_ACCEPTANCE_CHECKLIST.md:3`) while later records show 4 of 5 passed/opened and `release_signoff` partially tested or blocked depending on run (`lines 286–309`).
10. **CI is green at the inspected HEAD, but raw logs were not accessible.** GitHub API evidence: run `51860776255` (run #966) for `ab287eb` concluded `success`; job `docker` had 32 steps, all `success`, including step 5 `Run npm run test:approval-registry` and step 6 `Run Phase B approval and notification integration tests`. The unauthenticated log endpoint returned HTTP 403, so per-step raw logs were not read; job and step conclusions and local test output were used instead.
11. **Audit-integrity triggers are created at runtime, not by schema or migrations.** They are created in `selfhost/audit-integrity.mjs` (`initialize()`, lines 32–44). `db/migrations/0.73.0_triggers.sql:103–106` explicitly says the migration does not duplicate them. A fresh database created by `migrate()` alone has no audit triggers until `AuditIntegrity` is constructed. The main HTTP server constructs it at startup (`selfhost/server.mjs:175–178`) and would fail to start if initialization throws. `selfhost/admin.mjs:22` can write an auth audit row (`selfhost/auth.mjs:29,32`) without constructing `AuditIntegrity`, leaving a pre-initialization window without database-level append-only triggers.
12. **Operational acceptance evidence is incomplete.** Real external SMTP delivery is NOT VERIFIED; local TLS SMTP testing is VERIFIED (synthetic); the availability target is FAILED in the recorded window (627 of 704 checks returned 200 = 89.06% over 15.36 hours, verified by recounting `docs/proof/operational-acceptance-2026-12-20/slo-monitor.log`); 7-day monitoring, real company data, independent review, sign-off, and certifying-staff authorization are NOT VERIFIED or BLOCKED. NVDA is PARTIALLY VERIFIED from historical records only.
13. **No environment was tested on PostgreSQL/D1 for these approval flows.** The Phase B integration tests run on local SQLite fixtures (`tests/controlled-fixture.mjs` uses `LocalDatabase`). PostgreSQL RLS/SLO items remain an architecture decision.

---

## 2. Repository State and Commit History

### 2.1 Inspection commands and results (Confirmed facts)

Commands executed from the workspace root on 2026-12-26:

| Command | Actual outcome |
|---|---|
| `git fetch origin` | Exit 0 |
| `git branch -vv` | `* main ab287eb [origin/main] Update PROGRESS_STATE.json and IMPLEMENTATION_PROGRESS_AR.md with verified CI run 51856601821 for commit b6b5d85` |
| `git rev-parse HEAD` | `ab287eb36a02a1bff3dec872fb23f8dcafa300af` |
| `git rev-parse origin/main` | `ab287eb36a02a1bff3dec872fb23f8dcafa300af` |
| `git status --porcelain=v1` | Empty (clean working tree) |
| `git diff --stat` | Empty |

### 2.2 Relevant commits since the previous Phase B evidence audit (`3228b71`)

All commits were pushed directly to `main` (no branches, no PRs). CI workflow is `Docker build and persistence checks` (`.github/workflows/docker.yml`), triggered by `push`.

| Commit | Date (ISO, +03:00) | Message | GitHub Actions run | Conclusion |
|---|---|---|---|---|
| [`3228b71de6ba722c4504ea0a75fad4790bdd8303`](https://github.com/shammout89/airplan1/commit/3228b71de6ba722c4504ea0a75fad4790bdd8303) | 2026-12-24T20:19:31 | Phase B evidence audit: document 6 coverage gaps, reconcile contradictions, keep OPEN | [51633070463](https://github.com/shammout89/airplan1/actions/runs/51633070463) (#949) | success |
| [`30e82b95f5c997ba1b2c31da5e6315d71654a938`](https://github.com/shammout89/airplan1/commit/30e82b95f5c997ba1b2c31da5e6315d71654a938) | 2026-12-24T21:23:31 | phase-b-regression-tests: address 6 coverage gaps with targeted integration tests | [51643093401](https://github.com/shammout89/airplan1/actions/runs/51643093401) (#950) | success |
| [`2aa69a2416548251a824eff789b5aee3b45ef956`](https://github.com/shammout89/airplan1/commit/2aa69a2416548251a824eff789b5aee3b45ef956) | 2026-12-24T21:32:57 | Update PROGRESS_STATE.json nextAction for new commit 30e82b9 | [51644547974](https://github.com/shammout89/airplan1/actions/runs/51644547974) (#951) | success |
| [`3c0a1f3c6117fa73720c49c37adf1c4d74c50a45`](https://github.com/shammout89/airplan1/commit/3c0a1f3c6117fa73720c49c37adf1c4d74c50a45) | 2026-12-25T08:23:08 | phase-b-regression-tests: rewrite 6 gap tests to remove false positives, test actual state transitions, update docs | [51731398417](https://github.com/shammout89/airplan1/actions/runs/51731398417) (#956) | **failure** |
| [`d028643ab9eb0414883cb38feeb6e4a79c422878`](https://github.com/shammout89/airplan1/commit/d028643ab9eb0414883cb38feeb6e4a79c422878) | 2026-12-25T08:24:31 | docs: update PROGRESS_STATE.json nextAction for commit 3c0a1f3 | [51731554390](https://github.com/shammout89/airplan1/actions/runs/51731554390) (#957) | **failure** |
| [`ee4c92110aaac146ea8a57a54b68aae3b1b7c771`](https://github.com/shammout89/airplan1/commit/ee4c92110aaac146ea8a57a54b68aae3b1b7c771) | 2026-12-25T08:41:36 | fix: remove unused variables in 4 gap test files to pass lint:gate baseline | [51733667975](https://github.com/shammout89/airplan1/actions/runs/51733667975) (#958) | success |
| [`e877753ef1051a91222713309ae90a44f8aa004e`](https://github.com/shammout89/airplan1/commit/e877753ef1051a91222713309ae90a44f8aa004e) | 2026-12-25T09:24:34 | phase-b: complete Gap 1-4 approval governance regression coverage | [51739138514](https://github.com/shammout89/airplan1/actions/runs/51739138514) (#959) | success |
| [`6ae0622e3c215297c32d11a46fb72fe67b07365d`](https://github.com/shammout89/airplan1/commit/6ae0622e3c215297c32d11a46fb72fe67b07365d) | 2026-12-25T09:30:32 | docs: record verified GitHub Actions run for Phase B gaps | [51739904552](https://github.com/shammout89/airplan1/actions/runs/51739904552) (#960) | success |
| [`4e5d808d8037ce963c85a7362daf9db253dc6aa9`](https://github.com/shammout89/airplan1/commit/4e5d808d8037ce963c85a7362daf9db253dc6aa9) | 2026-12-25T10:12:07 | test: close Phase B remaining evidence Areas A-D | [51745326908](https://github.com/shammout89/airplan1/actions/runs/51745326908) (#961) | success |
| [`e1d6a58820bdadc712dc3d96a7c6575d3c1e7091`](https://github.com/shammout89/airplan1/commit/e1d6a58820bdadc712dc3d96a7c6575d3c1e7091) | 2026-12-25T10:20:27 | docs: record Phase B remaining evidence CI run | [51746421157](https://github.com/shammout89/airplan1/actions/runs/51746421157) (#962) | success |
| [`38222b2c9bcdef3b896470a34f7d8ff5a5580238`](https://github.com/shammout89/airplan1/commit/38222b2c9bcdef3b896470a34f7d8ff5a5580238) | 2026-12-25T12:19:29 | Fix Gap 6 test weaknesses and Phase B documentation contradictions | [51761873337](https://github.com/shammout89/airplan1/actions/runs/51761873337) (#963) | success |
| [`519348832233ca28bb984f85245f359b3ef2f11a`](https://github.com/shammout89/airplan1/commit/519348832233ca28bb984f85245f359b3ef2f11a) | 2026-12-25T12:28:32 | Update PROGRESS_STATE.json with verified CI run 51761873337 for remediation commit | [51763027148](https://github.com/shammout89/airplan1/actions/runs/51763027148) (#964) | success |
| [`b6b5d85ee8d4a3e59b8141562c094281604860fc`](https://github.com/shammout89/airplan1/commit/b6b5d85ee8d4a3e59b8141562c094281604860fc) | 2026-12-26T01:18:42 | Correct Gap 6 check count to 6 and add submitted-state immutability assertion | [51856601821](https://github.com/shammout89/airplan1/actions/runs/51856601821) (#965) | success |
| [`ab287eb36a02a1bff3dec872fb23f8dcafa300af`](https://github.com/shammout89/airplan1/commit/ab287eb36a02a1bff3dec872fb23f8dcafa300af) | 2026-12-26T01:57:18 | Update PROGRESS_STATE.json and IMPLEMENTATION_PROGRESS_AR.md with verified CI run 51856601821 for commit b6b5d85 | [51860776255](https://github.com/shammout89/airplan1/actions/runs/51860776255) (#966) | success |

**Notes on the failed runs (#956, #957):** Run-level conclusions are `failure`. Their logs were not accessible (HTTP 403 unauthenticated). The next commit, `ee4c921`, is titled "fix: remove unused variables in 4 gap test files to pass lint:gate baseline". This report does not claim the exact failing step beyond what that commit title indicates; the failure cause is an **inference** until logs are inspected.

**Changed paths in `3228b71..ab287eb` (from `git show --stat`):** tests (`tests/gap1..gap6`, `tests/controlled-fixture.mjs`, `tests/opening-status-return...`, `tests/schedule-variation-return...`, `tests/named-chain-return-reopen...`, `tests/notification-transport...`), `.github/workflows/docker.yml`, and documentation/state files (`docs/PHASE_B_*.md`, `docs/IMPLEMENTATION_PROGRESS_AR.md`, `docs/PROGRESS_STATE.json`). No `app/`, `lib/`, `db/`, `drizzle/`, or `selfhost/` source file was changed.

---

## 3. Phase B Scope and Implementation Status

### 3.1 Documented Phase B scope

Source: `docs/PHASE_B_APPROVAL_GOVERNANCE.md:7–38`, `docs/PHASE_B_APPROVER_REASSIGNMENT.md:3–100`, `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md:3–91`.

- Approval governance work without database schema migration or production data changes.
- Named approver chain safeguards: submitter cannot be in the chain; all named approvers must be active members at submission; pending approvers are revalidated before each step; completed approvers are not revalidated; inactive pending approver fails closed with conflict.
- Preserve existing behavior: frozen policy in `approval_bindings`; ordered chain; role-based fallback; task approval engine; AD/component compliance and acceptance engines; no schema migration.
- Audited named-approver reassignment: preserve original chain; append reassignment event; match immutable audit; compare-and-swap concurrency protection; notifications rerouted; owner/admin authorization.
- API authorization matrix for approval-bearing routes, return/reject/reopen and specialized engines.
- Regression coverage for return/reject/reopen, reassignment, retries, stale evidence, notifications (Areas A–D and Gap 1–6).

### 3.2 Implemented code locations (Source-code observations)

| Area | Implementation | Location |
|---|---|---|
| Ordered named-approver gate | `orderedApproverGate()` — enforces next named approver, expected `review`/`approve` action, returns 409/403 | `lib/approval-policy.ts:10–19` |
| Reassignment audit matching | `assertApprovalReassignmentAudit()` — checks each reassignment event exists in append-only `audit` by owner/action/created; mismatch raises 409 | `lib/approval-policy.ts:21–33` |
| Effective approver chain | `effectiveApprovalApprovers()` — replays reassignment events over the frozen `approvers` array; rejects inconsistent history with 409 | `lib/approval-policy.ts:34–46` |
| Reassignment authorization | `canManageApprovalReassignments()` — workspace owner, or admin with `manage_members` and non-restricted aircraft scope | `lib/approval-policy.ts:47` |
| Active membership validation | `assertActiveApprovalApprovers()` — validates outstanding chain suffix; 409 when a pending approver is inactive | `lib/approval-policy.ts:54–68` |
| Shared policy gate | `policyGate()` — handles `submit`, `review`, `approve`, `return`; freezes policy on submit; rejects submitter in chain (403); ordered gate and reassignment audit checked on review/approve | `lib/approval-policy.ts:69–135` |
| Route policy helper | `routePolicy()` — loads row and calls `policyGate()`; attaches return/reject reason | `lib/approval-policy.ts:136–144` |
| Notification/step writes | `approvalStepWrite()` — creates/updates incident, notification job, in-app notifications; guarded SQL conditional writes | `lib/approval-policy.ts:146–200` |
| Policy writes / bindings | `policyWrites()` — inserts `approval_bindings` frozen policy on submit; appends signoffs to latest binding; calls `approvalStepWrite()` | `lib/approval-policy.ts:201–212` |
| Inbox/my approval steps | `myApprovalSteps()`, `managedApprovalTargets()` — compute expected actor/action from effective chain | `lib/approval-policy.ts:213–252` |
| Reassignment API | `GET` and `POST /api/approvals/reassign`; GET lists pending steps and active members; POST validates reason/eligibility, does CAS update on `approval_bindings.data` + `planning_mutex` version, inserts audit, writes notifications in one batch | `app/api/approvals/reassign/route.ts:12–71` (GET), `:73–158` (POST); CAS/audit lines `138–142` |
| Shared state transitions | `workflowTransition()` — requires permission (unless named approver acting on review/approve); throws 409 on invalid state transition; independence checks | `lib/permissions.ts:16–38` |
| Role permissions | `rolePermissions` — viewer only `read`; planner has `submit`; reviewer `review`; approver `approve`; admin broad | `lib/permissions.ts:3–10` |
| Notification state machine | `evaluateNotifications()`, `claimNotifications()`, `settleNotification()`, `retryNotification()`, `notificationSummary()` | `lib/notifications.ts` (single file, 41 lines; functions at line 1 onward) |
| Native services worker | `NativeServices` (`deliver`, `evaluate`, `claim`, `settle`, `retry`, `smtpOutcome`) | `selfhost/services.mjs` |
| System-service route | `POST /api/system-service` — constant-time service token check; dispatches evaluate/claim/settle/retry | `app/api/system-service/route.ts:12` (single route line) |
| Execution route | calls `routePolicy(..., 'execution', body)` then `workflowTransition()` and `policyWrites()` | `app/api/execution/route.ts:52`, `:140`, `:174` |
| Audit integrity | `AuditIntegrity` class — `_local_audit_chain` table, triggers, anchor file, verification, checkpoint | `selfhost/audit-integrity.mjs:13–49` |

### 3.3 Documented behavior versus actual implementation

- **Confirmed implementation of the policy gate and named-chain safeguards.** The documented safeguards appear in `lib/approval-policy.ts` and are exercised by `tests/approval-registry.integration.mjs` (152 checks, PASSED) and `tests/named-chain-return-reopen.integration.mjs` (105 checks, PASSED).
- **Reassignment API implementation is present** (`app/api/approvals/reassign/route.ts`), with CAS update and audit insert in the same batch (`lines 138–152`), and exercised by `tests/approval-reassignment.integration.mjs` (27 checks, PASSED).
- **Route-level review is documented as non-exhaustive:** `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md:45` states the route-level review covered approval-bearing paths and shared helpers, not every read-only or unrelated route. This review did not perform an independent exhaustive review of all API routes either.
- **No schema migration is introduced in the Phase B slice** (`docs/PHASE_B_APPROVAL_GOVERNANCE.md:19–26`; commit history confirms no `db/` or `drizzle/` changes since `3228b71`).
- **Audit-integrity database triggers are not represented in `drizzle/` or `db/migrations/`**; see Section 9. This is documented in a migration comment but is a real difference between the general migration-managed schema and the runtime-created audit protection.
- **PostgreSQL trigger body is not implemented.** `selfhost/audit-integrity.mjs` comments state that PostgreSQL would replace the dialect port and trigger body; `CHANGELOG.md:261` lists `audit-integrity.mjs` as remaining synchronous design work for PostgreSQL. No PostgreSQL tests were run for Phase B in this review.

---

## 4. Approval Governance Verification

All rows below are **Test evidence** unless marked otherwise. Local runs were executed at `ab287eb` with Node v24.21.0 (`/tmp/nodebin/node`), exit code 0 unless stated.

| Governance item | Implementation / behavior observed | Evidence | Result | Status |
|---|---|---|---|---|
| Submission workflow | Submit requires `submit` permission; freezes policy binding; submitter excluded from named chain; active membership validated; notification job/incident queued | `lib/approval-policy.ts:69–135`, `:201–212`; gap1 (72), approval-registry (152), approval-policy-module (73) | Tests pass; submitted records persist in `approval_bindings` with one `submit` signoff | **PASSED** |
| Approval workflow (ordered named chain) | `orderedApproverGate()` advances submitted → reviewed → approved only by expected named actor; wrong action returns 409; wrong actor returns 403 | `lib/approval-policy.ts:10–19`; approval-policy-ordered (59), named-chain (105), gap6 (6) | Tests pass | **PASSED** |
| Named approver active membership | Pending suffix rechecked; inactive pending approver returns 409; completed approver not revalidated | `lib/approval-policy.ts:54–68`; approval-registry (152) | Tests pass | **PASSED** |
| Role-based fallback (no named approvers) | Empty `approvers` uses role permissions/reviewer/approver roles | `lib/approval-policy.ts:34–46`, `:69–135`; approval-policy-module (73), named-chain fallback section (105 total), gap1 | Tests pass | **PASSED** |
| Return permissions and behavior | Module-specific permissions; not restricted to pending named approver; control return → `draft`; program return → `rejected`; operations return → `rejected`; opening-status/schedule-variation return → `draft` | `app/api/control/route.ts:131–137`, `app/api/programs/route.ts:36–37`, `app/api/operations/route.ts:125`, `app/api/planning/route.ts:32–33`, decision `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md:78`; tests gap1 72, gap2 33, approval-return-permissions 22, named-chain 105, opening-status 36, schedule-variation 40 | Tests pass; non-named `reviewer2` can return/reject where module permission applies; viewer denied 403 | **PASSED** |
| Reject permissions and behavior | Control has distinct `reject` → `rejected`; other modules where reject is unsupported return 400 with state unchanged; control/operations/planning named-chain reject retains cancellation/incident behavior | `app/api/control/route.ts:138–143`; tests gap1 72, gap2 33, named-chain 105, approval-return-permissions 22 | Tests pass | **PASSED** |
| Reopen permissions and behavior (unchanged) | Program reopen: `edit_program` + submitter/owner + `rejected` state; planning reopen: `edit_planning` + submitter/owner + `rejected`; operations reopen: submitter/owner + `rejected`; stale ETag/wrong state 409 | `app/api/programs/route.ts:38–39`, `app/api/operations/route.ts:126`, `app/api/planning/route.ts:34–35`; tests gap2 33, approval-return-permissions 22, named-chain 105 | Tests pass; no restriction to pending named approver added | **PASSED** |
| Duplicate approval handling | Second `approve` on already-approved execution record returns HTTP 409 | `tests/gap6-approval-retry.integration.mjs:30–34`; `lib/permissions.ts:16–38` (state transition conflict/409); `lib/approval-policy.ts:10–19` | Local gap6 output: `duplicate approval rejected 409 verified`; exit 0 | **PASSED** |
| Unauthorized access handling | Viewer (lacks `approve`; not expected named approver) approval on existing submitted execution record returns HTTP 403 | `tests/gap6-approval-retry.integration.mjs:48–52`; `lib/approval-policy.ts:69–135`; role matrix `lib/permissions.ts:3–10` | Local gap6 output: `unauthorized approval denied 403 verified on existing record`; exit 0 | **PASSED** |
| Persisted-state immutability after unauthorized attempt | DB re-read of `execId2` is `submitted` after 403 | `tests/gap6-approval-retry.integration.mjs:54–57` | Included in gap6 6 checks; exit 0 | **PASSED** |
| Duplicate approval does not corrupt approved state | DB re-read of `execId1` is `approved` after duplicate 409 | `tests/gap6-approval-retry.integration.mjs:59–61` | Included in gap6 6 checks; exit 0 | **PASSED** |
| Approval reassignment | Owner/admin authorization; active replacement; replacement exclusions; frozen original chain; CAS; audit event; notifications rerouted; stale/concurrent 409 | `lib/approval-policy.ts:21–61`; `app/api/approvals/reassign/route.ts:12–158`; approval-reassignment (27) | Tests pass | **PASSED** |
| Audit integrity (reassignment) | Every reassignment event matched to `audit` row; tampered binding fails closed with 409; appends audit | `lib/approval-policy.ts:21–33`; `app/api/approvals/reassign/route.ts:142`; approval-reassignment (27) | Tests pass | **PASSED** |
| Notification behavior | Approval submission queues one job and one incident; delivery state machine retry/backoff/dead/uncertain; delivery never creates approval decision | `lib/notifications.ts`; `selfhost/services.mjs`; `app/api/system-service/route.ts`; gap4 (60), notification-transport (94) | Tests pass; local TLS SMTP only | **PASSED** (software); real external SMTP **NOT VERIFIED** (Section 10) |
| Return/Reject owner decision preserved | Return/reject not restricted exclusively to pending named approver; existing reopen unchanged | `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md:78`; code lines above; named-chain (105) | Tests verify non-named reviewer with module permission can return/reject; named-chain reopen rules unchanged | **PASSED** |

**Not independently reviewed in this task:** each route's complete source (for example, every return/reject branch in all 14 modules was not re-read line by line). The behavioral verification for those paths relies on the executed integration tests cited above plus the specific source lines listed.

---

## 5. Gap6 Detailed Verification

**File inspected:** `tests/gap6-approval-retry.integration.mjs` (66 lines, working tree at `ab287eb`).
**Related fixture:** `tests/controlled-fixture.mjs` — `fixture()` (line 7), `call()` (line 9), `row()` (line 10), `newTask()` (line 15), `completeTask()` (line 16). `call()` asserts the expected HTTP status and increments the fixture's own counter; `newTask()` creates a task and runs submit/review/approve through the workflow route; `completeTask()` saves an execution record and runs submit/review/approve.

**Actual local output (Node v24.21.0, exit 0):**

```
duplicate approval rejected 409 verified
unauthorized approval denied 403 verified on existing record
6 gap6 approval retry checks completed
```

### 5.1 Required verification points

| # | Requirement | Source location and observed behavior | Result | Status |
|---|---|---|---|---|
| 1 | Fixtures are actually created and persisted | `gap6:22–26` creates task `EX-RETRY` via `newTask()` + `completeTask()`, then queries `accomplishments` for `task_id`; line 30 asserts `execId1` exists. `gap6:37–43` creates task `EX-UNAUTH`, saves + submits execution, queries `accomplishments`; line 48 asserts `execId2` exists. `newTask`/`completeTask` are real fixture helper flows (`controlled-fixture.mjs:15–16`). | Both records exist in local SQLite; `assert.ok` guards would throw if missing | **PASSED** |
| 2 | Duplicate approval returns expected HTTP 409 | `gap6:32` calls `approver` → `execute` action `approve` on `execId1` (already `approved`) with expected status `409`. `call()` asserts `response.status===409`. | Output `duplicate approval rejected 409 verified` | **PASSED** |
| 3 | Unauthorized access returns expected HTTP 403 | `gap6:50` calls `viewer` → `execute` action `approve` on existing `execId2` (real record, not `NONEXISTENT`) with expected status `403`. | Output `unauthorized approval denied 403 verified on existing record` | **PASSED** |
| 4 | Unauthorized attempt against submitted record does not change persisted state | `gap6:56–57`: `SELECT state FROM accomplishments WHERE id=?` for `execId2`, `eq(r2.state,'submitted',...)`. | Check counted in the 6; no assertion error | **PASSED** |
| 5 | Record remains in `submitted` state after unauthorized attempt | Same query/assertion as #4 (`gap6:56–57`). | Confirmed by test pass | **PASSED** |
| 6 | Viewer access restrictions are tested | `gap6:45–52`: viewer (role has only `read` per `lib/permissions.ts:9`) attempts approval on existing submitted record; 403 asserted. | Confirmed | **PASSED** |
| 7 | Duplicate approval does not corrupt or change approved state | `gap6:59–61`: re-reads `execId1` state from DB and asserts `approved`. | Confirmed | **PASSED** |
| 8 | Counter counts meaningful checks accurately and does not double-count | `eq()` increments once per assertion (`gap6:10`). Explicit `checks++` occurs once after each `assert.ok` existence check (`:30–31`, `:48–49`) and once after each `call()` status assertion (`:32–33`, `:50–51`). The previous stray extra `checks++` after the `eq(r.state,'approved')` was removed in commit [`b6b5d85`](https://github.com/shammout89/airplan1/commit/b6b5d85ee8d4a3e59b8141562c094281604860fc) (`git show b6b5d85 -- tests/gap6-approval-retry.integration.mjs`). | Six increments total; printed `6 gap6 approval retry checks completed`; each corresponds to a distinct assertion | **PASSED** |
| 9 | Tests do not silently skip important assertions through conditional guards | No `if (execId)` guards remain. Both existence checks use `assert.ok` (throws when falsy). No `try/catch` swallows assertions; `finally` only calls cleanup (`gap6:64–66`). | Source inspection confirms no conditional skip; test output exit 0 | **PASSED** |

### 5.2 Notes and limits

- Gap 6 tests **sequential duplicate retry**, not two truly simultaneous requests. Gap 5 covers stale-ETag conflict and retry (`tests/gap5-stale-etag.integration.mjs`: 6 checks, PASSED); reassignment concurrency is covered by `tests/approval-reassignment.integration.mjs` (27 checks, PASSED). A simultaneous duplicate-approve race at the execution route is **not directly tested** in gap6 (evidence gap).
- Gap 6 tests viewer denial only; other role denials and return/reject denials are covered in gap1/gap2/Area A/named-chain tests.
- The negative-control claim from the prior remediation (temporarily expecting `approved` for `execId2` failed with AssertionError) is a historical statement from `docs/PROGRESS_STATE.json` checkpoint `phase-b-gap6-count-state-2026-12-25`; it was not re-run in this review. The current positive test was run and passed.

---

## 6. Documentation Consistency Audit

**Files inspected:** `docs/PHASE_B_APPROVAL_GOVERNANCE.md` (214 lines), `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md` (92 lines), `docs/PHASE_B_APPROVER_REASSIGNMENT.md` (101 lines), the first 60 lines and targeted matches of `docs/IMPLEMENTATION_PROGRESS_AR.md` (11,148 lines total), and `docs/PROGRESS_STATE.json` (parsed programmatically; see limits below).

### 6.1 Reported discrepancy: Gap 6 count 4 versus 6

| Location | Current content | Classification |
|---|---|---|
| `docs/PHASE_B_APPROVAL_GOVERNANCE.md:146`, `:165`, `:186`, `:210` | Gap 6 = 6 checks | **Consistent** with current test |
| `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md:13`, `:70`, `:82` | Gap 6 = 6 | **Consistent** |
| `docs/PHASE_B_APPROVER_REASSIGNMENT.md:14` | gap6 6 | **Consistent** |
| `docs/IMPLEMENTATION_PROGRESS_AR.md:8`, `:21`, `:33`, `:46` | gap6 = 6 (line 46 is in the 2026-12-24 entry; lines 8 and 21 in current 2026-12-25 entries; line 33 in the 2026-12-25 Gap 1–4 increment) | **Consistent** |
| `docs/PROGRESS_STATE.json` checkpoints `phase-b-approval-governance-gap1-4-regression-2026-12-25` (`at: 2026-12-25T10:00:00.000Z`) and `phase-b-remaining-evidence-a-d-2026-12-25` (`at: 2026-12-25T11:45:00.000Z`) | Record `gap6-approval-retry.integration.mjs = 4` | **Historical record** of an earlier measurement; not rewritten. Later checkpoints `phase-b-remediation-gap6-docs-2026-12-25` (`12:00:00Z`) and `phase-b-gap6-count-state-2026-12-25` (`22:45:00Z`) record 6. |
| Markdown scan across all `docs/*.md` for Gap 6 adjacent to "4" | No matches | **No remaining current markdown claim of Gap 6 = 4** |

**Verdict:** Current documentation is consistent at 6. The "4" values that remain are dated historical checkpoint records inside `docs/PROGRESS_STATE.json`, which the prior corrective commit intentionally did not rewrite. They are not marked "superseded" inside the old checkpoint records, so a reader scanning only those entries could be misled. This is a historical-record clarity issue, not a current claim contradiction.

### 6.2 Reported discrepancy: lint warnings 190 versus 191

| Location | Content | Classification |
|---|---|---|
| `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md:8`, `:14` | `3123 errors / 191 warnings vs baseline 3247 / 193 (PASS)` | **Consistent** with local measurement (`3123 errors, 191 warnings in 163/682 files; baseline 3247/193`) |
| `docs/PHASE_B_APPROVAL_GOVERNANCE.md:167`, `:210` | `3123 errors / 191 warnings vs baseline 3247/193` | **Consistent** |
| `docs/IMPLEMENTATION_PROGRESS_AR.md:8` (entry line 1) and `:21` (entry line 12, Areas A–D) | `3123 errors / 191 warnings` | **Consistent** |
| `docs/IMPLEMENTATION_PROGRESS_AR.md:33` (inside entry starting at line 25, "2026-12-25 — استكمال تغطية انحدار Phase B (Gap 1–4)") | `lint:gate = 3123 errors / 190 warnings` | **Historical dated measurement**. Same day as later entries; not marked as superseded. |
| `docs/PROGRESS_STATE.json` checkpoints at `2026-12-25T10:00:00Z` and `2026-12-25T11:45:00Z` | `3123 errors / 190 warnings` | **Historical record**; later checkpoints at `12:00:00Z` and `22:45:00Z` record 191 |
| `docs/SLO_AND_CODE_CLEANUP_REPORT.md` (2026-12-24 report) | `3124 errors, 190 warnings`; table "Lint errors 3124 / warnings 190" | **Historical document dated 2026-12-24**; different measurement date and value from current |

**Verdict:** The 190 value is a historical measurement, correctly dated in the progress entry and in the state checkpoints. The historical entry at `docs/IMPLEMENTATION_PROGRESS_AR.md:33` has no explicit supersession note; it is outdated relative to the latest HEAD measurement but is not a current claim. It should not be silently rewritten as per the reporting rules.

### 6.3 Other documentation findings

| # | Finding | Location | Type | Classification |
|---|---|---|---|---|
| 1 | Claim `npm audit (general) ... npm audit ... 13 vulns, exit 0` | `docs/PHASE_B_APPROVAL_GOVERNANCE.md:137` | Confirmed documentation defect | **FAILED** as a factual command-result claim: local `npm audit` exited 1 with 13 vulnerabilities. Also the label "VERIFIED" obscures that the 13 vulnerabilities are in development/transitive dependencies and that the CI audit is production-only. |
| 2 | Historical "CLOSED" and "VERIFIED COMPLETE" sections remain in the governance document | `docs/PHASE_B_APPROVAL_GOVERNANCE.md:40–64` | Historical record (explicitly labelled HISTORICAL in `:50` and superseded by `:5`) | Acceptable historical preservation; not a current status claim |
| 3 | Gap 1–4 historical conclusion says "no real SMTP server" | `docs/PHASE_B_APPROVAL_GOVERNANCE.md:184` | Historical record; later Area C uses a local TLS SMTP test server (`:206`, `:210`) | Historical statement superseded later in the same document; no contradiction in final claims, but readers must read the later sections |
| 4 | NVDA blocked dialog status conflict | `docs/NVDA_ACCEPTANCE_CHECKLIST.md:3` says 5 dialogs Blocked (section 0.5, 2026-12-17); `:259` says 5 Blocked; `:286–296` (section 0.7, 2026-12-18) says 4 of 5 dialogs Pass individually, `release_signoff` dialog opened/announced but sign-off not submitted; `:298–309` (another 0.7 entry) says 4/5 opened/closed, `release_signoff` Blocked because `allApproved=false` | Confirmed inconsistency / outdated record | **PARTIALLY VERIFIED**; not a verified completion |
| 5 | Acceptance evidence audit states 5 NVDA dialogs Blocked | `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md:254`, `:271` (NVDA row) | Historical audit based on section 0.5 | **Outdated** relative to later NVDA records; overall "not complete" conclusion remains |
| 6 | State file `pending` says "NVDA dialogs: all 5 previously blocked dialogs now tested" | `docs/PROGRESS_STATE.json` → `pending[windows-docker].remaining` | State record | Conflicts with `NVDA_ACCEPTANCE_CHECKLIST.md:306` (release_signoff blocked in one run) and with overall "NVDA incomplete" status; **outdated/mixed** |
| 7 | `docs/PROGRESS_STATE.json` contains garbled characters (mojibake) in `pending[real-company-inputs].details` | `docs/PROGRESS_STATE.json` (single line) | Minor pre-existing data-quality defect | Observed; not Phase B specific and not changed by this report |
| 8 | Documentation contradiction summary says contradictions resolved | `docs/PHASE_B_APPROVAL_GOVERNANCE.md:150–154` | Document claim | Partially true: current Gap 6/lint counts are consistent; findings #1, #4, #5, #6 above remain |

### 6.4 What was and was not examined in `docs/PROGRESS_STATE.json`

- Examined: full JSON parse; top-level keys; `finalClosure` (`false`); `updatedAt` (`2026-12-25T22:45:00.000Z`); `nextAction`; checkpoint count (`268`); the four Phase B-related checkpoint records; all occurrences of `190 warnings` (2) and `191 warnings` (4); occurrences of `gap6`/`Gap 6` in checkpoint records; `pending` array beginning (including `windows-docker` and start of `real-company-inputs`); `knownUnresolvedSoftwareDefectsObservedInCurrentChecks` beginning.
- Not examined: the full text of all 268 checkpoints, `stages`, `strategicRoadmap`, `commercialReadiness`, `verificationRecords`, and the remainder of long strings. Therefore this report does **not** claim a full review of `PROGRESS_STATE.json`.
- File size: 92,794,267 bytes on disk; 46,697,906 characters; single-line JSON.

---

## 7. Test Results and GitHub Actions Evidence

### 7.1 Local execution environment

- Host: Windows 11 (Git Bash environment), workspace (`main` at `ab287eb`).
- Node: `v24.21.0` at `/tmp/nodebin/node`.
- npm: `11.16.0` invoked through `node "/c/Program Files/nodejs/node_modules/npm/bin/npm-cli.js"`.
- `npm ci --no-fund`: exit 0; `added 774 packages, and audited 781 packages in 1m`; npm printed `7 vulnerabilities (5 moderate, 1 high, 1 critical)` and allow-scripts warnings for esbuild/workerd. This is the host's npm install summary; full `npm audit` is reported separately (Section 8).
- Note: `npm run <script>` failed on this host because the npm launcher resolved a broken `npm-prefix.js` path in a site-packages Playwright installation (environment issue, not a repository failure). All repository test files and scripts were therefore executed directly with `node`. CI executed the same steps through `npm run` successfully (step 5 success in runs 51856601821 and 51860776255).

### 7.2 Phase B integration tests (local, Node v24.21.0)

Commands were `node <file>` for each file. All exited 0.

| Test file | Actual final output line | Exit code | Status |
|---|---|---|---:|---|
| `tests/gap1-return-reject-modules.integration.mjs` | `72 gap1 return/reject checks completed (...)` | 0 | **PASSED** |
| `tests/gap2-reopen-operations-planning.integration.mjs` | `33 gap2 reopen checks completed (...)` | 0 | **PASSED** |
| `tests/gap3-release-acceptance.integration.mjs` | `34 gap3 release acceptance checks completed (...)` | 0 | **PASSED** |
| `tests/gap4-notification-failure.integration.mjs` | `60 gap4 notification failure checks completed (...)` | 0 | **PASSED** |
| `tests/gap5-stale-etag.integration.mjs` | `6 gap5 stale etag checks completed` | 0 | **PASSED** |
| `tests/gap6-approval-retry.integration.mjs` | `6 gap6 approval retry checks completed` | 0 | **PASSED** |
| `tests/opening-status-return.integration.mjs` | `36 opening-status return checks completed (...)` | 0 | **PASSED** |
| `tests/schedule-variation-return.integration.mjs` | `40 schedule-variation return checks completed (...)` | 0 | **PASSED** |
| `tests/named-chain-return-reopen.integration.mjs` | `105 named-chain return/reject/reopen checks completed (...)` | 0 | **PASSED** |
| `tests/notification-transport.integration.mjs` | `94 notification transport integration checks completed (...)` | 0 | **PASSED** |

`notification-transport.integration.mjs` uses the real `NativeServices` worker, the real `/api/system-service` route implementation, SQLite, and a local TLS SMTP server with a test-only CA generated by `openssl`. No external email was sent.

### 7.3 Approval-related suites (local, direct node, exit 0)

| Test file | Result | Exit code | Status |
|---|---|---:|---|
| `tests/approval-registry.integration.mjs` | `152 approval registry checks passed` | 0 | **PASSED** |
| `tests/approval-policy-module.integration.mjs` | `73 module approval policy checks passed (...)` | 0 | **PASSED** |
| `tests/approval-policy-ordered.integration.mjs` | `59 ordered-approver checks passed (...)` | 0 | **PASSED** |
| `tests/approval-return-permissions.integration.mjs` | `22 return/reject permission regression checks passed (...)` | 0 | **PASSED** |
| `tests/approval-reassignment.integration.mjs` | `27 audited approver reassignment checks passed (...)` | 0 | **PASSED** |
| `tests/task-approval-policy.integration.mjs` | `204 task policy integration checks passed: ...` | 0 | **PASSED** |
| `tests/ad-compliance-post.integration.mjs` | `90 ad-compliance POST checks passed.` | 0 | **PASSED** |
| `tests/component-compliance.integration.mjs` | `35 component compliance checks passed: ...` | 0 | **PASSED** |
| `tests/advanced-domain.test.mjs` | `34 advanced domain checks passed: ...` | 0 | **PASSED** |
| `tests/advanced.integration.mjs` | `361 advanced API checks passed on SQLite: ...` | 0 | **PASSED** |

### 7.4 GitHub Actions evidence

Workflow: **Docker build and persistence checks** (`.github/workflows/docker.yml`), trigger `push` for all listed runs. The workflow has one job `docker` on `ubuntu-latest`, Node 24.

**Latest inspected runs (verified via GitHub API):**

| Run | Run number | Tested commit | Event | Conclusion | Job / steps |
|---|---:|---|---|---|---|
| [51860776255](https://github.com/shammout89/airplan1/actions/runs/51860776255) | 966 | `ab287eb36a02a1bff3dec872fb23f8dcafa300af` | push | `success` | Job `docker` id `160335011587`, `completed/success`, 32 steps executed (steps 1–29, 57–59), all `success` |
| [51856601821](https://github.com/shammout89/airplan1/actions/runs/51856601821) | 965 | `b6b5d85ee8d4a3e59b8141562c094281604860fc` | push | `success` | Job `docker` id `160321610383`, `completed/success`, 32 steps executed, all `success` |
| [51745326908](https://github.com/shammout89/airplan1/actions/runs/51745326908) | 961 | `4e5d808d8037ce963c85a7362daf9db253dc6aa9` | push | `success` | Job `docker`, `completed/success`, 32 steps executed, all `success` |

For run `51860776255` (and identically for `51856601821`), relevant steps verified via API:

| Step | Name | Conclusion |
|---:|---|---|
| 4 | `Run npm ci --no-fund` | success |
| 5 | `Run npm run test:approval-registry` | success |
| 6 | `Run Phase B approval and notification integration tests` | success |
| 8 | `Run npx tsc --noEmit` | success |
| 9 | `Run npm audit --omit=dev --audit-level=high` | success |
| 10 | `Run npm run lint:gate` | success |
| 11 | `Run npm run check:consistency` | success |
| 17 | `Run node scripts/db-seam.mjs` | success |
| 18 | `Run node tests/pg-schema.test.mjs` | success |
| 20 | `Run npm run build:docker` | success |
| 22 | `Run coverage suite` | success |
| 27 | `Run docker build --tag aeroplan:test .` | success |
| 28 | `Run node selfhost/http.test.mjs` | success |
| 29 | `Enforce JavaScript budget` | success |

Step 6 is defined at `.github/workflows/docker.yml:18–29` and runs exactly the ten test files in Section 7.2 via `node tests/<file>` (gap1 line 20, gap2 21, gap3 22, gap4 23, gap5 24, gap6 25, opening-status 26, schedule-variation 27, named-chain 28, notification-transport 29).

**Raw logs:** `GET https://api.github.com/repos/shammout89/airplan1/actions/runs/51860776255/logs` returned HTTP 403 (unauthenticated download requires authentication or admin rights). The job HTML page returned HTTP 200, but raw step log text was not readable through the API. Therefore CI evidence in this report is limited to run/job/step statuses from the GitHub API and the local test outputs in Section 7.2–7.3, not raw CI per-assertion output.

**Historical failed runs:** Run [51731398417](https://github.com/shammout89/airplan1/actions/runs/51731398417) (#956, commit `3c0a1f3`) and run [51731554390](https://github.com/shammout89/airplan1/actions/runs/51731554390) (#957, commit `d028643`) concluded `failure`; commit `ee4c921` fixed the issue per its commit message and subsequent run [51733667975](https://github.com/shammout89/airplan1/actions/runs/51733667975) (#958) concluded `success`. Exact failure logs were not accessible.

---

## 8. Quality Gates and Security Audit

### 8.1 Local quality checks at `ab287eb`

| Check | Command | Actual output | Exit | Status |
|---|---|---|---:|---|
| TypeScript | `node node_modules/typescript/bin/tsc --noEmit` | No output (0 errors) | 0 | **PASSED** |
| Build | `node scripts/run-framework.mjs build` | Ended with `Build complete.` | 0 | **PASSED** |
| Lint ratchet | `node scripts/lint-baseline.mjs` | `ESLint: 3123 errors, 191 warnings in 163/682 files; baseline 3247/193` | 0 | **PASSED** (ratchet; debt remains) |
| Consistency | `node scripts/check-consistency.mjs` | `release 0.72.0 consistent across package.json, release.json and compose.yaml; CSP identical in both layers; LICENSE proprietary and matching UNLICENSED metadata` | 0 | **PASSED** |
| Production dependency audit | `npm audit --omit=dev --audit-level=high` | `found 0 vulnerabilities` | 0 | **PASSED** (production only) |
| Full dependency audit | `npm audit` | `13 vulnerabilities (5 moderate, 7 high, 1 critical)` | 1 | **FAILED** (reports vulnerabilities; not a CI gate) |
| es-toolkit installed version | `require('./node_modules/es-toolkit/package.json').version` | `1.53.2` | 0 | **PASSED** (matches advisory patch threshold 1.53.1) |

### 8.2 What the lint ratchet means

- `scripts/lint-baseline.mjs` runs ESLint with JSON output, sums `errorCount` and `warningCount`, reads `scripts/eslint-baseline.json` (`{"measuredAt":"2026-11-27","errors":3247,"warnings":193}`), and exits 1 if `errors > baseline.errors` or `warnings > baseline.warnings`. Otherwise it exits 0.
- Current result `3123 errors, 191 warnings in 163/682 files; baseline 3247/193` means: errors are 124 below the ceiling and warnings are 2 below the ceiling. It does **not** mean lint is clean. 3123 errors remain in 163 of 682 files, mostly legacy `@typescript-eslint/no-explicit-any` debt (consistent with the baseline note and `knownUnresolvedSoftwareDefectsObservedInCurrentChecks` in `docs/PROGRESS_STATE.json`).
- A passing ratchet only proves the legacy debt did not grow relative to the recorded baseline.

### 8.3 Production-only audit versus full dependency audit

- CI step 9 runs `npm audit --omit=dev --audit-level=high` (`.github/workflows/docker.yml:32`). This covers production dependencies only and fails on high/critical production advisories. It passed (`found 0 vulnerabilities`, exit 0 locally and step success in CI).
- Full `npm audit` (all dependencies, including dev) reported 13 vulnerabilities and exited 1:

| Package | Severity | Direct | Advisory / note |
|---|---|---|---|
| `cross-spawn` | critical | no | `GHSA-ghv9-86vm-4v8m` — command injection on Windows when spawning batch files; via dev tooling |
| `@typescript-eslint/eslint-plugin` | high | no | via `@typescript-eslint/type-utils`, `@typescript-eslint/utils` |
| `@typescript-eslint/parser` | high | no | via `@typescript-eslint/typescript-estree` |
| `@typescript-eslint/type-utils` | high | no | via `@typescript-eslint/typescript-estree`, `@typescript-eslint/utils` |
| `@typescript-eslint/typescript-estree` | high | no | via `minimatch` |
| `@typescript-eslint/utils` | high | no | via `@typescript-eslint/typescript-estree` |
| `typescript-eslint` | high | no | aggregate of the above |
| `minimatch` | high | no | `GHSA-g3hv-75wg-m249` |
| `c8` | moderate | **yes (dev)** | fix requires major downgrade `c8` 9.1.0 |
| `glob` | moderate | no | `GHSA-3g3m-2fjr-6pw4` — AbortSignal cancellation bypass |
| `semver` | moderate | no | `GHSA-rfgr-cjwv-66j6` — ReDoS in range parsing |
| `terser` | moderate | no | `GHSA-6jpm-p5cq-9q44` — sourcemap sourcesContent leak |
| `test-exclude` | moderate | no | via `glob`, `minimatch` |

- Audit metadata: `prod: 161, dev: 701, optional: 151, peer: 45, total: 912` dependencies.
- **Conclusion:** A production-only audit is **not** a clean full dependency audit. The full audit currently reports unresolved vulnerabilities in the development toolchain (including one critical in `cross-spawn`). No dependency changes were made in this task or in the Phase B corrective commits.

### 8.4 CI quality gates observed (run 51860776255, HEAD)

All 32 steps in job `docker` concluded success, including `npx tsc --noEmit`, `npm audit --omit=dev --audit-level=high`, `npm run lint:gate`, `npm run check:consistency`, `npm run check:tokens`, `npm run check:a11y`, `npm run test:i18n`, `npm run check:api-spec`, `npm run check:sbom`, `db-seam`, `pg-schema`, `docker compose config`, `build:docker`, coverage suite and threshold, restore drill, import diff, evidence tests, Docker build, HTTP tests, and JS budget. This is step-level success from the GitHub API; raw log text was not accessible.

---

## 9. Audit Integrity Architecture Review

### 9.1 Where the triggers are defined and when they are created

**Confirmed facts from source:**

- `selfhost/audit-integrity.mjs` defines the protection inside `AuditIntegrity.initialize()`:
  - line 32: `CREATE TABLE _local_audit_chain(...)`
  - lines 36–40: `CREATE TRIGGER audit_seal_${source} AFTER INSERT ON ${source}` which calls `aeroplan_audit_seal(...)` and inserts into `_local_audit_chain`;
  - lines 41–42: `audit_no_update_${source}` and `audit_no_delete_${source}` `BEFORE UPDATE`/`BEFORE DELETE` on `audit` and `_local_auth_audit`, raising `Audit source is append-only`;
  - line 44: `audit_chain_no_update` and `audit_chain_no_delete` on `_local_audit_chain`;
  - line 47: `checkpoint()` verifies the chain and anchor and writes `audit.anchor.json`.
- Triggers are created only when `new AuditIntegrity(db, {initialize:true})` runs on a database that does not yet have `_local_audit_chain` (`AuditIntegrity.exists()` at `selfhost/audit-integrity.mjs:25`; constructor `:27–29`).
- `aeroplan_audit_seal` is a user-defined function registered by `sqliteAuditPort` (`selfhost/storage.mjs:21`) when `AuditIntegrity` is constructed.
- The anchor stores a `schemaHash` computed over triggers named `audit_%` and the tables `audit`, `_local_auth_audit`, `_local_audit_chain` (`selfhost/audit-integrity.mjs:13`); `checkAnchor()` raises `تغير مخطط حماية سجل التدقيق` if the stored schema hash differs (`:16`).
- **No audit trigger or `_local_audit_chain` table appears in `drizzle/*.sql` or `db/migrations/*.sql`.** `db/migrations/0.73.0_triggers.sql:103–106` contains this comment: the append-only guard exists in `selfhost/audit-integrity.mjs` and "this migration does not duplicate it" (it also says a second unconditional trigger would block a documented tamper-and-repair drill).

### 9.2 Initialization guarantees and fresh databases

| Question | Finding | Type |
|---|---|---|
| Does `migrate()` create the audit protections? | No. `selfhost/migrate.mjs:146` applies `drizzle/*.sql` then `applySqlMigrations()` (`:151`), which only runs `db/migrations/*.sql` (component/AD triggers). Neither creates `_local_audit_chain` or `audit_*` triggers. | Confirmed fact (source + code search of migrations) |
| Does a fresh database receive protections on normal server start? | Yes, in the HTTP server path: `selfhost/server.mjs:175` runs `migrate()`, `:178` constructs `new AuditIntegrity(db,{initialize:true})` when `db.auditIntegrity` is absent (or `LocalDatabase` already created it when the chain table exists, `selfhost/storage.mjs:42`). The server listens later (`server.mjs:398`, entry `:416`). | Source-code observation |
| What if initialization throws? | In `startServer()`, the `new AuditIntegrity(...)` call at `:178` has no local catch; a thrown error rejects `startServer()` before `listen()` (`:398`), so the server does not listen. `LocalDatabase` also runs verification on open when the chain exists (`storage.mjs:42`; `AuditIntegrity` constructor verifies at `audit-integrity.mjs:29`). | Source-code observation (not executed with an induced error in this review) |
| What if initialization is skipped by another entry point? | `selfhost/admin.mjs:22` runs `await migrate(db)` and then can call `auth.initializeOwner(...)` (`selfhost/auth.mjs:32`), which writes a `_local_auth_audit` row via `selfhost/auth.mjs:29`. `admin.mjs` does not construct `AuditIntegrity`. On a brand-new database, `LocalDatabase` finds no `_local_audit_chain` (`storage.mjs:42`), so no trigger exists while `admin.mjs` runs. The row is later backfilled and signed when the server starts and `AuditIntegrity.initialize()` runs; pre-initialization tampering cannot be detected. | Confirmed by source; risk is an inference for deployments that only use `admin.mjs` before server start |
| What if triggers are dropped later? | `checkpoint()`/`verify()` compare `schemaHash` stored in `audit.anchor.json` with the current schema (`audit-integrity.mjs:13,16,47`); a changed trigger set fails verification. `selfhost/audit-integrity.test.mjs:14` intentionally drops triggers/deletes rows to prove verify fails. | Test evidence (`audit-integrity.test.mjs`, not re-run in this review) + source |
| PostgreSQL / Cloudflare D1 | Not implemented. Source comments in `selfhost/audit-integrity.mjs` state PostgreSQL would replace the dialect port and trigger body; `CHANGELOG.md:261` lists it as remaining. Phase B tests used SQLite `LocalDatabase`. | Confirmed absence of PostgreSQL implementation in inspected files |

### 9.3 Is there a genuine database-level enforcement gap?

- **Confirmed fact:** The audit append-only/signing protections are **not schema-managed**. A database file that has only passed through `migrate()` has no `audit_*` triggers and no `_local_audit_chain` table. Any SQL writer (including `selfhost/admin.mjs` during owner initialization, synthetic seed tools, scripts, or a future writer that opens the database directly) can insert, update, or delete audit rows before `AuditIntegrity` initialization. The chain is signed/backfilled later for existing rows, but pre-initialization updates/deletes cannot be detected retroactively.
- **Confirmed fact:** The main HTTP server path initializes `AuditIntegrity` during startup and fails to start if initialization/verification throws, so the main application path does not serve requests without the protection.
- **Architectural risk (not empirically exploited in this review):** Because production guarantees depend on runtime code order rather than schema/migration constraints, any new tool, migration path, or repair procedure that writes before `AuditIntegrity` is constructed would bypass the database-level append-only enforcement. The protections also depend on the `aeroplan_audit_seal` UDF being registered for inserts (an external SQLite client inserting into `audit` would fail because the function is missing; update/delete triggers are independent of the UDF).
- **No schema or database change was made in this task.** The report classifies the schema-level absence as confirmed and the operational exposure as a risk/assumption that depends on how every deployment initializes the database.

---

## 10. Operational Acceptance and Outstanding Evidence

**Method:** Checked `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md`, `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md`, `docs/OPERATIONAL_ACCEPTANCE_RUNBOOK_AR.md`, `docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md`, `docs/NVDA_ACCEPTANCE_CHECKLIST.md`, `docs/SLO_ROOT_CAUSE_ANALYSIS.md`, `docs/SLO_AND_CODE_CLEANUP_REPORT.md`, `docs/NOTIFICATIONS_P1_AR.md`, and the committed proof artifacts under `docs/proof/operational-acceptance-2026-12-20/`. No live operational environment was accessed.

| Item | Evidence found | Classification |
|---|---|---|
| Real external SMTP delivery | No real SMTP account or external email evidence. `docs/PHASE_B_APPROVAL_GOVERNANCE.md:214` states no real company SMTP account/external email. `docs/NOTIFICATIONS_P1_AR.md:23` says no real SMTP delivery was tried (dummy sender only). Phase B Area C uses only a local TLS SMTP server with a test CA. | **NOT VERIFIED** |
| Local TLS SMTP testing | `tests/notification-transport.integration.mjs` ran locally: 94 checks, exit 0, real `NativeServices` + real `/api/system-service` + local TLS SMTP (250 success, 451 transient + backoff + retry, 550 permanent + manual retry), test-only CA. | **VERIFIED** (software test; no external delivery) |
| Notification delivery | State machine verified in `gap4` (60 checks) and local TLS transport in `notification-transport` (94 checks). Delivery state never creates an approval decision; "sent" means SMTP server accepted, not that a human read it (`selfhost/services.mjs` delivery note). | **PARTIALLY VERIFIED** (software/local TLS only) |
| 7-day SLO target of 99.5% availability | `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md` section 4 requires 7 continuous days; `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md:19–70` says only 15.36 hours exist. | **NOT VERIFIED** (no 7-day window) |
| Earlier measurement of 89.06% over 15.36 hours | Recounted directly from `docs/proof/operational-acceptance-2026-12-20/slo-monitor.log`: 704 lines, 627 with `status=200`, 77 `status=error error=socket hang up`, first timestamp `2026-12-19T15:44:38.880Z`, last `2026-12-20T07:06:27.881Z`; 627/704 = 89.06%. This is `/healthz` only. | **FAILED** against the 99.5% target for the measured window (verified from artifact); read/write latency **NOT VERIFIED** |
| Real company data acceptance | `docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md:1–4`: status `PENDING REAL APPROVER SIGN-OFF`, template unfilled. `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md:155–161`: no real company data, no published company evidence; 62 cases untested. `lib/acceptance.ts` has 62 case entries mapped to `critical:true, version:'1'`; `lib/acceptance-state.ts` requires `evidenceType='company_case'`, `engineeringReviewed=true`, evidence snapshot, independent accept review, matching fingerprint. | **BLOCKED** (real company data not provided) |
| Certifying-staff authorization | No evidence of regulatory/certifying-staff authorization. `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md` boundaries state no conclusion establishes regulatory approval or certifying-staff authorization. | **NOT VERIFIED** |
| Independent review | `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md:230–234` lists no independent reviewer; all 62 acceptance cases untested and no review records. | **NOT VERIFIED** |
| NVDA accessibility testing incl. 5 blocked dialogs | Historical records only; not re-run in this task. `docs/NVDA_ACCEPTANCE_CHECKLIST.md:3` header says 5 dialogs Blocked (section 0.5); later section 0.7 (`:286–296`) records 4 of 5 dialogs Pass individually and `release_signoff` dialog opened/announced with synthetic acceptance rows, sign-off not submitted; another 0.7 record (`:298–309`) says 4/5 opened/closed and `release_signoff` blocked because `allApproved=false`. Tests used synthetic data and NVDA speech-log automation (not human listening). | **PARTIALLY VERIFIED** (overall incomplete; `release_signoff` status mixed/blocked in at least one run) |
| 62 acceptance cases | 62 cases confirmed in `lib/acceptance.ts` (62 `{id:` objects; mapped to `critical:true; version:'1'`). `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md:248` states all are `untested`; no live database was queried in this read-only review. | **NOT VERIFIED** |
| RLS isolation / PostgreSQL | `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md:165–194` says SQLite is the current database; RLS is PostgreSQL-only and not implemented; architecture decision required. No PostgreSQL execution in this review. | **NOT APPLICABLE** to current SQLite architecture; PostgreSQL path **NOT VERIFIED** |
| Docker/Windows smoke | Committed artifacts exist: `docs/proof/operational-acceptance-2026-12-20/docker-http-acceptance.log` (text says `316 production HTTP checks passed ... EXIT=0`) and `docker-smoke.log` (`ALL SMOKE 1-7 PASS`). These artifacts were not re-executed in this review; CI runs docker HTTP tests at HEAD (step 28 success). | **PARTIALLY VERIFIED** (historical artifacts present; local re-run not done) |
| Owner closure decision | `docs/PROGRESS_STATE.json` `finalClosure:false`, `nextAction` says Phase B remains OPEN pending owner closure decision. | **NOT RUN** (owner decision pending) |

**Rule observed:** Synthetic SQLite fixtures, synthetic TLS SMTP, and synthetic acceptance data were not treated as real operational acceptance. No production SMTP or production data was used.

---

## 11. Confirmed Defects

1. **Documentation claim that `npm audit` exits 0 is incorrect.** `docs/PHASE_B_APPROVAL_GOVERNANCE.md:137` states `npm audit` → `13 vulns, exit 0`. In this review full `npm audit` reported 13 vulnerabilities and exited 1. This is a documentation defect, and the "VERIFIED" wording does not disclose that the 13 findings are development/transitive.
2. **Unresolved vulnerabilities in the full dependency tree.** Local `npm audit`: 13 vulnerabilities (5 moderate, 7 high, 1 critical — `cross-spawn` advisory `GHSA-ghv9-86vm-4v8m` in dev tooling). Production-only audit: 0 vulnerabilities. No dependency update was made.
3. **NVDA acceptance records conflict.** `docs/NVDA_ACCEPTANCE_CHECKLIST.md:3` and `:259` say 5 blocked dialogs; `:286–296` records 4 of 5 passed and `release_signoff` opened (not submitted); `:298–309` records `release_signoff` blocked in another run. `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md:254` still says 5 blocked; `docs/PROGRESS_STATE.json` pending says all 5 were tested. These records cannot all be current and correct.
4. **Stale historical records for Gap 6 and lint warnings in `docs/PROGRESS_STATE.json` and one progress entry.** Historical checkpoints at `2026-12-25T10:00:00Z` and `11:45:00Z` say `gap6 = 4` and `3123 errors / 190 warnings`; later checkpoints say 6 and 191. `docs/IMPLEMENTATION_PROGRESS_AR.md:33` says 190 warnings. These are dated historical records, not current claims; they are not marked superseded. (No current markdown claim of Gap 6 = 4 was found.)
5. **Audit integrity protections are runtime-only and absent from schema/migrations.** Confirmed in `selfhost/audit-integrity.mjs:32–44` and `db/migrations/0.73.0_triggers.sql:103–106`. `selfhost/admin.mjs:22` can write an auth audit row via `selfhost/auth.mjs:29,32` before `AuditIntegrity` is constructed on a fresh database. The main server path fails closed at startup if `AuditIntegrity` throws (`selfhost/server.mjs:178`), but database-level enforcement does not come from migrations.
6. **Legacy lint debt remains large.** 3123 ESLint errors and 191 warnings in 163/682 files. The ratchet passes because the baseline is 3247/193, not because lint is clean.
7. **Garbled text in a state file field (pre-existing, minor).** `docs/PROGRESS_STATE.json` → `pending[real-company-inputs].details` contains a corrupted character sequence. Not changed by this report.

**No runtime failure was observed in the executed Phase B integration tests or approval suites.** This report does not claim that no other defect exists; only the executed checks are reported.

---

## 12. Unresolved Risks

1. **Runtime vs schema guarantee for audit integrity (Architectural risk).** Any write path that opens a fresh database before `AuditIntegrity` initialization has no DB-level append-only triggers. Relying on startup ordering rather than migrations is fragile for future tools, restore drills, or new entry points. The main HTTP server path is verified by source to initialize at startup and fail closed on throw, but that failure path was not executed in this review.
2. **Concurrency evidence gap (Unverified assumption risk).** Gap 6 tests sequential duplicate approval; it does not fire two simultaneous `approve` requests at the execution route. Stale ETag conflict/retry is covered by gap5 (6 checks) and reassignment CAS by approval-reassignment (27 checks), but a same-millisecond duplicate approval race is not directly demonstrated by the tests read in this review.
3. **External notification delivery risk.** All notification evidence uses local SQLite and a local TLS SMTP server with a test-only CA. Real provider TLS, rate limits, DNS, bounce paths, external retry behavior, and mailbox delivery are unverified.
4. **Operational acceptance risk.** 7-day SLO, real company data, independent review, sign-off, certifying-staff authorization, and complete NVDA coverage are not verified. The one measured window (15.36 h) was 89.06% availability (healthz only), below the 99.5% target.
5. **Full dependency supply-chain risk.** 13 vulnerabilities in development/transitive dependencies (1 critical `cross-spawn`, 7 high, 5 moderate). CI's production-only audit passes, so the full-tree debt is not gated.
6. **Legacy lint debt.** 3123 errors/191 warnings remain; unrelated edits could exceed baseline and fail the gate.
7. **PostgreSQL / RLS not implemented or tested.** Phase B tests were executed on SQLite only. SLO targets in the plan reference PostgreSQL/RLS; architecture decision remains with the owner.
8. **Documentation/state drift risk.** The 92.8 MB `docs/PROGRESS_STATE.json` contains 268 checkpoints with historical values (4 vs 6, 190 vs 191) and a mixed NVDA pending statement. Finding current truth requires reading the latest checkpoint, not only older entries.
9. **CI log traceability limitation.** Raw CI logs were HTTP 403 for unauthenticated access. This review verified run/job/step statuses through the API and local outputs; it could not quote CI step logs.

---

## 13. Unverified Claims and Evidence Gaps

| Claim / area | Evidence status in this review | Classification |
|---|---|---|
| Real external SMTP delivery works | No provider, account, or external mail evidence | **NOT VERIFIED** |
| Local TLS SMTP transport integration works | `notification-transport` 94 checks, exit 0 locally at HEAD | **VERIFIED** (test scope only) |
| 7-day continuous SLO monitoring meets 99.5% | Only 15.36 h healthz log exists; recomputed 627/704 = 89.06% | **NOT VERIFIED** (7-day) / **FAILED** for measured availability target |
| Read p95 < 500 ms and write p95 < 1000 ms | SLO log contains only `/healthz` latency; no read/write operation latency measured | **NOT VERIFIED** |
| Real company data acceptance | Template unfilled; evidence audit says no company data, 62 cases untested | **BLOCKED** |
| Independent review and owner sign-off | No review/signoff records; owner decision pending | **NOT VERIFIED** |
| Regulatory / certifying-staff authorization | No evidence; docs explicitly disclaim it | **NOT VERIFIED** |
| NVDA 5 blocked dialogs resolved | Records conflict (5 blocked vs 4/5 pass vs release_signoff partial/blocked); not re-run in this task | **PARTIALLY VERIFIED** / mixed |
| Gap 6 implements all nine review points | Verified in current source and local run; true simultaneous race not tested | **PASSED** for the nine source points; concurrency race **NOT VERIFIED** |
| Gap 6 prior negative control (temp copy fails with `approved`) | Recorded only in `docs/PROGRESS_STATE.json` checkpoint; not re-run in this review | **Historical record** (not re-verified) |
| CI run 51860776255 passed all steps | Verified via GitHub API run/job/step statuses; raw logs unavailable (403) | **PASSED** (API statuses; raw logs **NOT VERIFIED**) |
| Full dependency audit is clean | Full `npm audit` reports 13 vulnerabilities, exit 1 | **FAILED** (production-only audit: **PASSED**) |
| Lint is clean | 3123 errors/191 warnings remain; ratchet passes | **NOT VERIFIED** as clean; ratchet **PASSED** |
| Complete `docs/PROGRESS_STATE.json` review | Only parsed structure and targeted searches; 268 checkpoints not read individually | **NOT VERIFIED** in this report by design; limits stated |
| PostgreSQL/D1 behavior of approval flows | Tests use SQLite `LocalDatabase`; no PostgreSQL/D1 execution | **NOT VERIFIED** |
| Normal UI/browser behavior | No browser session performed in this read-only review | **NOT RUN** |
| Exact cause of CI failures #956/#957 | Run-level `failure`; logs 403; next commit message indicates lint fix | **NOT VERIFIED** (inference only) |
| Audit integrity failure path (throwing init blocks server listen) | Confirmed by source structure (`server.mjs:178,398,416`); not induced in this review | Source-code observation; runtime failure path **NOT RUN** |
| `docs/IMPLEMENTATION_PROGRESS_AR.md` beyond first 60 lines | Only targeted matches across whole file; not fully read | Partially examined |

---

## 14. Phase B Closure Criteria

Criteria taken from the project documents (not invented by this report):

| Criterion | Source | Evidence status | Classification |
|---|---|---|---|
| Phase B status OPEN until all required evidence and owner approval | `docs/PHASE_B_APPROVAL_GOVERNANCE.md:5`; `docs/PROGRESS_STATE.json` `finalClosure` | `finalClosure:false`; `nextAction` says pending owner closure decision | **OPEN** (owner decision NOT RUN) |
| Named-approver, reassignment, return/reject/reopen software coverage | `docs/PHASE_B_APPROVAL_GOVERNANCE.md:70–148`; matrix `:60–83` | All ten Phase B tests and ten approval suites exit 0 locally at HEAD; CI step 6 success | **PASSED** for tested software scope |
| Quality gates (TypeScript, build, lint ratchet, consistency) | `.github/workflows/docker.yml`; `docs/PHASE_B_APPROVAL_GOVERNANCE.md:156–176` | Local tsc/build/lint/consistency exit 0; CI steps success at HEAD | **PASSED** (lint ratchet only; 3123 errors remain) |
| Production dependency audit | CI step 9; `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md:8` | `npm audit --omit=dev --audit-level=high` = 0 vulnerabilities, exit 0 | **PASSED** (production only) |
| Full dependency audit clean | Not a CI gate; governance `:137` reports 13 vulns | 13 vulnerabilities (5M/7H/1C), exit 1 | **FAILED** |
| Documentation counts consistent | `docs/PHASE_B_*`, progress files | Current claims consistent (gap6 6, lint 191); historical records remain; `npm audit` exit code claim wrong; NVDA records mixed | **PARTIALLY VERIFIED** |
| Real external SMTP acceptance | `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md` section 4; governance `:214` | None | **NOT VERIFIED** |
| NVDA acceptance with 0 P1/P2 defects | `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md` section 1; checklist | Historical automated runs with synthetic data; 5-blocked vs 4/5-pass conflict; release_signoff not submitted in one run | **PARTIALLY VERIFIED / BLOCKED** for complete acceptance |
| Real company data acceptance (62 cases) | `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md` section 3; `docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md` | Template PENDING, no company data, cases untested per evidence audit; code requires `company_case` + independent review | **BLOCKED** |
| Independent review and owner sign-off | Plan section 3; evidence audit F.1 | None recorded | **NOT VERIFIED** |
| 7-day SLO 99.5% availability | Plan section 4; evidence audit B | 15.36 h only; 89.06% availability in that window | **NOT VERIFIED** (7-day) / **FAILED** for recorded window |
| RLS isolation / PostgreSQL | Plan section 4; evidence audit D | SQLite only; PostgreSQL not implemented | **NOT APPLICABLE** to current architecture; decision required |

**Conclusion of criteria review:** The software verification criteria for the tested Phase B scope are satisfied at HEAD, with the caveats above (documentation inaccuracies, full dependency audit, historical records). The operational acceptance criteria and owner closure decision are not satisfied. Therefore the available evidence does **not** support Phase B closure. This report makes **no closure recommendation**; the closure decision remains with the project owner.

---

## 15. Final Evidence-Based Status

| Area | Status | Basis |
|---|---|---|
| Repository state | **CLEAN / CONFIRMED** | `main` = `origin/main` = `ab287eb`; working tree clean; report-only change required by this task |
| Phase B implementation (approval governance) | **VERIFIED for the tested software scope** | Source functions present and exercised by 10 Phase B tests + 10 approval suites, all exit 0 locally; CI run 51860776255 step 6 success |
| Gap 6 | **PASSED** | 6 meaningful checks; duplicate 409, unauthorized 403 on real record, submitted immutability, approved immutability; no conditional skips; output `6 gap6 approval retry checks completed` |
| Approval governance owner decisions preserved | **PASSED** | Return/Reject module-permission behavior preserved; not restricted to pending named approver; Reopen unchanged; code + named-chain 105 checks; matrix `:78` |
| Documentation consistency | **PARTIALLY VERIFIED** | Current counts correct; historical records preserved; confirmed inaccuracies in `npm audit` exit-code claim and NVDA status records |
| Tests / CI | **PASSED** at HEAD for inspected runs | Local all exit 0; GitHub API run 51860776255 success 32 steps; raw logs inaccessible (403) |
| TypeScript / Build / Consistency / Lint ratchet | **PASSED** | Local exit 0; lint ratchet 3123/191 vs 3247/193 (not a clean lint) |
| Production dependency audit | **PASSED** | 0 vulnerabilities (production only) |
| Full dependency audit | **FAILED** | 13 vulnerabilities (5 moderate, 7 high, 1 critical) in dev/transitive tree |
| Audit integrity architecture | **CONFIRMED RUNTIME-ONLY; ARCHITECTURAL RISK** | Triggers in `selfhost/audit-integrity.mjs`, not migrations; server init path fail-closed by source; `admin.mjs` pre-init write path confirmed by source |
| Operational acceptance | **INCOMPLETE** | Real SMTP NOT VERIFIED; 7-day SLO NOT VERIFIED (measured 89.06%); company data BLOCKED; independent review/sign-off NOT VERIFIED; NVDA PARTIALLY VERIFIED; certifying-staff NOT VERIFIED |
| Phase B status | **OPEN** | `docs/PROGRESS_STATE.json` `finalClosure:false`; owner closure decision pending; `docs/PHASE_B_APPROVAL_GOVERNANCE.md:5` |

**Final statement:** The evidence supports a strong software-verification claim for the Phase B approval-governance scope that was actually exercised. It does not support closure of Phase B. Phase B remains **OPEN**, `finalClosure` remains **false**, and no closure recommendation is made here. The project owner holds the closure decision.

---

## 16. Appendix: File Paths, Line References, Commit SHAs, CI Run IDs

### 16.1 Key file paths and locations

| File | Evidence location |
|---|---|
| `tests/gap6-approval-retry.integration.mjs` | Lines 1–66; setup `:14–19`; task 1 `:21–34`; task 2 `:36–52`; submitted immutability `:54–57`; approved immutability `:59–61`; final count line `:63` |
| `tests/controlled-fixture.mjs` | `fixture()` line 7; `call()` line 9; `row()` line 10; `newTask()` line 15; `completeTask()` line 16 |
| `tests/gap1-return-reject-modules.integration.mjs` | 316 lines; 72 checks; run exit 0 |
| `tests/gap2-reopen-operations-planning.integration.mjs` | 138 lines; 33 checks; exit 0 |
| `tests/gap3-release-acceptance.integration.mjs` | 108 lines; 34 checks; exit 0 |
| `tests/gap4-notification-failure.integration.mjs` | 144 lines; 60 checks; exit 0 |
| `tests/gap5-stale-etag.integration.mjs` | 48 lines; 6 checks; exit 0 |
| `tests/opening-status-return.integration.mjs` | 116 lines; 36 checks; exit 0 |
| `tests/schedule-variation-return.integration.mjs` | 132 lines; 40 checks; exit 0 |
| `tests/named-chain-return-reopen.integration.mjs` | 295 lines; 105 checks; exit 0 |
| `tests/notification-transport.integration.mjs` | 246 lines; 94 checks; exit 0; local TLS SMTP test CA |
| `lib/approval-policy.ts` | `orderedApproverGate` `:10–19`; `assertApprovalReassignmentAudit` `:21–33`; `effectiveApprovalApprovers` `:34–46`; `canManageApprovalReassignments` `:47`; `assertActiveApprovalApprovers` `:54–68`; `policyGate` `:69–135`; `routePolicy` `:136–144`; `approvalStepWrite` `:146–200`; `policyWrites` `:201–212`; `myApprovalSteps` `:213–240`; `managedApprovalTargets` `:241–252` |
| `lib/permissions.ts` | `rolePermissions` `:3–10`; `workflowTransition` `:16–38` |
| `lib/notifications.ts` | 41 lines; notification state machine |
| `lib/acceptance.ts` | 62 case objects; mapped with `critical:true, version:'1'` (end of file) |
| `lib/acceptance-state.ts` | 9 lines; approval conditions (`company_case`, `engineeringReviewed`, evidence snapshot, independent accept review, fingerprint) |
| `app/api/approvals/reassign/route.ts` | `GET` `:12–71`; `POST` `:73–158`; capability check `:15, :79`; CAS update `:138`; mutex `:140`; audit insert `:142` |
| `app/api/control/route.ts` | return `:131–137`; reject `:138–143` |
| `app/api/programs/route.ts` | return `:36–37`; reopen `:38–39` |
| `app/api/operations/route.ts` | return `:125`; reopen `:126` |
| `app/api/planning/route.ts` | return `:32–33`; reopen `:34–35` |
| `app/api/execution/route.ts` | `routePolicy` `:52`; `workflowTransition` `:140`; `policyWrites` `:174` |
| `app/api/system-service/route.ts` | Route implementation line 12 (single-line route body) |
| `lib/notifications.ts` | Delivery state machine |
| `selfhost/services.mjs` | `NativeServices`, `smtpOutcome`; SMTP requires TLS (`reload()`), manual retry |
| `selfhost/audit-integrity.mjs` | schemaHash `:13`; checkAnchor `:16`; exists `:25`; constructor `:27–29`; table `:32`; seal triggers `:36–40`; append-only triggers `:41–42`; chain triggers `:44`; checkpoint `:47` |
| `selfhost/storage.mjs` | audit port `:21`; `AuditIntegrity` auto-construct `:42`; checkpoint after commit `:62`; `batch` `:63`; `exec` `:64` |
| `selfhost/migrate.mjs` | `migrate` `:146`; `applySqlMigrations` `:151` |
| `db/migrations/0.73.0_triggers.sql` | Audit trigger omission comment `:103–106` |
| `db/migrations/0.74.0_ad_compliance_history.sql` | AD compliance history triggers (not audit chain) |
| `selfhost/server.mjs` | `startServer` `:168`; migrate `:175`; AuditIntegrity init `:178`; listen `:398`; entry `:416` |
| `selfhost/admin.mjs` | migrate + init `:22` (no AuditIntegrity construction) |
| `selfhost/auth.mjs` | audit write helper `:29`; `initializeOwner` `:32` writes `_local_auth_audit` |
| `.github/workflows/docker.yml` | approval-registry step `:17`; Phase B step `:18–29` (gap6 `:25`); tsc `:31`; prod audit `:32`; lint gate `:35` |
| `scripts/lint-baseline.mjs` | ESLint ratchet logic |
| `scripts/eslint-baseline.json` | `measuredAt: 2026-11-27`, errors 3247, warnings 193 |
| `docs/PHASE_B_APPROVAL_GOVERNANCE.md` | current status `:3–5`; scope `:7–38`; historical sections `:40–64`; matrix `:70–135`; es-toolkit `:136`; npm audit claim `:137`; counts `:146, :165, :167, :186, :210`; contradictions `:150–154`; CI `:171, :176, :212`; Areas A–D `:197–214` |
| `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md` | status `:3`; lint `:8, :14`; coverage `:13–15`; route review scope `:45`; Gap 6 `:70`; owner decision `:78`; follow-up `:80–83` |
| `docs/PHASE_B_APPROVER_REASSIGNMENT.md` | status/verification `:3–14`; data model `:26–42`; effective chain `:44–50`; authorization `:52–59`; concurrency `:61–65`; notifications `:67–72`; surfaces `:74–78`; tests `:80–93`; boundaries `:95–100` |
| `docs/IMPLEMENTATION_PROGRESS_AR.md` | 11,148 lines; current entries `:1–35`; line 33 historical 190 warnings; line 46 gap6 6; line 11126+ older Phase B entries |
| `docs/PROGRESS_STATE.json` | 92,794,267 bytes on disk; `finalClosure:false`; `updatedAt:2026-12-25T22:45:00.000Z`; 268 checkpoints; historical checkpoints listed in Section 6.1/6.2 |
| `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md` | SLO `:19–70`; company data `:72–164`; architecture `:165–194`; blockers `:224–236`; owner decisions `:250–298`; final assessment `:259–276` |
| `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md` | 41 lines; sections 1–4 |
| `docs/OPERATIONAL_ACCEPTANCE_RUNBOOK_AR.md` | 184 lines |
| `docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md` | 59 lines; status pending `:3` |
| `docs/NVDA_ACCEPTANCE_CHECKLIST.md` | header `:3`; section 0.5 `:85`; line 259; sections 0.7 `:286–309` |
| `docs/SLO_ROOT_CAUSE_ANALYSIS.md` | 68 lines; root cause "Likely (Partially Verified)" |
| `docs/SLO_AND_CODE_CLEANUP_REPORT.md` | 124 lines; historical lint 3124/190; SLO findings |
| `docs/NOTIFICATIONS_P1_AR.md` | line 23: no real SMTP delivery tried |
| `docs/proof/operational-acceptance-2026-12-20/slo-monitor.log` | 704 lines; 627 `status=200`; 77 errors; 15.36 h |
| `docs/proof/operational-acceptance-2026-12-20/docker-http-acceptance.log` | 316 HTTP checks passed, EXIT=0 (historical artifact) |
| `docs/proof/operational-acceptance-2026-12-20/docker-smoke.log` | `ALL SMOKE 1-7 PASS` (historical artifact) |

### 16.2 Commit SHAs in scope

- `3228b71de6ba722c4504ea0a75fad4790bdd8303`
- `30e82b95f5c997ba1b2c31da5e6315d71654a938`
- `2aa69a2416548251a824eff789b5aee3b45ef956`
- `3c0a1f3c6117fa73720c49c37adf1c4d74c50a45`
- `d028643ab9eb0414883cb38feeb6e4a79c422878`
- `ee4c92110aaac146ea8a57a54b68aae3b1b7c771`
- `e877753ef1051a91222713309ae90a44f8aa004e`
- `6ae0622e3c215297c32d11a46fb72fe67b07365d`
- `4e5d808d8037ce963c85a7362daf9db253dc6aa9`
- `e1d6a58820bdadc712dc3d96a7c6575d3c1e7091`
- `38222b2c9bcdef3b896470a34f7d8ff5a5580238`
- `519348832233ca28bb984f85245f359b3ef2f11a`
- `b6b5d85ee8d4a3e59b8141562c094281604860fc`
- `ab287eb36a02a1bff3dec872fb23f8dcafa300af` (HEAD at report preparation)

### 16.3 CI run IDs

- `51860776255` (#966, `ab287eb`) — success (job/step API verified)
- `51856601821` (#965, `b6b5d85`) — success (job/step API verified)
- `51763027148` (#964, `5193488`) — success (run level)
- `51761873337` (#963, `38222b2`) — success (run level)
- `51746421157` (#962, `e1d6a58`) — success (run level)
- `51745326908` (#961, `4e5d808`) — success (job/step API verified)
- `51739904552` (#960, `6ae0622`) — success (run level)
- `51739138514` (#959, `e877753`) — success (run level)
- `51733667975` (#958, `ee4c921`) — success (run level)
- `51731554390` (#957, `d028643`) — failure (run level)
- `51731398417` (#956, `3c0a1f3`) — failure (run level)
- `51644547974` (#951, `2aa69a2`) — success (run level)
- `51643093401` (#950, `30e82b9`) — success (run level)
- `51633070463` (#949, `3228b71`) — success (run level)

### 16.4 Commands executed in this review (summary)

```text
git fetch origin
git branch -vv
git status --porcelain=v1
git rev-parse HEAD
git rev-parse origin/main
git log --reverse --format="%H|%ad|%an|%s" --date=iso-strict 3228b71^..HEAD
git show --stat 3228b71 30e82b9 3c0a1f3 ee4c921 e877753 6ae0622 4e5d808 e1d6a58 38222b2 5193488 b6b5d85 ab287eb
git show b6b5d85 -- tests/gap6-approval-retry.integration.mjs
npm ci --no-fund                                      (exit 0; Node v24.21.0 via /tmp/nodebin, npm 11.16.0 via npm-cli)
node tests/gap1-return-reject-modules.integration.mjs          (exit 0; 72 checks)
node tests/gap2-reopen-operations-planning.integration.mjs     (exit 0; 33 checks)
node tests/gap3-release-acceptance.integration.mjs             (exit 0; 34 checks)
node tests/gap4-notification-failure.integration.mjs           (exit 0; 60 checks)
node tests/gap5-stale-etag.integration.mjs                     (exit 0; 6 checks)
node tests/gap6-approval-retry.integration.mjs                 (exit 0; 6 checks)
node tests/opening-status-return.integration.mjs               (exit 0; 36 checks)
node tests/schedule-variation-return.integration.mjs           (exit 0; 40 checks)
node tests/named-chain-return-reopen.integration.mjs           (exit 0; 105 checks)
node tests/notification-transport.integration.mjs              (exit 0; 94 checks)
node tests/approval-registry.integration.mjs                   (exit 0; 152 checks)
node tests/approval-policy-module.integration.mjs              (exit 0; 73 checks)
node tests/approval-policy-ordered.integration.mjs             (exit 0; 59 checks)
node tests/approval-return-permissions.integration.mjs         (exit 0; 22 checks)
node tests/approval-reassignment.integration.mjs               (exit 0; 27 checks)
node tests/task-approval-policy.integration.mjs                (exit 0; 204 checks)
node tests/ad-compliance-post.integration.mjs                  (exit 0; 90 checks)
node tests/component-compliance.integration.mjs                (exit 0; 35 checks)
node tests/advanced-domain.test.mjs                            (exit 0; 34 checks)
node tests/advanced.integration.mjs                            (exit 0; 361 checks)
node node_modules/typescript/bin/tsc --noEmit                  (exit 0; 0 errors)
node scripts/lint-baseline.mjs                                 (exit 0; 3123 errors, 191 warnings in 163/682 files; baseline 3247/193)
node scripts/check-consistency.mjs                             (exit 0; release 0.72.0 consistent ...)
node scripts/run-framework.mjs build                           (exit 0; Build complete.)
npm audit --omit=dev --audit-level=high                        (exit 0; found 0 vulnerabilities)
npm audit                                                      (exit 1; 13 vulnerabilities: 5 moderate, 7 high, 1 critical)
node -e "require('./node_modules/es-toolkit/package.json').version"  (1.53.2)
```

GitHub API queries (Node fetch, unauthenticated):

```text
GET https://api.github.com/repos/shammout89/airplan1/actions/runs?per_page=20
GET https://api.github.com/repos/shammout89/airplan1/commit/ab287eb.../check-runs
GET https://api.github.com/repos/shammout89/airplan1/commit/b6b5d85.../check-runs
GET https://api.github.com/repos/shammout89/airplan1/actions/runs/51860776255/jobs
GET https://api.github.com/repos/shammout89/airplan1/actions/runs/51856601821/jobs
GET https://api.github.com/repos/shammout89/airplan1/actions/runs/51745326908/jobs
GET https://api.github.com/repos/shammout89/airplan1/actions/runs/51860776255/logs
    -> HTTP 403 (unauthenticated); raw logs not accessible
GET https://github.com/shammout89/airplan1/actions/runs/51860776255/job/160335011587
    -> HTTP 200 (HTML page only; no raw step log text extracted)
```

### 16.5 Report boundaries

- No source code, tests, schema, migrations, existing documentation, or `PROGRESS_STATE.json` was changed by this review.
- No production deployment, no production database migration, no production data change, no branch, no PR, no force-push, no tag/release/history deletion.
- This report is the only file added for this task. Its own commit SHA and GitHub URL are reported in the completion message after commit and push.
- No credentials, tokens, secrets, or real personal/production data are included.
