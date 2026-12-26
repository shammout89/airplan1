# AeroPlan — Audit Integrity Initialization Security & Architecture Investigation (Read-Only)

**Scope note:** No source, config, test, migration, doc, or Git state was changed during the investigation. No database initialization was executed against any real installation. All code references below were read at the inspected commit. This report is an investigation report only; it is not an implementation report.

---

## 1. Executive Summary

**Verdict: CONFIRMED ISSUE — REMEDIATION DESIGN REQUIRED** (limited to an auditability gap on the fresh-install path; *not* a proven exploit against the running HTTP server).

The reported concern is **partly correct and partly incorrect**:

- **Correct:** `_local_audit_chain`, the `audit_%` triggers and the seal function are created only at runtime by `selfhost/audit-integrity.mjs`. They are absent from `drizzle/` and `db/migrations/`. The fresh setup command `node selfhost/admin.mjs init` runs `migrate()` and writes an `initialize-owner` row into `_local_auth_audit` **without** constructing `AuditIntegrity`. At that point the audit tables have **no append-only triggers, no chain, no signature, no anchor file**.
- **Incorrect (as a runtime bypass):** The HTTP server does **not** accept requests before `AuditIntegrity` is ready. `startServer()` constructs/verifies it at `selfhost/server.mjs:178`, and only calls `server.listen()` later at `:398`. Background jobs start at `:401–406`, after init. A failure at `:178` rejects startup. `LocalDatabase` also auto-attaches and verifies the existing chain on open (`selfhost/storage.mjs:42`).
- **Verified gap:** In the window between `admin.mjs init` and the first server start, the owner-initialization audit row can be **altered or deleted with no later detection**. Initialization backfills whatever rows exist into the new chain and signs them. An isolated probe confirmed that a row edited to `PRE-INIT-TAMPER` before initialization was later backfilled and reported **valid**.
- **Secondary availability risk (fail-closed by design):** A crash after the `initialize()` COMMIT but before the anchor file write leaves a non-empty chain with no anchor. On reopen, startup throws (`مرساة سجل التدقيق مفقودة أو غير صالحة`) — verified by probe. This is secure-by-failure but blocks startup until manual recovery.

Severity is bounded: exploiting the window requires write access to the data volume or database file. The gap is that the signed audit chain cannot detect such pre-initialization tampering or deletion.

---

## 2. Repository and Git Evidence

| Item | Value |
|---|---|
| Repository | `https://github.com/shammout89/airplan1` (`origin`) |
| Branch | `main` (tracks `origin/main`) |
| Inspected HEAD (investigation) | `f9bb93a15647bcfbcc71e38a33d648c156b7e53a` ("docs: add complete Phase B owner review evidence report") |
| Parent | `ab287eb` |
| Working tree | Clean (`git status --porcelain=v1` printed nothing before and after the investigation) |
| Phase B state | Still OPEN; this investigation did not touch status, `finalClosure`, docs, or branches |

No branches, resets, stashes, commits, pulls or pushes were performed during the investigation. Temporary probe files were created only in the OS temp folder and deleted.

---

## 3. AuditIntegrity Architecture

**Construction** — `selfhost/audit-integrity.mjs`:

- `sources` = `audit` and `_local_auth_audit` (`:3`).
- `AuditIntegrity.exists()` checks `sqlite_schema` for table `_local_audit_chain` (`:25`).
- Constructor (`:27–29`): reads `existed`; throws `سلسلة التدقيق غير مهيأة` if the table is missing and `initialize` is not `true`; loads/creates the Ed25519 key (`key()`, `:12`); registers `aeroplan_audit_seal` (`:28`); calls `initialize()` only if the table did not exist (`:29`); then runs `verifyAuditDirectory()` immediately (`:29`).

**Structure creation** — `initialize()` (`:31–45`), synchronous, wrapped in `BEGIN IMMEDIATE` / `COMMIT` with rollback on error (`:45`):

