# AeroPlan — F-08 Migration Runner Gate

| Field | Value |
|---|---|
| Date | 2026-12-27 |
| Scope | F-08 migration runner and metadata gate from the F-01/F-04/F-09 plan |
| Status | Implemented and locally tested; CI verification pending |
| Phase B | **OPEN** |
| `finalClosure` | `false` |
| F-01/F-04 constraints or triggers | Not started; blocked until this gate passes acceptance |
| F-09 auth-table migration | Not started |

## 1. Why This Gate Exists

The Phase 1 database audit (`docs/phase1-audit/FINDINGS_REGISTER.md`, F-08) found:
- `drizzle/meta/_journal.json` listed only migrations `0000`–`0008` while 21 SQL files existed.
- `applySqlMigrations()` used pattern matching and accepted only pieces containing exactly one `CREATE TRIGGER`. Other statements were silently skipped.
- A changed checksum for `db/migrations` files was re-applied with `INSERT OR REPLACE`, not rejected.
- The worker/D1 path has no SQL trigger migration runner.

F-01 and F-04 depend on a migration runner that cannot silently skip statements or accept changed applied files. This gate fixes that dependency for the supported self-host runtime.

## 2. What Changed

- `selfhost/migrate.mjs`
  - Loads Drizzle migrations in numeric order.
  - Loads SQL schema-object migrations from the explicit ordered list in `db/migrations/manifest.json`.
  - Verifies every existing ledger row before applying anything: unknown applied migration, changed SHA-256 digest, and per-source order gaps fail closed.
  - Validates each migration file before execution. Transaction control and connection statements such as `BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`, `VACUUM`, `ATTACH`, `DETACH`, and `PRAGMA` are rejected inside migration files.
  - Executes each migration with all its statements inside one database transaction, then inserts its ledger row in the same transaction. A failed statement rolls back both schema changes and the ledger row.
  - Keeps the existing `_local_migrations` keys (`<file>` for Drizzle, `sql:<file>` for SQL) and SHA-256 calculation. The legacy trigger files are unchanged, so existing checksums stay valid.
- `db/migrations/manifest.json`
  - Lists `0.73.0_triggers.sql` and `0.74.0_ad_compliance_history.sql` in order.
  - An unlisted SQL file, a listed missing file, a duplicate entry, invalid JSON, or decreasing version order fails before any migration runs.
- `drizzle/meta/_journal.json`
  - Now lists entries `0000`–`0020` to match the 21 migration files.
- `drizzle/meta/README.md`
  - Records that snapshot files exist only for `0000`–`0008` and that `drizzle-kit generate` must not be used until a fresh snapshot baseline is built. New migrations must be added as new files; applied files must not be edited.
- `tests/migration-gate.test.mjs`
  - Added to the `selfhost/test.mjs` coverage list.

No F-01 or F-04 constraint, trigger, foreign key, or JSON validation rule was added. No F-09 auth table was moved into migrations.

## 3. Gate Behaviour Covered by Tests

| Requirement | Test evidence |
|---|---|
| Non-trigger SQL is no longer skipped | Temp migration creates a table, inserts a row, creates a trigger, and the test reads the row and confirms the trigger blocks delete |
| Atomic rollback | A migration that creates a table then references a missing table leaves no table and no ledger row |
| Checksum fail-closed | Changed Drizzle and SQL files fail before pending migrations run |
| Manifest registration | Unlisted file, missing listed file, missing manifest, and wrong order all fail |
| Unknown or out-of-order ledger | Inserted unknown ledger row and deleted earlier ledger row both fail |
| Transaction/connection control | A migration containing `COMMIT` is rejected before its `CREATE TABLE` runs |
| Schema drift | Every declared table, index, and trigger in the current repository exists after `migrate()` |
| Metadata alignment | Drizzle journal tags equal the sorted migration files and journal indexes are contiguous |
| Idempotency | Second `migrate()` and `applySqlMigrations()` return 0 applied migrations |

## 4. Local Verification

Environment: Bun 1.4.2 on Windows; Node, npm, and `node_modules` are absent.

| Command | Result |
|---|---|
| `bun tests/migration-gate.test.mjs` | PASS — 107 checks, exit 0 |
| `bun tests/settings-upgrade.test.mjs` | PASS — 17 checks, exit 0 |
| `bun tests/record-indexes.test.mjs` | PASS — 17 checks, exit 0 |
| `bun tests/pg-schema.test.mjs` | PASS — 14 checks, exit 0 |
| `bun selfhost/accounts.test.mjs` | PASS — 98 checks, exit 0 |
| `bun selfhost/storage.test.mjs` | Printed PASS, then exit 1 from EBUSY removing its temp folder on Windows/Bun; not recorded as a pass |
| `bun tests/components-registry.integration.mjs` | Not run successfully: missing `node_modules` (`drizzle-orm`, `zod` unresolved); not recorded as a pass |
| `git diff --check` | PASS |

Not run locally: `tsc --noEmit`, lint ratchet, production build, Docker build, `selfhost/http.test.mjs`, and GitHub Actions.

## 5. Limitations and Boundaries

- CI has not verified this gate yet. Do not mark the gate fully passed until CI runs `selfhost/test.mjs` with the new test and the build/HTTP checks.
- The Cloudflare/D1 path still has no migration runner for `db/migrations` triggers. Under `docs/DEPLOYMENT_TRUST_DECISION.md`, D1 remains preview/development only and is not a supported production target. No D1 guarantee is claimed.
- `drizzle/meta` snapshots stop at `0008`. The journal is aligned to prevent drift, but Drizzle Kit generation remains unsafe until a snapshot baseline is rebuilt. Treat migrations as manual until then.
- The gate covers migration mechanics only. Legacy orphan data checks and approval of F-01/F-04 schema changes remain in the next work packages.

## 6. Next Step

Run CI on this change and confirm the new migration-gate test passes in the coverage suite. After that, the next work package from the agreed plan is F-09 (idempotent self-host-only auth-table baseline migration), followed by F-01/F-04 staged data-integrity changes. Phase B remains **OPEN** and `finalClosure=false`.
