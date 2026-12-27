# AeroPlan — Phase 1 Project Baseline

| Field | Value |
|---|---|
| Audit date | 2026-12-27 |
| Repository | https://github.com/shammout89/airplan1 |
| Audit mode | Read-only. No source, schema, migration, dependency, configuration, commit, push, or data changes. Only these audit reports were created. |
| Workspace | Local checkout on Windows, branch `main` |

## 1. Git State (verified)

Commands run from the workspace root:

| Check | Command | Observed result |
|---|---|---|
| Branch | `git branch --show-current` | `main` |
| Commit | `git rev-parse HEAD` | `485ff7707a7cf82a84124b0c42353f73cbb3ca15` |
| Upstream | `git rev-parse --abbrev-ref --symbolic-full-name @{u}` | `origin/main` |
| Divergence | `git rev-list --left-right --count HEAD...@{u}` | `0	0` (equal) |
| Working tree | `git status --porcelain` | Empty (clean) |
| Uncommitted changes | `git diff --stat` | None |
| Staged changes | `git diff --cached --stat` | None |

`HEAD` and `origin/main` both equal `485ff7707a7cf82a84124b0c42353f73cbb3ca15`.

### Recent commit history (verified)

| Commit | Date (+03:00) | Message |
|---|---|---|
| `485ff77` | 2026-12-27T07:24:15 | docs: record CI verification for audit integrity coverage |
| `17a8efc` | 2026-12-26T19:17:41 | test: cover T14-T21 audit integrity paths |
| `5f8b4fc` | 2026-12-26T18:54:42 | docs: record audit integrity persistent coverage in progress state |
| `c684b4a` | 2026-12-26T18:54:27 | fix: remove unused variables in audit initialization integration test |
| `5761b79` | 2026-12-26T18:42:25 | chore: include audit initialization integration test in selfhost test runner |
| `a26b419` | 2026-12-26T18:40:30 | test: persist audit integrity initialization coverage |
| `b2197b0` | 2026-12-26T18:15:00+03:00 | docs: record T9-T19 verification results and corrected T13 behavior |
| `77286a4` | 2026-12-26T17:59:46+03:00 | fix: correct admin initialization branch guard |
| `cd7e813` | 2026-12-26T17:36:56+03:00 | docs: record audit integrity option A implementation status |
| `b2abaac` | 2026-12-26T17:22:42+03:00 | fix: initialize audit integrity before owner setup |
| `a5affcf` | 2026-12-26T17:09:11+03:00 | docs: add audit integrity option A design and test plan refinement A-G |
| `5ef27a1` | 2026-12-26T16:38:05+03:00 | docs: add audit integrity option A design and test plan |

(Commit dates for the first six are from `git log --format="%h|%cI|%s"`; the remaining entries are from the full history listing.)

## 2. CI Status (verified via GitHub REST API)

- Workflow: **Docker build and persistence checks** (`.github/workflows/docker.yml`), triggers on `push`, `pull_request`, `workflow_dispatch`.
- Run for current HEAD `485ff77`: **run `52056357801` — completed / success** (checked 2026-12-27).
- Previous run #979 for `17a8efc`: conclusion **success**; job `docker` completed successfully.
- Unauthenticated API does not provide raw job logs (HTTP 403 on log download); CI evidence here is run/job conclusion via API, not per-assertion logs.

## 3. Lint Status

- **Not re-run locally in this audit.** `node_modules` is absent; `node` is not on PATH; `npm` fails with `Could not determine Node.js install directory`; installing dependencies is prohibited by the audit restriction.
- Committed ratchet baseline: `scripts/eslint-baseline.json` = **3247 errors / 193 warnings** (measured 2026-11-27).
- Latest recorded local measurement in repository docs (Phase B owner review, 2026-12-26): **3123 errors / 191 warnings in 163/682 files** — below baseline, exit 0. CI runs `npm run lint:gate`; the step passed in run #979 and in current run `52056357801`.
- Since `17a8efc`, the only change to `485ff77` is two documentation files (`docs/PROGRESS_STATE.json`, `docs/IMPLEMENTATION_PROGRESS_AR.md`), so lint counts should be unchanged. This is an inference from the diff, not a local lint run.

## 4. Test Coverage and Failures

### Environment

- Bun 1.4.2 available on Windows.
- Node/npm unavailable; `node_modules` absent; build/typecheck/lint/coverage scripts cannot run locally without installing dependencies (prohibited).

### Tests executed in this audit