1. `CREATE TABLE _local_audit_chain(...)` (`:32`).
2. Backfill: reads **all existing rows** from `audit` and `_local_auth_audit`, sorts by `created`, computes hash chain from previous hash, signs each with Ed25519, inserts (`:33–34`).
3. Per source, creates `audit_seal_<src>` AFTER INSERT (seals using `aeroplan_audit_seal` and the current max seq/hash) plus `audit_no_update_<src>` / `audit_no_delete_<src>` (`:35–42`).
4. Creates `audit_chain_no_update` / `audit_chain_no_delete` on `_local_audit_chain` (`:44`).
5. After COMMIT, writes `audit.anchor.json` atomically (`:44`, `:46`).

**Runtime hooks** — `selfhost/storage.mjs`:

- `sqliteAuditPort()` (`:21`) provides the DB port and registers `aeroplan_audit_seal` as a deterministic SQLite UDF.
- `LocalDatabase` constructor (`:42`): **if `_local_audit_chain` already exists, it constructs `AuditIntegrity` (without `initialize`) immediately** — this verifies chain, key, anchor, counts and throws on any mismatch.
- Every non-transactional `run`, `transaction`, `batch`, `exec` calls `checkpoint()` before/after commits (`:26`, `:47`, `:62–64`). `checkpoint()` (`audit-integrity.mjs:47`) verifies anchor and any new rows, then advances the anchor. If writing the anchor fails, the database commit is kept and `lastError` is set (`storage.mjs:62`); `/readyz` then returns 503 (`server.mjs:236`).

**Startup wiring** — `selfhost/server.mjs`:

- `localRuntime()` creates `LocalDatabase` (`:172`, `runtime.mjs:3–4`) → auto-attach on existing DB.
- `await migrate(...)` (`:175`), backup manager init (`:176`), `LocalAuth` (`:177`), `bootstrapWorkspace` then `db.auditIntegrity || new AuditIntegrity(db,{initialize:true})` (`:178`).
- `ensureInstallationId()` (`:184`), SSO init, etc., then Vinext listener, then `server.listen()` (`:398`).
- Background jobs (`backups.start()`, `services.start()`, webhook timer, AD feed tick) start after listen (`:401–406`).

**Summary answers:**

| Question | Answer |
|---|---|
| Sync or async? | `AuditIntegrity` (construct, initialize, verify, checkpoint) is fully **synchronous**. `migrate()`/startup are async and awaited around it. |
| Awaited before dependent operations? | In `startServer()`, yes: construction at `:178` completes before `listen()` (`:398`). In `admin.mjs`, `AuditIntegrity` is never constructed on a fresh DB. |
| Failure stops startup? | Yes. No local catch around `:178`; `startServer()` rejects before `listen()`. `LocalDatabase` throws on open if an existing chain fails verification. |
| Chain validated before new writes? | Yes on existing DBs: constructor verifies at open (`:29`); `checkpoint()` validates added rows after each write and `/api/local-audit` and `/auth/audit` re-verify (`server.mjs:261,308`). |
| Writes possible before init? | Yes — only through `selfhost/admin.mjs` (or any direct DB writer) on a database that has **no** chain table yet. Not through the HTTP server. |
| Alternative paths? | `selfhost/admin.mjs` (`init`, `reset-owner`), tests, and maintenance scripts (`scripts/restore-drill.mjs`, `scripts/perf-budget.mjs`, `selfhost/seed-sample-data.mjs`) use `LocalDatabase` directly. On an existing chain DB they are still fail-closed because of `storage.mjs:42`. On a fresh DB there is nothing to attach. |

---

## 4. Fresh Database Initialization Sequence

Command: `docker compose run --rm app node selfhost/admin.mjs init` (overrides the image `CMD` in `Dockerfile:34`; the data volume is writable, root FS read-only, per `compose.yaml`). Traced from source, not run:

