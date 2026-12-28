# AeroPlan — Phase 1 Executive Summary

| Field | Value |
|---|---|
| Audit date | 2026-12-27 |
| Repository | https://github.com/shammout89/airplan1 |
| Inspected commit | `485ff7707a7cf82a84124b0c42353f73cbb3ca15` (`main`, equal to `origin/main`, clean tree) |
| Audit mode | Read-only. Reports only; no code/schema/config/dependency/commit changes. |
| Overall status | Phase B **OPEN**; `finalClosure=false`. CI-green at inspected HEAD. |
| Repair status update (2026-12-27) | F-08 is repaired in commit `5f04776` and CI-verified by run `52113733284` (success). F-09 auth schema baseline is implemented and CI verified in GitHub Actions run 52152857590 (run #990, 2026-12-27, commit `cb77fe9a`); F-09 is `software_verified`. The rest of this report is the read-only audit snapshot at `485ff77`. See `docs/MIGRATION_RUNNER_GATE.md` and `docs/AUTH_SCHEMA_BASELINE.md`. |

## 1. What Was Verified

- Clean repository on `main`, HEAD = `origin/main` = `485ff77`.
- GitHub Actions run `52056357801` (workflow "Docker build and persistence checks") completed **success** for HEAD; previous run #979 for `17a8efc` passed.
- Targeted tests run locally with Bun 1.4.2 (all exit 0 unless noted): audit-integrity 21 checks; audit-initialization T9–T21 58 checks; accounts 98; full-backup 35; MFA 56; PG schema parity 14; record indexes 17. `selfhost/storage.test.mjs` printed PASS then exited 1 from an EBUSY temp-cleanup error on Windows/Bun.
- Not run locally: full test suite, `tsc`, lint, build, coverage, Docker, browser (no `node_modules`/Node/npm; dependency installation prohibited by audit mode).
- Lint ratchet baseline 3247 errors/193 warnings; latest recorded measurement 3123 errors/191 warnings; CI lint step passed in current run. Legacy debt remains (2,782 `: any` occurrences counted).
- No verified P0 defect found. 18 findings recorded: 3 P1 (one is a deployment-conditional potential risk), 13 P2, 2 P3.

## 2. Most Critical Findings

1. **F-01 (P1) — No foreign key constraints or cascading rules** in either SQLite (20 migrations, 26 tables) or the PostgreSQL candidate schema. Relationships are JSON IDs and application checks. Risk: orphaned/inconsistent records after direct SQL, restore edge cases or future code paths.
2. **F-02 (P1) — Cloudflare/D1 deployment path has no signed audit chain, anchor, or append-only audit triggers.** `AuditIntegrity` exists only in the self-host Node/SQLite runtime (`selfhost/`); `worker/index.ts` and `app/api/**` use `env.DB` without it. Aviation audit integrity protection is therefore deployment-dependent.
3. **F-03 (P1, potential risk, not demonstrated) — Identity header trust outside self-host.** `lib/access.ts` trusts `oai-authenticated-user-id/email`. The self-host gateway strips client `oai-*`/`x-forwarded-*` headers and injects them from a verified session; `worker/index.ts` relies on the hosting platform to sanitize these headers. Exposure behind a non-sanitizing proxy could allow identity spoofing.
4. **F-04 (P2) — JSON-blob core domain model** (`records.data`, `extension_items.data`, etc.) with only partial trigger validation. Combined with F-01, this is the main long-term data-quality risk.
5. **F-08 (P2) — Migration drift/fragility:** Drizzle journal has 9 entries while 20 SQL migrations exist; `applySqlMigrations()` uses regex splitting for trigger files; no SQL trigger runner call is present in the D1 worker path.
6. **F-07 (P2) — Audit signing key and anchor are stored in the same data directory as the database** (`selfhost/audit-integrity.mjs`); Windows does not enforce POSIX key mode checks. Backup encryption key is separate, but filesystem access to the data volume exposes both DB and signing key.
7. **F-05/F-06/F-09/F-10/F-11 (P2) — Maintainability/operations:** monolithic inline-SQL route handlers, multiple parallel approval engines (Phase B still OPEN), auth tables created outside the migration runner, raw error messages returned with HTTP 400, and limited persistent observability.

## 3. Recommended Repair Order

Repairs are **not implemented**; the owner must approve this plan first. Order is chosen to remove integrity/trust risk before feature work:

| Order | Repair | Findings | Complexity (estimate) | Why first |
|---:|---|---|---|---|
| 1 | **Deployment trust decision + audit coverage on all supported deployments.** Decide whether Cloudflare/D1 is a supported production target. If yes, port the signed audit chain/anchor/append-only triggers (or explicitly block D1 deployments that lack it) and enforce identity-header trust at the edge. | F-02, F-03, F-07 | Medium–High (1–2 sprints) | Without this, audit integrity and identity guarantees differ by deployment. No code-only fix should precede the deployment decision. |
| 2 | **Data-integrity hardening:** add DB constraints where relational columns exist (start with workspace/member/unique references and cascade policy limits); add validation/cleanup for JSON target references; add trigger coverage for high-value identity fields. | F-01, F-04, F-09 | High (2–3 sprints, staged migrations) | Prevents data loss/orphans; needs backup/restore and migration upgrade tests; must not break existing JSON data. |
| 3 | **Migration/metadata repair:** reconcile Drizzle journal/meta with migrations 0009–0020, replace regex trigger ingestion with an explicit, tested migration mechanism, document D1 migration path. | F-08 | Medium (1 sprint) | Required before schema changes in step 2 to avoid silent skips. |
| 4 | **Operational hardening:** structured error handling without raw internal messages, persistent request/error logging/metrics, CSP cleanup, key management guidance. | F-10, F-11, F-12 | Medium | Improves incident detection and response. |
| 5 | **Maintainability cleanup (no behavior change):** split monolithic route handlers into service functions; converge approval paths where safe (respect Phase B OPEN); reduce `: any`/lint debt toward ratchet targets. | F-05, F-06, F-13 | High (continuous, 3–5 sprints) | Reduces risk of future defects; can proceed incrementally. |
| 6 | **Deployment/runtime decisions:** complete PostgreSQL Stage B/C if multi-tenant/scale is required; document single-workspace limit until then; resolve storage object retention and test-environment cleanup. | F-14, F-15, F-18, F-16 | High (decision-dependent) | Architecture decision, not a quick fix. |
| 7 | **Documentation reconciliation:** update audit Option A status/evidence commit, fix Phase B `npm audit` statement, keep status lines consistent with records. | F-17 | Low | Quick, low risk; should accompany each repair. |

## 4. Dependencies Between Repairs

- F-02 and F-03 depend on the deployment trust decision (which runtime is supported where). Do not port audit chains to D1 before deciding whether D1 remains a supported target.
- F-01/F-04 depend on F-08: fix the migration runner/metadata before introducing new constraints/triggers.
- F-07 depends on key-management approach (external key file/secret store) and backup/restore change control; coordinate with F-02.
- F-05/F-06 refactors must preserve Phase B tests and should wait until Phase B closure decision or proceed only as behavior-preserving extraction.
- F-14 (PostgreSQL runtime) depends on F-01/F-08 and owner architecture approval (`docs/POSTGRES_*` studies exist).

## 5. Estimated Implementation Complexity (indicative)

| Workstream | Size |
|---|---|
| Audit/deployment trust alignment (F-02, F-03, F-07) | Medium–High |
| Relational/JSON integrity hardening (F-01, F-04, F-09) | High |
| Migration runner/metadata repair (F-08) | Medium |
| Error handling/observability/CSP (F-10, F-11, F-12) | Medium |
| Route/service and approval consolidation (F-05, F-06) | High (incremental) |
| PostgreSQL runtime + tenancy (F-14, F-15) | High / architectural |
| Documentation fixes (F-17) + cleanup (F-16, F-18) | Low |

## 6. Required Regression Tests (for any approved repair)

- **F-01/F-04:** migration upgrade test from existing SQLite DB with legacy JSON data; integrity queries for orphan detection; insert/update/delete boundary tests; backup/restore identity tests; PG schema parity test.
- **F-02/F-07:** fresh init and existing DB reopen on each supported deployment; D1-specific audit chain/anchor test or explicit fail-closed guard; missing/invalid key/anchor tests; restore drill; forged-header rejection test.
- **F-03:** edge test proving client-supplied `oai-*`/`x-forwarded-*` cannot set identity; authenticated and unauthenticated paths.
- **F-08:** migration ordering, checksum, idempotency, and trigger parsing tests using the real runner; D1 migration dry-run test.
- **F-05/F-06:** existing Phase B suites (gap1–6, opening-status, schedule-variation, named-chain, notification-transport, approval suites) plus route contract tests must stay green.
- **F-10/F-11/F-12:** error response contract test (no internal SQL/stack text), metrics/logging availability test, CSP header test.
- **F-17:** documentation/consistency check (`npm run check:consistency` plus manual status review).
- **General:** `tsc --noEmit`, production build, lint ratchet, `check:consistency`, `check:api-spec`, `pg-schema`, Docker build, coverage gate, restore drill, `selfhost/http.test.mjs`, and CI GitHub Actions run.

Expected result: all existing tests remain green; new tests demonstrate the specific risk is closed; Phase B remains OPEN unless the owner separately approves closure; `finalClosure=false` until real operational/company acceptance is recorded.

## 7. Recommended Next Project Milestone

**Do not start a new development feature yet.** Based on the verified findings, the recommended next milestone is:

> **"Audit trust and data-integrity foundation"** — an owner-approved decision on supported deployment targets, followed by: (a) audit-chain/header-trust alignment across supported deployments, (b) migration runner/metadata repair, and (c) staged relational/JSON data-integrity constraints with upgrade and restore regression tests.

After that foundation is verified, the project can return to the existing Phase B closure decision and the AMOS gap roadmap items (`docs/AMOS_GAP_PLAN_AR.md`) in dependency order. This recommendation is based on the verified P1/P2 findings and project dependencies, not on assumptions about unverified features.

## 8. Decision Request to the Project Owner

1. Confirm which deployment targets are supported for production (self-host Docker only, or also Cloudflare/D1).
2. Approve or adjust the repair order and scope in Section 3 (and in `FINDINGS_REGISTER.md`).
3. Approve the regression-test plan in Section 6.
4. Keep Phase B OPEN and `finalClosure=false` until the owner separately records closure and operational acceptance.

**No repair or development task was implemented. Audit stops here pending owner approval.**
