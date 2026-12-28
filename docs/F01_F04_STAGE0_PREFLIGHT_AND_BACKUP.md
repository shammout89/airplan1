# AeroPlan — F-01/F-04 Stage 0: Preflight Tool, Documented Backup, and Restore Drill

| Field | Value |
|---|---|
| Date | 2026-12-28 |
| Stage | **Stage 0 only** — preflight tooling, documented backup rehearsal, restore drill |
| Owner approval | D1–D8 and the F-04 rule catalogue approved by the owner on 2026-12-28 |
| Implementation status | Stage 0 implemented and CI verified (GitHub Actions run 52260469365 / run #993, 2026-12-28, 32/32 steps success; commit `402079f4d7441934f91320d0426e63d2e28a291b`). **No F-01/F-04 migration, table rebuild, constraint, trigger, cleanup, or data rewrite was started.** |
| Supported production target | Self-host Docker, Node 24, SQLite. D1 is preview/development only. PostgreSQL is a schema-parity candidate only. |
| Phase B | **OPEN** |
| `finalClosure` | `false` |
| Branch | `feat/f01-f04-stage0` (created from `docs/f01-f04-analysis`, commit `bfd23c3`) |

Related documents: `docs/F01_F04_STAGED_IMPLEMENTATION_PLAN.md`, `docs/F01_DATA_INTEGRITY_ASSESSMENT.md`, `docs/F04_JSON_INTEGRITY_ASSESSMENT.md`.

## 1. What Was Implemented in Stage 0

- `scripts/f01-f04-preflight.mjs` — a read-only preflight tool for F-01 relationship integrity and F-04 JSON/domain-data integrity.
  - Opens the database with `readOnly=true` and runs only `SELECT` queries. It does not write to the database file.
  - Prints a **redacted** report: only check IDs, descriptions, row counts, and summary totals. Row IDs, JSON values, user identities, and data samples are not printed.
  - Exits `0` when there are no blocking findings, `1` when a blocking check finds rows, and `2` on usage or runtime errors.
  - Supports `--db <path>`, `--json`, and `--help`.
  - `package.json` script: `npm run preflight:f01-f04 -- --db <path>`.
- `tests/f01-f04-preflight.test.mjs` — synthetic tests added to `selfhost/test.mjs` coverage suite:
  - clean synthetic migrated database passes;
  - preflight leaves the database file byte-identical (SHA-256 before = after);
  - orphan, invalid JSON, required-field, enum, and JSON-reference violations are detected;
  - blank optional `evidenceVersionId` is a warning only;
  - report is redacted;
  - CLI exit codes are 0, 1, and 2 as designed.
- **No production data, migration files, Drizzle schema, manifest, triggers, or application code were changed.** The changes in this stage are the preflight tool, its test, the npm script entry, and documentation/progress records.

### 1.1 Preflight checks (61 total)

| Group | Count | Blocking? | Content |
|---|---:|---|---|
| F-01 relationship integrity | 27 | Yes | Workspace/membership links, all workspace-scoped tables, task/aircraft/program/certificate, component installation, document-version families, flights/accomplishments/counters, polymorphic correction/approval/effective targets, settings history, ingest/alert/restore links |
| F-04 JSON root validity | 12 | Yes | Valid JSON object root for every `data` column |
| F-04 required fields and enums | 7 | Yes | Task aircraft/name/status, aircraft name/fleet status/profile status, planning component identity |
| F-04 JSON reference integrity | 14 | Yes | Evidence versions (single and array), compliance directive/aircraft/component/history, lease aircraft/contract/attachments, document active version and active links, acceptance evidence snapshot, incident/notification links |
| F-04 accepted legacy shape | 1 | No (warning) | Optional blank `evidenceVersionId` remains accepted |

The `document_versions_parent` check accepts all document-version families created by the application code: library documents, directives, lease contracts, correction evidence, aircraft certificate records/composite IDs, aircraft opening-balance documents (`<aircraftId>|opening_balance`), record attachments, and component release documents (`component|<componentId>`). This is wider than the initial example query in the analysis report; see the addendum in `docs/F01_DATA_INTEGRITY_ASSESSMENT.md`.

## 2. Local Verification Executed

Environment: Bun 1.4.2 on Windows. Node/Docker are not available in this local environment; CI will run Node 24 and Docker checks.

| Command | Result |
|---|---|
| `bun tests/f01-f04-preflight.test.mjs` | PASS — 105 checks, exit 0 |
| `bun scripts/f01-f04-preflight.mjs --db <temp copy of data/aeroplan.sqlite> --json` | PASS — 61 checks, 60 passed, **0 blocking findings**, 1 warning (optional blank `evidenceVersionId`), exit 0 |
| `bun scripts/f01-f04-preflight.mjs --db <restored copy>/aeroplan.sqlite --json` | PASS — same result: 0 blocking findings, 1 warning |
| `bun scripts/restore-drill.mjs` | PASS — `ok=true`, encrypted capture, verify, isolated restore, compare, objects (see §2.2) |
| `bun selfhost/full-backup.test.mjs` | PASS — 35 checks |
| `bun tests/migration-gate.test.mjs` | PASS — 107 checks |
| `bun tests/pg-schema.test.mjs` | PASS — 14 checks |
| `bun scripts/check-consistency.mjs` | PASS — release 0.72.0 consistent, CSP identical, LICENSE proprietary |
| `git diff --check` | PASS |

Limitations of this verification: the local database is a small development sample, not production or real company data. It has 23 migrations recorded (pre-F-09 ledger) and was not migrated or modified. The preflight command was run on a temporary copy only. No browser, PostgreSQL runtime, D1 preview, or production acceptance check was run.

### 2.0 CI verification

- GitHub Actions run **#993** (run id `52260469365`, workflow "Docker build and persistence checks", branch `feat/f01-f04-stage0`, commit `402079f4d7441934f91320d0426e63d2e28a291b`): **conclusion success**, created 2026-12-28T08:52:11Z, completed 2026-12-28T08:56:25Z. One job (`docker`), **32/32 steps success**, including `Run coverage suite` (which runs `selfhost/test.mjs` and now includes `tests/f01-f04-preflight.test.mjs`, 105 checks, and exits non-zero on failure), `npm run build:docker`, and Docker build/HTTP checks. Run URL: https://github.com/shammout89/airplan1/actions/runs/52260469365
- Stage 0 is recorded as `software_verified` on the feature branch. Phase B remains OPEN and `finalClosure=false`; the branch is not merged into `main`.

### 2.1 Read-only preflight result on the local development sample

- Database copy: `data/aeroplan.sqlite` (local development sample, 23 migrations recorded, source file SHA-256 `ddacffe7fabf9ef2913bebddfa0e83d724d3e6d02cb4440c7d8694f4174eb83b`, unchanged before and after Stage 0 work).
- Result: `ok: true`, 61 checks, 60 passed, 0 blocking findings (0 rows), 1 warning (1 row: optional blank `evidenceVersionId`).
- The temporary copy was deleted after the check.

### 2.2 Documented encrypted backup and restore rehearsal (disposable local copy)

This rehearsal used the existing full-backup CLI on a temporary copy of the local development data directory, with a temporary encryption key. The source `data/` directory and the database were not modified. The archive, key, and restored target were in the system temp folder and were removed after the results were recorded.

| Item | Value |
|---|---|
| Backup format | `AeroPlan-full-v1` (AES-256-GCM + gzip) |
| Receipt format / status | `AeroPlan-backup-receipt-v1` / `verified` |
| Receipt id | `e3fc0692-713c-4ecf-aad2-ff42fefe8aa2` |
| Archive name | `AeroPlan-2026-12-28T08-47-47-408Z-e3fc0692-713c-4ecf-aad2-ff42fefe8aa2.apbackup` |
| Created / verified | 2026-12-28T08:47:47.408Z / 2026-12-28T08:47:48.072Z |
| Release / key id | 0.72.0 / `64a46b86cc2d60a3` |
| Archive bytes | 65,809 |
| Archive SHA-256 | `59722564d41f109536d432a42fdb6547d43b8f73d6a567e5c194d196a6e689fa` |
| Verification | `verifyFullBackup` passed: database `ok`, 40 table counts, 5 accounts, 0 objects, 4 files; digest matched the capture receipt |
| Restore | `restoreFullBackup` into a new empty temp target: `sessionsRevoked=true`, `writeMode=maintenance`, 5 accounts, 4 files, 0 objects |
| Comparison | Only `_local_sessions` changed (1 → 0, expected session revocation on restore). All other table counts equal (307 → 306 rows total). |
| Post-restore preflight | `ok=true`, 0 blocking findings, 1 warning (same as source copy) |

Independent automated restore drill (`bun scripts/restore-drill.mjs`):

- `ok: true`, format `AeroPlan-restore-drill-v1`, completed 2026-12-28T08:48:03.955Z.
- Archive: 33,268 bytes; SHA-256 `bb49cb2109d82982c884f1aef662e5275edc77209228049dcbefe5bab86d82eb`.
- Steps: seed (1 account, 1 session), encrypted capture (`verified`), verify (1 account, 1 object, 38 table counts), isolated restore (`writeMode=maintenance`), compare (account count matched, sessions revoked, live sessions = 0), objects (1 file).
- The drill uses its own disposable root and cleans it up.

**Note:** the temporary local rehearsal archive is not a production backup and was intentionally deleted. Before any migration stage, the owner/operator must capture and retain a fresh production backup outside the project and record its own receipt digest, as described in §3.

## 3. Required Production Procedure Before the First Migration Stage

These steps were **not** run on production data in Stage 0. Run them before F-01 Stage A and before every later schema stage:

1. Follow the owner's maintenance/write-stop procedure if required.
2. Capture a full encrypted backup to an external destination with the existing `FullBackupManager` or `selfhost/full-backup-cli.mjs capture`, keeping the encryption key separate from the data and archive. Record the receipt id, archive size, and `archiveSha256`; keep the pre-migration backup immutable.
3. Verify the archive with `verifyFullBackup` / `selfhost/full-backup-cli.mjs verify`.
4. Restore the archive into a new empty disposable target (`restoreFullBackup` / CLI `restore`) and run `npm run drill:restore`; confirm database integrity, object/files, account counts, session revocation, and maintenance write gate.
5. Run the read-only preflight on a copy of the production database:
   `node scripts/f01-f04-preflight.mjs --db <copy-of-production.sqlite> --json`
   A migration stage must not start with blocking findings unless the owner records a written waiver per class.
6. Record all evidence in the progress files. Never run a restore test against production data.

## 4. Limitations and Boundaries

- Stage 0 tooling and rehearsals only. No F-01/F-04 migration, table rebuild, constraint, trigger, cleanup, backfill, or application source change started or completed.
- Local verification used Bun 1.4.2 on Windows and a development sample copy. CI run #993 passed on the feature branch (32/32 steps), so Stage 0 is recorded as `software_verified`; the branch is not merged into `main`.
- The preflight checks are Stage 0 validation of existing data against the approved rule catalogue; they do not enforce validation on future writes. Enforcement is in the later F-01/F-04 migration stages.
- Legacy shapes approved under D4 remain accepted: extra JSON keys, blank optional strings, legacy `aircraft_certificate` in `records` vs `extension_items`, and `records` vs `planning_items` component storage.
- PostgreSQL is a schema-parity candidate only; D1 is preview-only.
- Phase B remains **OPEN** and `finalClosure=false`.

## 5. Next Step

1. Stage 0 is committed, pushed, and CI verified on `feat/f01-f04-stage0` (run #993, 32/32 steps). The branch is not merged; merge is not requested.
2. After the owner authorizes starting the first migration stage, implement **F-01 Stage A** (`0.76.0` core foreign keys) in a new migration file after a fresh production preflight and verified backup. Do not edit applied migration files. No migration starts automatically from Stage 0.