| # | Operation | Code | Writes DB? | AuditIntegrity needed? |
|---|---|---|---|---|
| 1 | `localRuntime()` → `new LocalDatabase(aeroplan.sqlite)`; mkdir data dir; open SQLite, PRAGMAs, chmod | `admin.mjs:21`, `runtime.mjs:3`, `storage.mjs:42` | No (file only) | `exists()` returns false → no attach, no error |
| 2 | `new LocalAuth(db)` creates `_local_users`, `_local_auth_meta`, `_local_sessions`, `_local_enrollment`, `_local_login_limits`, `_local_auth_audit` with `IF NOT EXISTS` | `admin.mjs:21`, `auth.mjs:18–24` | Yes (DDL) | No |
| 3 | `await migrate(db)`: creates `_local_migrations`; applies `drizzle/*.sql` in order (creates `audit`, `records`, …); applies `db/migrations/*.sql` SQL triggers | `admin.mjs:22`, `migrate.mjs:146,151` | Yes | No |
| 4 | `init`: `auth.owner()` read → returns none | `admin.mjs:23` | No | No |
| 5 | Collect email/name/password (env or TTY) | `admin.mjs:26–35` | No | No |
| 6 | `auth.initializeOwner(...)` in a transaction: hash password, insert `_local_users`, insert `_local_auth_meta('owner_id')`, **insert `_local_auth_audit` row `initialize-owner`** | `admin.mjs:40`, `auth.mjs:29,32` | **Yes — audit row written with no trigger, no chain** | **Not constructed** |
| 7 | `bootstrapWorkspace(db, owner)`: insert `workspaces`, `members`, seed airports, directive authorities, approval policies | `admin.mjs:40`, `migrate.mjs:152` | Yes (`extension_items`, `settings_versions`, …) — none are audit sources | No |
| 8 | Log success; `finally db.close()` | `admin.mjs:41,43` | No | No — no anchor written |

Result state after step 8: owner exists, workspace bootstrapped, **1 unsigned row in `_local_auth_audit`, 0 rows in `_local_audit_chain` (table absent), 0 `audit_%` triggers, no `audit-signing.key`, no `audit.anchor.json`**. Verified by probe (A_before: `triggerCount: 0, chainTable: false, authAuditRows: 1, auditIntegrityAttached: false`).

`reset-owner` (`admin.mjs:42`) follows the same open → migrate path and writes a `console-owner-password-recovery` auth audit row via `auth.recoverOwner` (`auth.mjs:116`). On a normal DB the chain exists and `LocalDatabase` auto-attaches, so the trigger signs it. On a DB created by `init` whose server never started, the chain is still absent and the same gap applies.

First server start then: `migrate` (no-op) → `bootstrapWorkspace` (already done) → `new AuditIntegrity(db,{initialize:true})` creates the key, chain table, backfills legacy rows (including `initialize-owner`), creates 8 triggers, verifies, writes anchor. Probe A_afterInit: `valid: true, events: 1, triggerCount: 8`.

---

## 5. Existing Database Startup Sequence

1. `server.mjs:172` → `localRuntime()` → `new LocalDatabase` (`storage.mjs:42`). Chain table exists → `new AuditIntegrity(this)` with `initialize=false`: loads key (`:12`), registers seal, runs `verifyAuditDirectory` (`:29`) — checks sequence continuity, previous-hash linkage, key id, hashes, Ed25519 signatures, payload equality with source row, total count equals chain length, and the anchor file (`schemaHash`, truncation, last hash) (`audit-integrity.mjs:16–21`). Any mismatch throws; the constructor throws; the process does not start (fail closed).
2. `migrate()` (`server.mjs:175`) — awaited. No audit DDL there.
3. `FullBackupManager.initialize()` (`:176`) — writes policy/state files only.
4. `LocalAuth` (`:177`), `bootstrapWorkspace` (`:178`).
5. `db.auditIntegrity || new AuditIntegrity(db,{initialize:true})` (`:178`) — first-run/upgrade creation only. If it throws, `startServer()` rejects.
6. `ensureInstallationId`, SSO init, etc., then Vinext listener, then `server.listen()` (`:398`).
7. `backups.start()`, `services.start()`, webhook timer, AD feed tick (`:401–406`) — all after initialization.

Answers:

