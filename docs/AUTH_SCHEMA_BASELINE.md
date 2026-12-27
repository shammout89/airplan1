# AeroPlan — F-09 Auth Schema Baseline Migration

| Field | Value |
|---|---|
| Date | 2026-12-27 |
| Scope | F-09 auth/security tables moved into the versioned migration runner (self-host only) |
| Status | Implemented and locally tested; CI run #987 completed — tests/auth-schema-baseline.test.mjs (51 checks) passed in coverage suite; standalone selfhost/http.test.mjs failed (pre-existing, also failed on 9f94099) |
| Phase B | **OPEN** |
| `finalClosure` | `false` |
| F-01/F-04 constraints or triggers | Not started |
| D1 / Cloudflare auth tables | Not in scope; self-host runtime only |

## 1. Why This Change

The Phase 1 database audit (`docs/phase1-audit/FINDINGS_REGISTER.md`, F-09) found that these tables were created by `CREATE TABLE IF NOT EXISTS` inside module code, not by the migration runner:
- `_local_users`, `_local_auth_meta`, `_local_sessions`, `_local_enrollment`, `_local_login_limits`, `_local_auth_audit` (`selfhost/auth.mjs`)
- `_local_mfa` (`selfhost/mfa.mjs`)
- `_local_sso`, `_local_sso_state` (`selfhost/sso.mjs`)
- `_local_scim_tokens` and index `_local_scim_tokens_hash` (`selfhost/scim.mjs`)

`selfhost/runtime.mjs` also created `_local_auth_meta` lazily. Schema updates could be added in code without a ledger entry, and the schema history did not cover these tables.

## 2. What Changed

- `db/migrations/0.75.0_auth_baseline.sql` (new)
  - Idempotent `CREATE TABLE IF NOT EXISTS` for the 10 auth/security tables and `CREATE INDEX IF NOT EXISTS _local_scim_tokens_hash`.
  - Matches the previous runtime DDL column for column. Existing tables and rows are not rewritten.
- `db/migrations/manifest.json`
  - Lists `0.75.0_auth_baseline.sql` after `0.74.0_ad_compliance_history.sql`.
  - The F-08 runner applies it in one transaction with the ledger row `sql:0.75.0_auth_baseline.sql` and its SHA-256 digest.
- Runtime DDL removed:
  - `selfhost/auth.mjs`, `selfhost/mfa.mjs`, `selfhost/sso.mjs`, `selfhost/scim.mjs`, and `selfhost/runtime.mjs` no longer create auth tables.
  - Startup order is unchanged: `selfhost/server.mjs` and `selfhost/admin.mjs` run `migrate()` before `new LocalAuth(db)`, `SSOStore.init()`, and `SCIMService`.
- Tests:
  - `tests/auth-schema-baseline.test.mjs` (new, added to `selfhost/test.mjs`).
  - `tests/settings-upgrade.test.mjs` now creates the legacy auth tables before the legacy upgrade, because the old release created them at runtime.
  - `selfhost/rate-limit.test.mjs` now runs `migrate()` before seeding its owner account.

## 3. Behaviour Covered by Tests

| Requirement | Test evidence |
|---|---|
| Fresh database | `migrate()` creates all 10 tables and the SCIM index; ledger has the baseline digest; second `migrate()` returns 0 |
| Schema parity | Fresh migration schema equals the old runtime DDL schema for every table and index |
| No runtime DDL | On a database without `migrate()`, constructors create no `_local_` tables and auth/SSO calls fail with `no such table` |
| Existing database upgrade | Legacy database with users, sessions, MFA, SSO, SCIM rows keeps schema, index, and every row; one migration applies; existing login and session still work |
| Older database upgrade | Database with only the first auth tables gets the missing SSO/SCIM tables and index; user rows remain unchanged |
| Auth flow | LocalAuth owner init, login, MFA state, SSO init, and SCIM token list work on migration-created tables |

## 4. Local Verification

Environment: Bun 1.4.2 on Windows; Node, npm, and `node_modules` are absent.

| Command | Result |
|---|---|
| `bun tests/auth-schema-baseline.test.mjs` | PASS — 51 checks, exit 0 |
| `bun tests/migration-gate.test.mjs` | PASS — 107 checks, exit 0 |
| `bun tests/settings-upgrade.test.mjs` | PASS — 17 checks, exit 0 |
| `bun selfhost/accounts.test.mjs` | PASS — 98 checks, exit 0 |
| `bun selfhost/mfa.test.mjs` | PASS — 56 checks, exit 0 |
| `bun selfhost/sso.test.mjs` | PASS — 64 checks, exit 0 |
| `bun selfhost/scim.test.mjs` | PASS — 66 checks, exit 0 |
| `bun selfhost/audit-integrity.test.mjs` | PASS — 21 checks, exit 0 |
| `bun selfhost/full-backup.test.mjs` | PASS — 35 checks, exit 0 |
| `bun tests/audit-initialization.integration.mjs` | PASS — 58 checks, exit 0 |
| `bun tests/audit-key-isolation.test.mjs` | PASS — 20 checks, exit 0 |
| `bun selfhost/rate-limit.test.mjs` | PASS — 38 checks, exit 0 |
| `bun selfhost/services.test.mjs` | PASS — 34 checks, exit 0 |
| `bun selfhost/storage.test.mjs` | Printed PASS, then exit 1 from EBUSY removing its temp folder on Windows/Bun; not recorded as a pass |
| `bun tests/security-policy.integration.mjs` and other bundle-based integration tests | Not run successfully: missing `node_modules` (`zod`, `drizzle-orm` unresolved); not recorded as a pass |
| `git diff --check` | PASS |

Not run locally: `tsc --noEmit`, lint ratchet, production build, Docker build, `selfhost/http.test.mjs`, and GitHub Actions.

## 5. Limitations and Boundaries

- CI has not verified this change yet. Run the workflow and confirm `selfhost/test.mjs` includes `tests/auth-schema-baseline.test.mjs` before marking F-09 `software_verified`.
- This migration covers self-host auth and security tables only. Cloudflare/D1 remains preview-only and has no auth tables in this runtime.
- `_local_objects`, `_local_services_meta`, and audit-integrity tables are outside F-09 scope and were not changed.
- Backup/restore tests confirm the migrated tables work with full backup and restore. Real company data acceptance and Windows ACL checks remain unperformed.
- No F-01/F-04 constraint, foreign key, or JSON validation trigger was added.

## 6. CI Verification

- CI run #987 (commit 95d6ce6, 2026-12-27): coverage suite passed (tsc, lint, consistency, build:docker, docker build, coverage suite, restore drill, import-diff, evidence, coverage threshold all succeeded). tests/auth-schema-baseline.test.mjs (51 checks) ran and passed in the coverage suite. Standalone step 'Run node selfhost/http.test.mjs' failed; this failure also occurred on the original F-09 commit 9f94099 (run #986), indicating it is a pre-existing issue not introduced by F-09 changes.
- F-09 is not marked `software_verified` until selfhost/http.test.mjs passes in CI.

## 7. Next Step

Fix the pre-existing selfhost/http.test.mjs CI failure, then re-verify F-09. After F-09 CI passes, record CI evidence and start the F-01/F-04 staged data-integrity work. Phase B remains **OPEN** and `finalClosure=false`.