| Command | Result | Exit |
|---|---|---|
| `bun selfhost/audit-integrity.test.mjs` | `21 signed audit checks passed: Ed25519 chain, independent export verification, source/update/delete guards, transaction rollback, schema tampering, restart, full backup and tail truncation detection.` | 0 |
| `bun tests/audit-initialization.integration.mjs` | `T9-T13 checks passed: 17`; `ALL CHECKS PASSED: 58` | 0 |
| `bun selfhost/accounts.test.mjs` | `98 local-account checks passed` | 0 |
| `bun selfhost/full-backup.test.mjs` | `35 complete encrypted-backup checks passed` | 0 |
| `bun selfhost/mfa.test.mjs` | `56 MFA checks passed` | 0 |
| `bun tests/pg-schema.test.mjs` | `14 PostgreSQL schema checks passed: 26 tables and 36 indexes covered, 15 jsonb columns with GIN, JSON paths and partial predicates translated, no SQLite-only syntax.` | 0 |
| `bun tests/record-indexes.test.mjs` | `PASS: 17 index checks` | 0 |
| `bun selfhost/storage.test.mjs` | Printed `PASS: local SQL atomicity, serialized async transactions, migration guards, private object integrity, independent backup files, owner bootstrap, enrollment, sessions, revocation, rate limits and restart persistence.` then failed during temp-directory cleanup: `EBUSY: resource busy or locked, rm ...` | **1** |

### Test inventory (verified by file listing)

- `tests/`: 181 `.mjs` files (115 `*.integration.mjs`, 58 `*.test.mjs`, plus fixtures/load scripts).
- `selfhost/`: 10 `*.test.mjs` files plus `http.test.mjs` (Docker HTTP test) and `selfhost/test.mjs` coverage runner.
- The full suite, `tsc --noEmit`, production build, coverage gate, Docker build, and HTTP test were **not run** in this environment. CI run `52056357801` completed successfully at HEAD.

### Failures / limits recorded

- `selfhost/storage.test.mjs` exits 1 on Windows/Bun due to EBUSY removing its temp folder after all checks printed PASS. This is a test-cleanup defect on this host/toolchain, not evidence that the assertions failed.
- Coverage baseline: `scripts/coverage-baseline.json` covers `selfhost/**` only: lines 75.09%, statements 75.09%, functions 91.05%, branches 75.82% (measured 2026-11-26). `lib/*.ts` is out of that gate.

## 5. Phase B Completion Status

**OPEN. `finalClosure=false`.** Verified in:

- `docs/PHASE_B_APPROVAL_GOVERNANCE.md` line 5: "Phase B status: **OPEN**. `finalClosure=false` ... Owner closure decision is still pending; no closure is claimed."
- `docs/PROGRESS_STATE.json`: `finalClosure: false`; `pending` still lists owner/operational items.
- CI workflow runs the ten Phase B integration tests in step "Run Phase B approval and notification integration tests" (`.github/workflows/docker.yml` lines 18–29).
- Historical "CLOSED" sections in the Phase B document are explicitly marked HISTORICAL and superseded.

Phase B software coverage exists and passes (gap1–gap6, opening-status, schedule-variation, named-chain, notification-transport), but operational closure items remain pending (real company data, external SMTP/IdP, 7-day SLO, owner sign-off). No closure is claimed here.

## 6. Audit Integrity — Option A Completion Status

**Software-verified for the covered local SQLite paths; `finalClosure=false`; Phase B remains OPEN.**

- Implementation: `selfhost/admin.mjs` runs `migrate(db)`, constructs `LocalAuth`, then `const auditIntegrity = db.auditIntegrity || new AuditIntegrity(db,{initialize:true})` and calls `verify()` before owner initialization or recovery.
- Permanent tests: `tests/audit-initialization.integration.mjs` (T9–T21, 58 checks) and `selfhost/audit-integrity.test.mjs` (21 checks). Both passed in this audit (exit 0).
- CI: run #979 for `17a8efc` passed; current HEAD `485ff77` run `52056357801` passed.
- Scope limit: this is the self-host SQLite path only. The Cloudflare/D1 deployment path (`worker/index.ts`, `app/api/**` using `env.DB`) does not construct `AuditIntegrity` (see `FINDINGS_REGISTER.md` F-02).
- Documentation issue: the status block at the top of `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md` still says "Runtime/test verification is pending" and cites an old evidence commit (`5ef27a1`). This is stale relative to the current tests and CI (see F-17).

## 7. Existing Defects / Open Items Visible at Baseline

- Legacy ESLint/type debt remains (3123 errors / 191 warnings recorded; 2,782 `: any` occurrences counted in `app/` + `lib/` TypeScript).
- Operational acceptance items remain pending in `docs/PROGRESS_STATE.json`: real company inputs, real external connections, independent company sign-off, real SSO/SCIM IdP, SAML/SLO not delivered, several browser/target-host acceptances.
- No verified P0 defect was found in this audit; see `FINDINGS_REGISTER.md` for P1–P3 findings and potential risks.

## 8. Baseline Verdict

The repository is clean, reproducible at `485ff77`, and CI-green. Software tests for the audited areas pass. It is **not** fully closed: Phase B is OPEN, `finalClosure=false`, operational/company acceptance is pending, and the architecture/database findings in the accompanying reports require owner review before any repair work.