- **Init always occurs?** Yes on the server path (auto-attach if table exists, create if not).
- **Waits for init?** Yes; all above is awaited/synchronous before `listen()`.
- **Requests before init?** No listener exists before `:398`.
- **Background jobs before init?** No; timers start at `:401–406`. The webhook POST path itself is also behind the HTTP listener.
- **Partial state on failure?** If `migrate`/`bootstrap` commit before `:178` fails, the DB has workspaces/tables but no audit chain; no audit-source rows are created by those steps on a fresh DB. Next start retries `initialize()`. If an existing chain fails verification, nothing further runs (fail closed). If a file write in step 3 (`FullBackupManager`) occurs, only backup policy files are affected.

---

## 6. Security and Auditability Findings

| Finding | Classification | Evidence | Impact | Confidence |
|---|---|---|---|---|
| F1. Fresh `admin.mjs init` writes the `initialize-owner` audit row before `AuditIntegrity` exists; no triggers, no chain, no anchor | **VERIFIED AUDITABILITY GAP** | `admin.mjs:21–22,40`; `auth.mjs:24,29,32`; `audit-integrity.mjs:25,27–29`; probe A_before (`triggerCount 0`, `chainTable false`, `authAuditRows 1`); migration search shows no `_local_audit_chain`/`audit_*` triggers in `drizzle/` or `db/migrations/` (`0.73.0_triggers.sql:103–106` explicitly defers to runtime) | The first audit event of a new installation is unprotected until first server start | High (source + executed probe) |
| F2. Tampering with that pre-init audit row before first start becomes "valid" after initialization | **VERIFIED AUDITABILITY GAP** | `audit-integrity.mjs:33–34` backfills whatever rows exist then signs them; probe changed `initialize-owner` to `PRE-INIT-TAMPER`, then `AuditIntegrity(initialize:true)` → `valid: true`, signed payload contains `PRE-INIT-TAMPER` | Undetected alteration of the owner-init audit event in the window | High (executed probe) |
| F3. Deletion of audit rows before first start is likewise undetectable | **VERIFIED AUDITABILITY GAP** (from source; deletion variant not separately executed) | `initialize()` builds the chain only from surviving rows and writes anchor from it (`:33–34,44`); `verifyAuditDirectory` checks count against surviving rows (`:19–20`) | Pre-init audit rows can be removed with no trace | High (source logic) |
| F4. A crash after `initialize()` COMMIT but before `writeAnchor()` leaves a chain without anchor; next open fails closed | **POTENTIAL RISK — NOT PROVEN** for real crash; **VERIFIED** as behavior when anchor is absent | `audit-integrity.mjs:44,45,16`; probe B: after deleting `audit.anchor.json`, `new LocalDatabase()` throws `مرساة سجل التدقيق مفقودة أو غير صالحة` | Availability/recovery: server refuses to start; needs manual anchor recovery; no silent bypass | High for behavior; crash timing inferred |
| F5. Missing signing key with chain present | **VERIFIED** behavior (probe C) | `audit-integrity.mjs:12,27`; probe C threw `مفتاح توقيع التدقيق غير متاح` | Fail closed | High |
| F6. HTTP server accepts writes before audit init | **NOT APPLICABLE** | `server.mjs:178` before `:398`; no catch | No runtime window in the server process | High (source) |
| F7. Init failure allows partially working server | **NOT APPLICABLE** | `new AuditIntegrity` at `:178` has no local catch; `startServer()` rejects before `listen()` | Server does not listen | High (source; not executed with induced failure) |
| F8. Chain table missing while the server runs | **NOT APPLICABLE** as normal path; if dropped externally | `storage.mjs:42`; triggers require `_local_audit_chain` (`:35–42`); `verify()` fails | Writes fail via trigger or checks fail; fail closed | Medium (inferred) |
| F9. Two processes initialize a fresh DB at the same time | **POTENTIAL RISK — NOT PROVEN** | Both see `existed=false`; `BEGIN IMMEDIATE` serializes; second hits `CREATE TABLE _local_audit_chain` without `IF NOT EXISTS` (`:32`) → error, rollback, throws; key file race handled with `wx`/`EEXIST` (`:12`) | One process fails closed; no corruption expected | Medium (source only) |
| F10. Concurrent appends | **POTENTIAL RISK — NOT PROVEN** (no concurrency test found) | Triggers compute `max(seq)+1` inside the writing transaction (`:36–40`); SQLite serializes writers; `UNIQUE(source,source_id)`; `checkpoint()` re-verifies added rows (`:47`); anchor rename is atomic (`:46`) | Expected safe under SQLite locking; not tested here | Medium (source only) |
| F11. `schemaHash` anchor check detects trigger/source-table DDL changes | **VERIFIED** (test passed) | `audit-integrity.mjs:13,16`; `audit-integrity.test.mjs` (schema tampering case) | Tampering with guards is detected on verify | High |
| F12. Existing DB opened by `admin.mjs` is also fail-closed | **NOT APPLICABLE as gap** | `storage.mjs:42` auto-attaches when chain exists; throws on invalid chain/key/anchor | `reset-owner` cannot run on a tampered DB | High (source) |
| F13. Reopen after init attaches integrity automatically | **VERIFIED** | probe A_reopen: `auditIntegrityAttached: true, valid: true` | Normal later opens are verified | High |

**Separation of evidence:** F1–F3, F5, F11, F13 are verified by source and executed probes/tests. F4/F9/F10 are source-based risks; no crash or concurrency experiment was run. F7/F8 are source-based; no induced startup failure was run (would require a server launch; out of scope).

---

## 7. Database and Migration Assessment

**What the schema contains:**

- `drizzle/0000_empty_apocalypse.sql:1–7` creates `audit`. `_local_auth_audit` is created by `LocalAuth` at runtime (`auth.mjs:24`), not by Drizzle or `db/migrations/`. The same holds for `_local_users`, `_local_sessions`, etc. — the local self-host layer is generally runtime-managed.
- `drizzle/` (21 SQL files) and `db/migrations/` (`0.73.0_triggers.sql`, `0.74.0_ad_compliance_history.sql`) contain **no** `_local_audit_chain` table, **no** `audit_%` triggers, and no `aeroplan_audit_seal` function.
- `db/migrations/0.73.0_triggers.sql:103–106` states the append-only guard lives in `selfhost/audit-integrity.mjs` and is intentionally not duplicated.
- `selfhost/migrate.mjs:146` applies `drizzle/*.sql` tracked in `_local_migrations` with digest checks; `applySqlMigrations()` (`:151`) applies `db/migrations/*.sql` (only statements with exactly one `CREATE TRIGGER` are executed). `migrate()` alone never creates audit integrity objects.
- `drizzle/pg/0001_initial.sql:6` contains a PostgreSQL `audit` table; the chain/trigger equivalent is not implemented (comments at `audit-integrity.mjs:9–11`; `CHANGELOG.md:261`).

**Intent:** Runtime management is **intentional, not accidental**. It is coupled to the Ed25519 key generation, the seal UDF, and the anchor file — things SQL migration files cannot fully own. The design fail-closes on existing DBs.

**Implications:**

| Area | Assessment |
|---|---|
| Fresh installation | Works through the server path; the gap exists only between `admin.mjs init` and first server start (no chain, no triggers). Any tool that runs `migrate()` only gets a DB with no audit protection. |
| Existing installations | Safe/fail-closed: chain auto-attaches and verifies on open (`storage.mjs:42`). Upgrades from pre-chain DBs backfill at first server start. |
| Database restoration | `restoreFullBackup` validates the archive including the chain when present (`full-backup.mjs:40`); restored DB includes `audit-signing.key` and `audit.anchor.json` (`full-backup.mjs:46`); login/session revocation occurs after validation. Restore puts workspaces in maintenance mode and the server re-verifies on open. |
| Disaster recovery | Requires the signing key and anchor file to survive. `validateFullDirectory` treats a missing or mismatched key/anchor as fatal (`full-backup.mjs:40`). Copies of a pre-server DB have no chain at all. |
| Reproducible deployments | Schema created by `migrate()` is reproducible, but the audit protection (chain table, triggers, key) depends on the first server start, so a migrated-only DB is not equivalent to an initialized installation. |
| Schema consistency | `schemaHash` only covers `audit_%` triggers and the three tables (`audit-integrity.mjs:13`); other DDL is not anchored. Runtime DDL is invisible to `_local_migrations` and the digest ledger. |

---

## 8. Test Coverage Assessment

| Test file | Test / checks | Verifies | Does not verify | Type | Executed? |
|---|---|---|---|---|---|
| `selfhost/audit-integrity.test.mjs` | Single script, 21 checks | Fresh `migrate` → `initializeOwner` → `bootstrapWorkspace` → `AuditIntegrity(initialize:true)`; chain valid; `UPDATE`/`DELETE` on `audit` rejected; transaction rollback leaves no chain row; login appends signed event; export verifies; truncated/tampered/untrusted-key export rejected; anchor-write failure keeps commit and sets `lastError`, then recovers; dropping trigger + tamper detected; full backup/restore preserves chain and key; restart re-verifies; tail truncation detected | Pre-init writes/tamper/delete before integrity exists; missing chain at startup; missing anchor/key at startup; concurrent init; concurrent appends | Automated (listed in `selfhost/test.mjs`) | **PASSED** — `node selfhost/audit-integrity.test.mjs` → "21 signed audit checks passed…", exit 0 (stderr has one expected log line from the synthetic anchor-failure case) |
| `selfhost/storage.test.mjs` | Storage adapter | `migrate` idempotence, migration checksum, transactions, owner bootstrap, sessions, restart | Audit chain behavior | Automated | NOT RUN |
| `selfhost/http.test.mjs` | End-to-end HTTP, 306 checks per CHANGELOG | Fresh DB owner init (equivalent to `admin.mjs` init, lines 71–78) then server start; `/api/local-audit`, `/auth/audit`, export verification (`:370`); permission 403 | Explicit `admin.mjs` invocation; pre-init tamper window; init failure | Manual/Docker (documented in CHANGELOG; Linux container only) | NOT RUN |
| `selfhost/accounts.test.mjs` | `:23,33`, deployment regression `:90–100` | Restored chain/key; fresh owner without bootstrap blocked until bootstrap | Audit init ordering; pre-init protection | Automated | NOT RUN |
| `selfhost/settings-upgrade.test.mjs` | `:7–9` | Owner/MFA/audit events and `audit-signing.key` preserved across upgrade | Init failure handling | Automated | NOT RUN |
| `selfhost/mfa.test.mjs`, `scim.test.mjs`, `sso.test.mjs`, `users-management.integration.mjs`, `full-backup.test.mjs`, `tests/task-approval-policy.integration.mjs` | Use `new AuditIntegrity(db,{initialize:true})` and/or verify restored chain | Integration with integrity present | Fresh init window | Automated | NOT RUN |
| `scripts/restore-drill.mjs` | Seeding/auth/backup/restore without `AuditIntegrity` | — | — | Script | NOT RUN |

**Missing coverage found:** no automated test invokes `selfhost/admin.mjs init`; no test checks that audit tables remain trigger-protected before creation of `_local_audit_chain`; no test covers startup with missing anchor/key or a missing chain table; no concurrent init/append test; no test in the repo asserts the pre-init tamper weakness (probe only, in temp).

**Executed checks summary:**

| Check | Classification | Detail |
|---|---|---|
| `git rev-parse --abbrev-ref HEAD; git rev-parse HEAD; git status --porcelain=v1` | PASSED | `main`, `f9bb93a…`, clean tree |
| `node selfhost/audit-integrity.test.mjs` (Node v24.21.0, `/tmp/nodebin/node`) | PASSED | 21 checks, exit 0 |
| Isolated temp probe `/tmp/audit-probe.mjs` (Node v24.21.0, OS temp dir only) | PARTIAL — results complete, process exit 1 | A: pre-init triggerCount 0, chainTable false, authAuditRows 1; after tamper+init valid true/events 1/signed `PRE-INIT-TAMPER`, triggerCount 8; reopen valid. B: missing anchor → `مرساة سجل التدقيق مفقودة أو غير صالحة`. C: missing key → `مفتاح توقيع التدقيق غير متاح`. D: `new AuditIntegrity(db)` without initialize → `سلسلة التدقيق غير مهيأة`. Process exit 1 because temp cleanup hit `EBUSY` on a SQLite file left locked by the constructor-throw case (Windows); directory removed after retry; probe file deleted; `git status` clean after |
| Real `docker compose run … admin.mjs init` | NOT RUN | Out of authorized scope (database initialization not executed against any installation); sequence traced from code and reproduced in the isolated probe |
| `selfhost/http.test.mjs`, other suites | NOT RUN | Not required to answer the question; broader runtime test not run |

No source, schema, config, test, or documentation file was modified during the investigation. No commit, push, CI, or Phase B status change was made during the investigation.

---

## 9. Recommended Remediation Options

Presented for owner decision only. **None is selected or implemented.**

### Option A — Initialize `AuditIntegrity` inside `admin.mjs` (and `reset-owner`) before owner/audit writes
- **Security impact:** Closes the pre-init window. The `initialize-owner` row is written while triggers and the seal are already active and anchored before the command exits. Pre-init tampering/deletion becomes impossible on the documented setup path.
- **Architecture impact:** Small. `admin.mjs` calls `await migrate(db)` then, before `initializeOwner`/`recoverOwner`, ensure `AuditIntegrity` (`db.auditIntegrity || new AuditIntegrity(db,{initialize:true})`). Key generation and first anchor happen at setup time instead of first server start. Matches the server line `server.mjs:178`.
- **Compatibility:** Existing installations: `LocalDatabase` already attaches when chain exists, so behavior is unchanged. Admin commands still fail closed on tampered chains.
- **Fresh install behavior:** `admin.mjs init` produces a fully initialized, signed, anchored DB. Server start then only attaches and verifies.
- **Migration implications:** None for SQL migrations; runtime DDL happens earlier. Needs owner decision on whether the key file may be created by the admin command (the data volume is already writable for that command).
- **Rollback:** Code-level revert; databases already created by new code still open under old code (`LocalDatabase` auto-attach), so rollback is safe.
- **Testing:** Add tests: run admin init path (or equivalent) and assert triggers exist before `initializeOwner`; pre-init `UPDATE`/`DELETE` fails; tampered chain blocks reset-owner; crash/anchor recovery; existing tests (`audit-integrity`, `accounts`, `storage`, `http`) re-run; Docker init test if available.
- **Risks/trade-offs:** A failed key write now fails `admin.mjs init` instead of first server start (fail earlier). Extra admin command run time. Does not address direct writers that bypass both `admin.mjs` and the server.

### Option B — Keep initialization in server startup only; document and guard the setup path
- **Security impact:** The gap remains if an attacker has DB write access between `admin.mjs init` and first server start. No new protection; relies on operational procedure (start server immediately, restrict volume access).
- **Architecture impact:** None; matches current documented workflow (`DOCKER_AR.md`, release docs). Minimal change.
- **Compatibility / fresh install / migrations:** Unchanged.
- **Rollback:** N/A.
- **Testing:** Documented procedure; optional test asserting the known limitation. No code test can close the gap.
- **Risks/trade-offs:** Lowest effort; does not eliminate the verified gap; direct `migrate()`-only databases (scripts/tools) remain unprotected until server start.

### Option C — Put a schema-level minimal guard in migrations (e.g., append-only triggers in `db/migrations`) for the pre-chain window
- **Security impact:** Blocks UPDATE/DELETE on `audit`/`_local_auth_audit` even before chain creation, closing the tamper part of the gap (deletion of a row before triggers exist is still possible if triggers are absent; triggers installed by migration protect the window after `migrate()`). Does not detect pre-existing unaudited changes and does not provide signing.
- **Architecture impact:** Medium-to-high: duplicates trigger ownership between SQL migration and `AuditIntegrity.initialize()`; `0.73.0_triggers.sql:103–106` explicitly avoided this because duplicate unconditional triggers conflict with the documented tamper-and-repair drill and the anchor `schemaHash` would change. Would require reconciling trigger names/definitions with the runtime layer.
- **Compatibility:** Needs migration testing for existing DBs; may break tests that drop/recreate triggers.
- **Fresh install / migrations:** Adds a real migration; runtime `initialize()` must tolerate existing triggers or adopt them; anchor schema hash must be computed consistently.
- **Rollback:** Migration rollback is harder (SQLite triggers dropped manually or via compensating migration); runtime code depends on trigger names.
- **Testing:** High: migration tests, drill compatibility, anchor hash, backup validation, restore, all audit tests.
- **Risks/trade-offs:** Highest complexity; two sources of truth for audit guards; conflicts with the existing documented design decision.

### Option D — Add anchor/existence checks or make `server` refuse to start on a database that has audit tables but no chain and no anchor
- **Security impact:** Would not close the gap (fresh DB must start somewhere); mainly a defense against silently using a half-initialized DB. Could worsen availability (fresh DB must be allowed to initialize).
- **Architecture impact:** Medium; needs a state marker (e.g., installation-initialized flag) to distinguish "fresh" from "partially initialized".
- **Compatibility / fresh install / migrations:** Requires a marker written by `admin.mjs` and honored by the server; migration and rollback considerations.
- **Testing:** State-machine tests for fresh/partial/tampered states.
- **Risks/trade-offs:** Does not by itself prevent pre-init tampering; may add lockout support burden similar to the missing-anchor case (F4).

**Related hardening (independent of A–D):** define and test a recovery procedure for the missing-anchor state after a crash (F4) and consider making `CREATE TABLE _local_audit_chain` in `initialize()` tolerant of a concurrent second initializer (or explicitly reject it with a clear error), plus a `IF NOT EXISTS` decision, since both are initialization-path robustness items.

---

## 10. Owner Decisions Required

1. **Whether to change anything at all** about the fresh-setup audit window, and which option (A/B/C/D or none) is authorized for design and later implementation.
2. **If Option A is chosen:** approve that `node selfhost/admin.mjs init` (and `reset-owner`) creates the audit signing key file and first anchor in the data directory at setup time (currently created at first server start).
3. **If Option C is chosen:** approve revisiting the documented design decision in `db/migrations/0.73.0_triggers.sql:103–106` (no duplicate audit triggers in migrations) and its effect on the tamper-and-repair drill and anchor `schemaHash`.
4. **Operational policy for fresh installations** until any fix: whether deployments must start the server immediately after `admin.mjs init` and restrict write access to the data volume, and whether this must be documented.
5. **Recovery policy for F4** (chain committed, anchor missing): whether manual anchor recovery is acceptable or a documented recovery tool/procedure is required.
6. **Whether any test coverage additions** (admin init path, missing anchor/key startup, concurrent init) are authorized as part of a later implementation task.

No application change, migration, or Phase B status change is authorized by this investigation; Phase B remains OPEN with `finalClosure=false`.

---

## 11. Final Investigation Verdict

**CONFIRMED ISSUE — REMEDIATION DESIGN REQUIRED**

Reason: the fresh-database setup path (`selfhost/admin.mjs init` → `migrate()` → `auth.initializeOwner()`) writes the owner-initialization audit record **before** `AuditIntegrity` is constructed, verified, or anchored. In that window the audit tables have no append-only triggers, no signed chain, and no anchor; a later initialization backfills and signs the existing rows, so pre-initialization edits (proven by probe) or deletions (from source) of audit rows are not detectable afterward. This is a real auditability gap.

The concern is **not** a proven bypass of the running application: the HTTP server initializes and verifies `AuditIntegrity` before it listens, fails closed on errors, attaches on open for existing databases, and starts scheduled work only after initialization. Failures in the startup/init chain stop the server.

No files were modified during the investigation. Commit, push, CI, and Phase B status were not touched during the investigation.

---

*Investigation performed read-only at commit `f9bb93a15647bcfbcc71e38a33d648c156b7e53a`. Report saved to this file under the owner's explicit authorization to commit/push it.*
EOF