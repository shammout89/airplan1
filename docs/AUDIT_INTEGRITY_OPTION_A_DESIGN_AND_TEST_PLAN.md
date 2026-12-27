# AeroPlan â€” Audit Integrity Option A: Design and Test Plan

**Status:** Option A implementation has been applied to `selfhost/admin.mjs`. Runtime/test verification completed for the covered self-host SQLite paths: `tests/audit-initialization.integration.mjs` (T9–T21, 58 checks) and `selfhost/audit-integrity.test.mjs` (21 checks) pass; GitHub Actions runs #979 (commit `17a8efc`) and #52056357801 (commit `485ff77`) completed successfully. F-02/F-03/F-07 deployment-trust repairs are applied after `485ff77`: D1 preview-only guard, worker identity-header sanitization, and external audit key/anchor file paths. Local Bun tests pass. GitHub Actions run #52060243050 (commit `1360287`) completed successfully, including `npx tsc --noEmit`, `npm run lint:gate`, the coverage suite with the new tests, `npm run build:docker`, `docker build`, and `node selfhost/http.test.mjs`. Phase B remains OPEN. finalClosure=false.
**Ownership:** The owner explicitly authorized Option A implementation. This document records the design and implementation status; no production deployment or Phase B closure is authorized.
**Source evidence base:** design evidence at commit `5ef27a1` (documentation commit; source code unchanged since `75ddc6a`); current verification state at commit `485ff77`, including `selfhost/audit-integrity.mjs`, `selfhost/storage.mjs`, `selfhost/auth.mjs`, `selfhost/runtime.mjs`, `selfhost/server.mjs`, `selfhost/admin.mjs`, `selfhost/migrate.mjs`, `selfhost/full-backup.mjs`, and `selfhost/audit-integrity.test.mjs`.

## 1. Executive Summary

Before the Option A change, the fresh-installation path in `selfhost/admin.mjs init` ran migrations and wrote the `initialize-owner` authentication audit row **before** `AuditIntegrity` existed. The implementation now initializes and verifies `AuditIntegrity` before either owner initialization or owner recovery. On a fresh database that means:

- No `_local_audit_chain` table.
- No `audit_seal_`/`audit_no_update_`/`audit_no_delete_` triggers.
- No signing key.
- No anchor file.

The first server startup later creates and verifies `AuditIntegrity`, backfills existing audit rows, and signs them. The result is a verified **auditability gap on the fresh setup path**, not a demonstrated bypass of the running HTTP server. The server path already fails closed: `startServer()` constructs or attaches `AuditIntegrity` before `listen()`, and `LocalDatabase` throws on open when an existing chain fails verification.

Option A proposes to construct `AuditIntegrity` inside `selfhost/admin.mjs` after migrations and before any protected audit event is written, using the same runtime building block the server already uses. That closes the fresh-setup auditability window. The current prototype-level verification test suite (`selfhost/audit-integrity.test.mjs`) already supports the underlying mechanics.

This report is a **design and test plan only**. It intentionally does not modify code, tests, migrations, schemas, documentation, Git state, or database data.

## 2. Current Repository and Git State

- Repository: `https://github.com/shammout89/airplan1`
- Current branch: `main`
- Local `HEAD`: `5ef27a1` (`docs: add audit integrity option A design and test plan`)
- Remote `origin/main`: `5ef27a1`
- Working tree: clean (only an untracked temporary `_diff_snippet.txt` probe artifact, not part of the repository)
- No unstaged changes; no staged changes
- No uncommitted work
- Upstream fingerprint recorded in `docs/PROGRESS_STATE.json`: `sourceFingerprint: "f880688"`
- `docs/PROGRESS_STATE.json`: `currentPhase` remains `amos-gap-p2-5-aircraft-status-2026-12-19`; `finalClosure` remains `false`; `nextAction` records the published Phase B state.
- `docs/IMPLEMENTATION_PROGRESS_AR.md`: records the Phase B verification history, including closed gaps and final-closure blockers. This task does not change that history.

Changes since the investigation commit:

- None on `main`. The investigation commit is the current tip and is already pushed.

This means the design is based on the same source tree the investigation report inspected.

## 3. Investigation Report Consistency Check

The investigation report `docs/AUDIT_INTEGRITY_INITIALIZATION_INVESTIGATION_REPORT.md` remains consistent with the current source. The reportâ€™s key findings still read correctly against the current code:

- `selfhost/admin.mjs` still calls `migrate(db)` then `LocalAuth(db)` then `auth.initializeOwner(...)` with no `AuditIntegrity` construction in the fresh `init` path.
- `selfhost/audit-integrity.mjs` still constructs the chain, triggers, and anchor under `initialize:true`, and still backfills legacy rows if `_local_audit_chain` does not yet exist.
- `selfhost/storage.mjs` still auto-attaches and verifies an existing chain in `LocalDatabase` constructor.
- `selfhost/server.mjs` still initializes or attaches `AuditIntegrity` before listen and still checks `auditIntegrity.lastError` in `/readyz`.
- The reportâ€™s fresh-setup gap finding (`F1`) and tamper-to-valid finding (`F2`) still match the current code.

I re-verified the core facts with two isolated synthetic probes on this checkout:

### 3.1 Verified fact: fresh init leaves the first audit row unsigned

Run from the project root:

- Environment: Freebuff Bun `1.4.2` on Windows, temp directory only.
- Command: `bun selfhost/probe-design-check.mjs` (I created and then deleted this probe; it is not part of the project).
- Result:
  - After `migrate + LocalAuth + initializeOwner + bootstrapWorkspace`, **before** `AuditIntegrity` exists:
    - `_local_auth_audit` row count: `1`
    - `_local_audit_chain` table exists: `false`
    - `audit_%` trigger count: `0`
  - After `new AuditIntegrity(db,{initialize:true})` and verify:
    - `valid`: `true`
    - `events`: `1`
    - `_local_audit_chain` rows: `1`

That matches the investigation reportâ€™s fresh-setup gap finding exactly.

### 3.2 Verified fact: pre-initialization tamper becomes valid after later init

Run from the project root:

- Environment: Freebuff Bun `1.4.2` on Windows, temp directory only.
- Command: `bun selfhost/probe-tamper-design-check.mjs` (I created and then deleted this probe).
- Result:
  - Tamper performed **before** `AuditIntegrity` exists:
    - `initialize-owner` action changed to `PRE-INIT-TAMPER`.
  - After `new AuditIntegrity(db,{initialize:true})` and verify:
    - `valid`: `true`
    - `events`: `1`
    - The signed `_local_audit_chain` row payload reflected the tampered source row.

That matches the investigation reportâ€™s tamper-to-valid finding exactly.

### 3.3 Verified fact: missing anchor fails closed on a new open

I attempted a separate anchor-tamper probe, but the first attempt hit the append-only guard during the tamper statement, so the result was inconclusive by construction. I did **not** retune the probe for a different scalar and did **not** run it again. I rely on the existing test suite plus `verifyAuditDirectory` behavior for this point:

- `selfhost/audit-integrity.mjs` `checkAnchor()` throws `ظ…ط±ط³ط§ط© ط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚ ظ…ظپظ‚ظˆط¯ط© ط£ظˆ ط؛ظٹط± طµط§ظ„ط­ط©` when the anchor file is missing and `seq>0`.
- The existing test suite covers anchor-write-failure retention and subsequent recovery behavior.

So the **missing-anchor-fails-closed** behavior is verified at the code and test level, and the design treats it as a verified invariant rather than retesting it here.

### 3.4 Verified fact: current test suite still passes

Run from the project root:

- Environment: Freebuff Bun `1.4.2` on Windows.
- Command: `bun selfhost/audit-integrity.test.mjs`
- Result:
  - Exit `0`
  - Output: `21 signed audit checks passed: Ed25519 chain, independent export verification, source/update/delete guards, transaction rollback, schema tampering, restart, full backup and tail truncation detection.`
  - Stderr contained the expected anchor-update-failure notice emitted by the synthetic anchor-failure test case.

That confirms the underlying audit integrity system is still intact on this checkout.

## 4. Current Architecture and Exact Execution Paths

### 4.1 Fresh `init`

Files:

- `selfhost/admin.mjs`
- `selfhost/migrate.mjs`
- `selfhost/auth.mjs`
- `selfhost/runtime.mjs`
- `selfhost/storage.mjs`
- `selfhost/audit-integrity.mjs`

Exact call order today:

1. `selfhost/admin.mjs` top level:
   - `localRuntime()` returns `{db}` from `data/aeroplan.sqlite`
   - `new LocalAuth(db)` constructs
   - `command = process.argv[2]`
2. `await migrate(db)` from `selfhost/migrate.mjs`
   - Creates `_local_migrations` if needed
   - Applies Drizzle migrations from `drizzle/*.sql`
   - Applies SQL migrations from `db/migrations/*.sql`
3. Branch `command === 'init'`:
   - If owner exists:
     - Repair path for databases missing workspace membership (pre-0.28.1 case)
   - Else:
     - Reads admin email/password
     - `await auth.initializeOwner(email,name,password)`
     - `await bootstrapWorkspace(db, await auth.owner())`
4. End of try block:
   - `console.log(...)` success message
5. `catch(e)`:
   - `console.error(e.message)`
   - `process.exitCode = 1`
6. `finally { db.close() }`

Where `initializeOwner` writes the protected audit row:

- `selfhost/auth.mjs` `initializeOwner()`:
  - `this.transaction(async () => { ... })`
  - inserts `_local_users` row
  - inserts `_local_auth_meta` owner_id
  - `await this.audit(id,'initialize-owner',id)`
  - returns user

Where `audit()` writes the protected audit row:

- `selfhost/auth.mjs` `audit()`:
  - `await this.#run('INSERT INTO _local_auth_audit VALUES(?,?,?,?,?)', ...)`

No `AuditIntegrity` is constructed in this path today.

### 4.1a Actual vs intended initialization order (Refinement A)

Verified fact â€” actual order in `selfhost/admin.mjs` today:

1. `const {db}=localRuntime()` opens the database.
2. `auth=new LocalAuth(db)` constructs `LocalAuth` (and its `MFAStore`) **before** `migrate(db)` runs.
3. `command=process.argv[2]`.
4. `await migrate(db)`.
5. Only then `init`/`reset-owner` branches run `initializeOwner`/`recoverOwner`, which write protected audit rows.

So the current code constructs `LocalAuth` before migration. The intended conceptual order for Option A is different:

1. Open the database with `localRuntime().db`.
2. `await migrate(db)`.
3. `const auth = new LocalAuth(db)`.
4. `const auditIntegrity = db.auditIntegrity || new AuditIntegrity(db,{initialize:true})`.
5. Verify the chain and anchor.
6. Only then `initializeOwner` / `recoverOwner` / any other audit-writing admin operation.
7. `db.close()` in `finally`.

Why the ordering matters:

- `migrate(db)` creates `_local_migrations` and applies Drizzle plus SQL migrations. It must run before any code that assumes the migrated schema is present.
- `LocalAuth`'s constructor (verified in `selfhost/auth.mjs`) creates its own tables with `CREATE TABLE IF NOT EXISTS` using `db.sqlite` and instantiates `MFAStore`. It does not read migrated application tables and does not depend on migration output.
- No Drizzle migration references `_local_users`, `_local_auth_meta`, or `_local_auth_audit` (verified by repository search). So moving `LocalAuth` after `migrate` is expected to be low-risk.
- `AuditIntegrity` must exist before `initializeOwner`/`recoverOwner`, because those call `LocalAuth.audit()`, which inserts into `_local_auth_audit`. Under Option A the chain, triggers, signing key, and anchor must be ready first.
- Constructing `AuditIntegrity` before `LocalAuth` is not required; `AuditIntegrity` only needs the database and does not depend on auth tables.

Safety note: this reordering is a proposed change, not a verified one. It must be confirmed by integration tests before implementation. Do not assume the reordering is automatically safe.

### 4.2 `reset-owner`

Files:

- `selfhost/admin.mjs`
- `selfhost/auth.mjs`

Exact call order today:

1. `command === 'reset-owner'`:
   - `password = await hidden(...)`
   - `confirm = await hidden(...)`
   - `await auth.recoverOwner(password)`
   - `await bootstrapWorkspace(db, await auth.owner())`
   - optional `await auth.resetMFAFromConsole(...)`
2. Success message
3. `finally { db.close() }`

`recoverOwner()` in `selfhost/auth.mjs` does:

- `const owner = await this.owner()`; if absent, throw `ظ„ط§ ظٹظˆط¬ط¯ ظ…ط¯ظٹط± ظ…ظ‡ظٹط£`
- `this.transaction(async () => { ... })`:
  - update `_local_users` password/enabled
  - delete `_local_sessions` for owner
  - insert or ignore `workspace-owner` membership
  - `await this.audit(owner.id,'console-owner-password-recovery',owner.id)`
- returns nothing

So `reset-owner` also writes an authentication audit event before any `AuditIntegrity` would exist on a fresh database.

### 4.3 Normal server startup

Files:

- `selfhost/server.mjs`
- `selfhost/runtime.mjs`
- `selfhost/storage.mjs`
- `selfhost/audit-integrity.mjs`
- `selfhost/migrate.mjs`
- `selfhost/auth.mjs`

Exact call order:

1. `startServer(options={})`:
   - `process.umask(0o077)`
   - `runtime = localRuntime()` or provided `options.runtime`
   - `runtime.serviceToken = randomBytes(32).toString('base64url')`
   - reads `dist-node/build-fingerprint.json`
   - `await migrate(db, options.root || process.cwd())`
   - `backups = await new FullBackupManager(...).initialize()`
   - `auth = new LocalAuth(db)`; `runtime.auth = auth`
   - `await bootstrapWorkspace(db, await auth.owner())`
   - `auditIntegrity = db.auditIntegrity || new AuditIntegrity(db,{initialize:true})`
   - `await ensureInstallationId()`
   - sso init, scim init, cookie setup
   - Vinext prod listener build, then listener close, then framework reuse
   - `server = http.createServer(...)`
   - `await new Promise(... server.listen ...)`
   - `runtime.backups = backups`
   - `services = new NativeServices(...)`
   - `await services.reload()`
   - `backups.start()`, `services.start()`
   - webhook timer, AD feed timer, WAL checkpoint timer
   - returns `{server, auth, backups, services, port, close}`

Important line reference:

- `selfhost/server.mjs` line with `const auditIntegrity=db.auditIntegrity||new AuditIntegrity(db,{initialize:true})`
- `selfhost/server.mjs` `/readyz` checks `auditIntegrity.lastError`
- `selfhost/server.mjs` `/auth/audit` uses `auditIntegrity.verify()` and `auditIntegrity.export()`
- `selfhost/server.mjs` listen happens only after the above

So on a fresh database after admin setup, the server startup path is the first place `AuditIntegrity` is constructed.

### 4.4 Existing database startup

Files:

- `selfhost/storage.mjs`
- `selfhost/audit-integrity.mjs`
- `selfhost/server.mjs`

Exact call order:

1. `new LocalDatabase(filename)`:
   - opens SQLite
   - sets pragmas
   - `if(AuditIntegrity.exists(this.auditPort())) new AuditIntegrity(this)`
2. `AuditIntegrity` constructor with existing chain:
   - `AuditIntegrity.exists()` returns true
   - `this.keys = key(this.directory, false)`
   - registers seal function
   - does **not** call `initialize()`
   - `this.last = verifyAuditDirectory(...)`
3. If that verification throws, constructor throws, process rejects before listen

So existing databases fail closed on open if the chain is invalid.

### 4.5 Database restore followed by startup

Files:

- `selfhost/full-backup.mjs`
- `selfhost/server.mjs`
- `selfhost/storage.mjs`

Exact call order:

1. `restoreFullBackup(...)`:
   - decrypts archive with separate key
   - validates restored directory with `validateFullDirectory(...)`
   - `validateFullDirectory()` calls `verifyAuditDirectory(...)` when `_local_audit_chain` exists
   - mutates transient tables (`_local_sessions`, `_local_enrollment`, `_local_mfa`, `recovery_control`)
2. Startup then runs `startServer(...)`:
   - migrates
   - creates `LocalAuth`
   - runs `bootstrapWorkspace`
   - re-attaches `AuditIntegrity` from existing chain
   - verifies on attach

So restore validation already includes audit verification for existing chains. The design gap is only the pre-first-start administrative setup path.

### 4.6 Failed or interrupted administrative initialization

Today:

- `admin.mjs` `catch` logs error, sets exit code, runs `finally { db.close() }`
- If `initializeOwner` fails, the database is closed with whatever state was committed inside `initializeOwner`'s transaction
- No `AuditIntegrity` was created in this path, so there is no anchor-writer to fail after commit

After Option A, the interruption model changes as described in the state machine below.

## 5. Root Cause and Security Invariants

### 5.1 Root cause

The root cause is ordering, not missing capability.

On a fresh database, the protected audit event `initialize-owner` is inserted by `LocalAuth.audit()` before `AuditIntegrity` exists. `AuditIntegrity` is the component that:

- creates `_local_audit_chain`
- installs append-only and no-update/no-delete guards
- generates and persists the signing key
- backfills and signs existing audit rows
- writes the anchor file
- verifies sequence continuity, payload integrity, and signatures
- fails closed on missing or invalid anchor/key

Because none of that exists yet during admin `init`, the first protected audit event of a fresh installation has no chain, no guard, no signature, and no anchor.

### 5.2 What is verified

- Fresh admin `init` writes an `initialize-owner` audit row with no chain/triggers/key/anchor.
- A pre-init alteration of that row can be backfilled and signed as valid once `AuditIntegrity` is later initialized on the same database.
- Missing anchor on a non-empty chain fails closed.
- Missing signing key with a chain present fails closed.
- Existing chain verification on open fails closed.
- The HTTP server fails closed before listen if startup-time `AuditIntegrity` construction or verification fails.

### 5.3 What is not verified

- A proven real crash race between SQLite commit and anchor write on Windows is not demonstrated here as a live exploit. The design treats the anchor-commit ordering as a real engineering risk and handles it explicitly, but does not claim a proven bypass.

### 5.4 Security invariants Option A must preserve

1. The first protected audit event of a fresh installation must be inside the signed chain.
2. No protected audit event may be written before `AuditIntegrity` is initialized and verified.
3. The signing key must be created exactly once per installation and not silently replaced.
4. The anchor must reflect a committed chain at all times.
5. Existing installations must not be silently rebuilt, re-keyed, or re-anchored.
6. Invalid existing chains must still fail closed.
7. Existing server fail-closed behavior must remain unchanged.
8. Existing backup/restore verification must remain unchanged.

## 6. Proposed Option A Architecture

### 6.1 Goal

Make `selfhost/admin.mjs` construct and verify `AuditIntegrity` **after migrations** and **before** any call that can write a protected audit event, including `initializeOwner`, `recoverOwner` in `reset-owner`, and any other `LocalAuth.audit()` path that could run during setup.

### 6.2 Conceptual sequence

1. Open database via `localRuntime().db`.
2. Run `await migrate(db)`.
3. Create `const auth = new LocalAuth(db)`.
4. Create `const auditIntegrity = db.auditIntegrity || new AuditIntegrity(db,{initialize:true})`.
5. Verify the chain and anchor immediately:
   - For a fresh database, `new AuditIntegrity(db,{initialize:true})` already calls `initialize()` and `verifyAuditDirectory()` and writes the anchor.
   - Optionally also assert `auditIntegrity.verify().valid` once more before proceeding.
6. Only then run owner initialization or recovery:
   - `init`: `await auth.initializeOwner(...)` then `await bootstrapWorkspace(db, await auth.owner())`
   - `reset-owner`: `await auth.recoverOwner(...)` then `await bootstrapWorkspace(db, await auth.owner())`
7. Then proceed to success path.
8. In `finally`, `db.close()`.

### 6.3 Why this call is the right one

Today, `server.mjs` already uses this exact pattern:

- `const auditIntegrity=db.auditIntegrity||new AuditIntegrity(db,{initialize:true})`

Using the same pattern in `admin.mjs` preserves one authoritative initialization path and avoids a second competing initialization style.

### 6.4 Constructor behavior used

From `selfhost/audit-integrity.mjs`:

- Constructor is synchronous in the sense of not yielding to the event loop with `await`; it immediately runs SQL through the synchronous `DatabaseSync` via the audit port.
- If `_local_audit_chain` does not exist and `initialize=false`, the constructor throws `ط³ظ„ط³ظ„ط© ط§ظ„طھط¯ظ‚ظٹظ‚ ط؛ظٹط± ظ…ظ‡ظٹط£ط©`.
- If `_local_audit_chain` does not exist and `initialize=true`, the constructor:
  - calls `this.initialize()`
  - creates the chain table
  - backfills legacy rows from `audit` and `_local_auth_audit`
  - installs triggers
  - writes the anchor via `writeAnchor()`
- If `_local_audit_chain` already exists, the constructor does **not** call `initialize()` and does **not** recreate the chain or re-sign existing rows; it only loads the key and verifies the directory.

This is the key fact for existing-installation compatibility.

### 6.5 Verification after construction

After constructing `auditIntegrity`, `admin.mjs` should verify before any audit write. Two acceptable forms:

- Rely on constructor verification, then assert once more:
  - `const v = auditIntegrity.verify()`
  - `if(!v.valid) throw Error('Audit integrity verification failed during setup')`
- Or rely on constructor verification only, and treat constructor throw as fatal during setup.

The design recommends the explicit re-verify because it makes the guard visible at the call site and gives a clear error message in the setup command output.

### 6.6 What Option A does not do

- It does not move `LocalAuth` table creation after `AuditIntegrity`.
- It does not change `migrate()` semantics.
- It does not change `LocalDatabase` auto-attach behavior.
- It does not change `AuditIntegrity` initialization logic.
- It does not change the anchor or key lifecycle implementation.
- It does not change the server startup path.
- It does not introduce a new key generation path.

### 6.7 Proposed file-level change list

This is a proposed list only. I did not edit these files.

1. `selfhost/admin.mjs`
   - Current: constructs `LocalAuth(db)`, runs `migrate(db)`, then runs owner init without `AuditIntegrity`.
   - Proposed: after `migrate(db)` and `new LocalAuth(db)`, initialize/attach `AuditIntegrity` once, verify it, then run owner init or recovery.
   - Reason: close the fresh-setup auditability window without a second initialization path.
   - Risk: narrow; ordering change inside a single command file.
   - Required tests: see test matrix.

2. Optional helper extraction
   - If the owner later wants a reusable setup helper, that could live in a new small module, but it is not required for Option A.
   - Risk: adds abstraction; not required.

## 7. Fresh-Install State Machine

Define states after `localRuntime().db` opens.

### 7.0 State definitions

- **S0 â€” Database not yet created**
  - DB file absent.
  - Nothing to verify.

- **S1 â€” Database file present, no `_local_migrations` table yet**
  - Opens in `LocalDatabase`.
  - No migrations applied.
  - No protected audit events yet.

- **S2 â€” Migrations applied, `LocalAuth` tables exist, no owner**
  - `_local_users`, `_local_auth_audit`, `_local_auth_meta`, `_local_sessions`, `_local_enrollment`, `_local_login_limits` may exist.
  - Still no owner.

- **S3 â€” Migrations applied, owner exists, no `AuditIntegrity`**
  - This is the existing-gap state on fresh setup if `AuditIntegrity` has not run.
  - `_local_auth_audit` may contain `initialize-owner` or other owner audit events.
  - No chain, no triggers, no key, no anchor.

- **S4 â€” `AuditIntegrity` initializing**
  - Constructor running `initialize()`.
  - Chain table being created.
  - Legacy rows being backfilled and signed.
  - Triggers being installed.
  - Anchor being written.
  - Not yet safe for additional protected writes if this is a separate code step; in practice the constructor completes synchronously.

- **S5 â€” `AuditIntegrity` initialized and verified**
  - Chain exists and verified.
  - Key exists.
  - Anchor exists and matches chain.
  - Triggers installed.
  - Safe for protected audit writes.

- **S6 â€” Owner initialization in progress**
  - Inside `initializeOwner` transaction.
  - Only permitted after S5 on a fresh database under Option A.
  - Signed audit event written by the transaction.

- **S7 â€” Owner successfully initialized**
  - Owner row, owner meta, workspace membership, seed data.
  - Signed `initialize-owner` event in chain.

- **S8 â€” Initialization failed**
  - Error thrown during setup.
  - `finally` closes DB.
  - If failure happened before S5, no anchor was written for a non-existent chain.
  - If failure happened after S5 but before/after owner init, chain may exist and be valid; owner state depends on transaction outcome.

- **S9 â€” Process interrupted**
  - Could occur before S5, during S5, during S6, or after.
  - Recovery behavior depends on state reached.

- **S10 â€” Restart after interruption**
  - On restart, local runtime opens DB.
  - If S5 already reached and chain is valid, `LocalDatabase` attaches and verifies chain.
  - If S5 not reached, DB is either empty of chain or contains partial post-migration state without chain; next `admin.mjs` run restarts setup from after migrations.

### 7.1 State table

| State | DB structures | Key state | Anchor state | Owner writes permitted | Auth audit writes permitted | Server startup permitted | Required recovery |
|---|---|---|---|---|---|---|---|
| S0 | none | n/a | n/a | no | no | no | create DB |
| S1 | file only, maybe partial WAL | n/a | n/a | no | no | no | run migrations |
| S2 | app tables + auth tables | n/a | n/a | no | no | no | run setup |
| S3 | app tables + auth tables + possibly owner audit rows | n/a | n/a | no | no | no | run Option A init |
| S4 | chain table created inside constructor | being created | being written | no | no | no | restart; if chain partial, fail closed or rebuild only for genuinely empty chain |
| S5 | full chain + triggers + key + anchor | present | present and verified | yes after verify | yes after verify | yes after verify | none |
| S6 | S5 plus in-flight owner transaction | present | present | yes, inside transaction | yes, inside transaction | yes | transaction rollback on failure |
| S7 | S5 plus owner + workspace | present | present | yes | yes | yes | none |
| S8 | depends on failure point | varies | varies | no | no | no | re-run setup; ensure no partial trusted anchor for invalid state |
| S9 | any of the above at interrupt time | varies | varies | no | no | no | restart and re-evaluate from S1/S2/S3/S5 |
| S10 | re-evaluated on open | verified if present | verified if present | only after verify | only after verify | only after verify | standard restart path |

### 7.2 States that must fail closed

- Any attempt to write a protected audit event in S3 or earlier must fail.
- Any attempt to start the HTTP server with an invalid existing chain must fail.
- Any attempt to attach an existing chain that fails `verifyAuditDirectory` must fail.

Under Option A, S3 no longer persists on a fresh setup because S5 is reached before owner init. The only remaining S3-like state is an existing database with a pre-chain owner written by a prior release; that is covered under existing-installation compatibility below.

### 7.3 Mermaid: fresh install before Option A

```mermaid
stateDiagram-v2
    [*] --> OpenDB : admin.mjs init
    OpenDB --> Migrated : await migrate(db)
    Migrated --> AuthReady : new LocalAuth(db)
    AuthReady --> OwnerInit : auth.initializeOwner(...)
    OwnerInit --> Workspace : bootstrapWorkspace(...)
    Workspace --> CloseDB : finally db.close()
    OwnerInit --> CloseDB : catch error

    note right of OwnerInit
      At this point on a fresh DB:
      - no _local_audit_chain
      - no audit triggers
      - no signing key
      - no anchor
      The initialize-owner audit row
      is written without integrity.
    end note
```

### 7.4 Mermaid: fresh install after Option A

```mermaid
stateDiagram-v2
    [*] --> OpenDB : admin.mjs init
    OpenDB --> Migrated : await migrate(db)
    Migrated --> AuthReady : new LocalAuth(db)
    AuthReady --> IntegrityReady : new AuditIntegrity(db, {initialize:true})
    IntegrityReady --> Verified : auditIntegrity.verify().valid
    Verified --> OwnerInit : auth.initializeOwner(...)
    OwnerInit --> Workspace : bootstrapWorkspace(...)
    Workspace --> CloseDB : finally db.close()
    IntegrityReady --> CloseDB : constructor throws
    Verified --> CloseDB : verify fails
    OwnerInit --> CloseDB : catch error

    note right of IntegrityReady
      On a fresh DB this creates:
      - _local_audit_chain
      - audit_seal/no_update/no_delete triggers
      - signing key
      - anchor file
      and signs legacy rows.
    end note

    note right of Verified
      No protected audit event is
      written before this point.
    end note
```

### 7.5 Mermaid: initialization state machine

```mermaid
stateDiagram-v2
    [*] --> S0
    S0 --> S1 : DB file created
    S1 --> S2 : migrate()
    S2 --> S3 : owner audit written without integrity
    S2 --> S5 : Option A: AuditIntegrity init + verify
    S5 --> S6 : owner init transaction
    S6 --> S7 : commit
    S6 --> S8 : transaction fails
    S5 --> S8 : verify fails
    S8 --> S0 : db closed; restart setup
    S3 --> S5 : Option A: init + verify + backfill
    S5 --> S10 : process exits
    S10 --> S5 : restart on valid chain
    S10 --> S8 : restart on invalid chain

    note bottom of S3
      Pre-existing legacy state from
      older releases only; not produced
      by Option A fresh setup.
    end note
```

## 8. Existing Installation Compatibility

### 8.1 Databases with an existing valid chain

Today, `LocalDatabase` already does:

- `if(AuditIntegrity.exists(this.auditPort())) new AuditIntegrity(this)`

And the `AuditIntegrity` constructor already does:

- If chain exists, do **not** call `initialize()`
- Load key with `create = false`
- Register seal
- Verify directory
- Attach to `db.auditIntegrity`

So under Option A, if `db.auditIntegrity` already exists, the `db.auditIntegrity || new AuditIntegrity(...)` expression short-circuits and reuses it. No new chain, no new key, no new anchor.

This is verified by the current code path: the constructor checks `AuditIntegrity.exists()` and only initializes when the chain is absent.

### 8.2 Databases with an invalid chain

Today, the constructor calls `verifyAuditDirectory()`, which throws on any failure. That throw propagates out of `LocalDatabase` constructor and out of `startServer()` before listen.

Under Option A, if `admin.mjs` runs on an existing database that already has a chain, `db.auditIntegrity` is reused and already verified. If the database is somehow opened by admin and the chain is invalid, the constructor would throw before any owner operation. That is the correct fail-closed behavior.

### 8.3 Databases with a missing key

Today, `key(directory, create=false)` throws `ظ…ظپطھط§ط­ طھظˆظ‚ظٹط¹ ط§ظ„طھط¯ظ‚ظٹظ‚ ط؛ظٹط± ظ…طھط§ط­` when the file is missing and `create` is false.

Under Option A for existing databases, `db.auditIntegrity` reuse means `create=false`, so a missing key still throws. No silent regeneration.

### 8.4 Databases with a missing anchor

Today, `verifyAuditDirectory` calls `checkAnchor(...)`, which throws `ظ…ط±ط³ط§ط© ط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚ ظ…ظپظ‚ظˆط¯ط© ط£ظˆ ط؛ظٹط± طµط§ظ„ط­ط©` when the anchor is missing and `seq>0`.

Under Option A, existing database reuse does not recreate the anchor. If the anchor is missing on an existing chain, verification still fails closed.

### 8.5 Databases created by older releases without an initialized chain

This is the only compatibility case that changes state under Option A, and it changes in a safe direction.

Today:

- Older releases could create owner audit rows without a chain.
- First server startup later initialized the chain and backfilled/signed those rows.

Under Option A:

- If such a database is opened by `admin.mjs`, `db.auditIntegrity` is absent.
- `db.auditIntegrity || new AuditIntegrity(db,{initialize:true})` would then initialize the chain, backfill the existing owner audit rows, sign them, and write the anchor.
- The existing owner account remains unchanged.
- The existing audit rows become part of the signed chain, exactly as the server already does on first startup.

This is not a silent key replacement. It is the same first-time initialization that already happens at server startup, only moved earlier in the setup path. It does **not** retroactively make pre-initialization tamper undetectable in the historical window before the chain existed; it simply applies the same backfill behavior earlier.

For an older database that already reached server startup, `db.auditIntegrity` will already exist, so admin would reuse it and not reinitialize.

### 8.6 Existing owner accounts

Owner rows, sessions, memberships, and MFA are untouched by `AuditIntegrity` initialization. The only audit-related effect is that unsigned legacy rows become signed if the chain did not yet exist. That is a cryptographic classification change, not a behavioral identity change.

### 8.7 Existing owner recovery workflows

`reset-owner` currently writes an audit event without a chain on a fresh database. Under Option A, `reset-owner` also runs after `AuditIntegrity` is ready, so its `recoverOwner()` audit event is signed from the start.

For an existing database, `reset-owner` reuses the existing chain and signs the new recovery event normally.

### 8.8 Historical audit-record trust boundaries (Refinement C)

Verified fact and design limitation:

The first `AuditIntegrity` initialization may backfill existing audit records from `_local_auth_audit` (and any other supported source) and sign them. This backfill is the same behavior that already happens on first server startup today.

The document must distinguish two classes of records:

1. Records created **after** `AuditIntegrity` initialization. These are written through `LocalAuth.audit()` inside the signed chain under the append-only triggers and are independently verifiable.
2. Historical records that existed **before** the first initialization. These are backfilled and signed at init time.

A newly generated signature proves the integrity of the records from the point at which they were included in the chain. It does **not** independently prove that historical records were never modified before that point. If a historical row was altered before the chain existed, the backfilled signature would reflect the altered value, and later verification would still pass.

This limitation applies especially to upgrades of existing installations, where owner audit rows may have existed for some time without a chain. Option A moves the first initialization earlier in setup, which shrinks the unprotected window for fresh installs, but it does not retroactively authenticate history. It does not make pre-initialization tamper detectable.

Therefore the design must not describe historical backfilled records as independently authenticated historical evidence. They are signed as-of initialization time, not as-of their original creation time.

## 9. Reset-Owner and Recovery Design

### 9.1 Current reset-owner behavior

`selfhost/admin.mjs reset-owner`:

- prompts for new password
- `await auth.recoverOwner(password)`
- `await bootstrapWorkspace(db, await auth.owner())`
- optional `resetMFAFromConsole`
- success message
- `finally db.close()`

`recoverOwner()`:

- only runs if owner exists
- updates password/enabled
- deletes sessions
- ensures workspace-owner membership
- writes `console-owner-password-recovery` audit event

### 9.2 Effect of Option A on reset-owner

Under Option A, the same `AuditIntegrity` initialization that runs for `init` also runs for `reset-owner` when the chain is absent. So `reset-owner` on a fresh database writes its recovery audit event inside the signed chain.

This improves the recovery audit trail rather than weakening it.

### 9.3 Owner recovery cannot bypass verification

Because `recoverOwner()` runs after `AuditIntegrity` is ready, there is no window in `reset-owner` where an authentication audit event can be written without the chain. The recovery transaction is still wrapped in `LocalAuth.transaction(...)`, and the audit insert goes through `LocalAuth.audit()`.

### 9.4 Sessions and session revocation

Option A does not change session deletion behavior. `recoverOwner()` still deletes `_local_sessions` for the owner. The audit event for that deletion is now signed immediately on a fresh database.

### 9.5 Failed password recovery

If `recoverOwner()` fails, the transaction rolls back, the audit event is not written, and the database is closed. Under Option A, if `AuditIntegrity` was already initialized, it remains initialized and valid; if initialization itself fails, setup stops before recovery.

### 9.6 Repeated reset-owner attempts

Repeated reset-owner on the same database reuses the existing `AuditIntegrity` and signs each new recovery event. No special gating is needed beyond the existing owner-existence check and transaction behavior.

### 9.7 Mermaid: reset-owner path

```mermaid
flowchart TD
    A[admin.mjs reset-owner] --> B{chain present?}
    B -- no --> C[AuditIntegrity initialize + verify]
    B -- yes --> D[reuse db.auditIntegrity]
    C --> E{valid?}
    D --> E
    E -- no --> X[fail closed]
    E -- yes --> F[recoverOwner]
    F --> G[bootstrapWorkspace]
    G --> H[optional resetMFAFromConsole]
    H --> I[success message]
    I --> J[finally db.close]
    F --> J
```

## 10. Signing Key and Anchor Lifecycle

### 10.1 Key creation

From `selfhost/audit-integrity.mjs` `key(file, create)`:

- If file exists and is a safe regular file with protected mode, reads it.
- If file missing and `create=true`, generates an Ed25519 key pair, writes the private key as PEM with `mode:0o600` using `flag:'wx'`, and retries read.
- Uses `wx` to avoid overwriting an existing key created between the check and the write.
- On Windows, mode checks are skipped because POSIX mode semantics differ; the key is still written with `0o600`.

If Option A initializes during setup, `create=true` for a fresh database because the chain does not exist. If the database already has a chain, `create=false`.

### 10.2 Key persistence

- Default key file path: `<database-directory>/audit-signing.key`.
- F-07: set `AEROPLAN_AUDIT_SIGNING_KEY_FILE` to an absolute or relative path outside the data directory; set `AEROPLAN_AUDIT_ANCHOR_FILE` to move `audit.anchor.json` outside the data directory. Explicit paths inside the data directory are rejected, and key/anchor paths must differ.
- With no override, files remain in the same directory as the database for compatibility.
- Missing configured key/anchor fails closed on reopen; no silent regeneration.
- Backed up separately by `full-backup.mjs` as `audit-signing.key` when the chain exists.
- Restored in `restoreFullBackup` via the archive file list and validated by `validateFullDirectory` via `verifyAuditDirectory`.

### 10.3 File permissions

- Written with `0o600`.
- On non-Windows, unsafe permissions throw `ظ…ظ„ظپ طھظˆظ‚ظٹط¹ ط§ظ„طھط¯ظ‚ظٹظ‚ ط؛ظٹط± ظ…ط­ظ…ظٹ`.
- On Windows, mode enforcement is structurally limited; the code path still writes `0o600` and still protects through the `wx` write flag and readable-by-owner semantics.

### 10.4 Atomic writes

- Key write uses `writeFileSync(file, ..., {mode:0o600, flag:'wx'})`.
- The `wx` flag makes the write fail if the file already exists.
- On collision, the current code throws unless the error is `EEXIST`, in which case it retries `key(directory, false)`.

Anchor write uses:

- `writeFileSync(tempfile, JSON.stringify(anchor), {mode:0o600})`
- `renameSync(tempfile, anchorPath)`

So the anchor write is atomic at the filesystem-rename level.

### 10.5 Anchor consistency

The anchor file `audit.anchor.json` contains:

- `format`
- `seq`
- `hash`
- `signature`
- `keyId`
- `schemaHash`

`checkAnchor()` validates:

- format
- seq sanity
- schemaHash match
- no truncation
- matched anchor row in the chain table

### 10.6 Partial failures

The main partial-failure risk in Option A is the gap between chain commit and anchor write.

In the current implementation, `initialize()` does:

- `BEGIN IMMEDIATE`
- create chain table
- backfill and sign legacy rows
- create triggers
- `COMMIT`
- `this.writeAnchor(auditAnchorFromSQL(port))`

So the anchor write happens **after** commit. If the process dies after commit but before anchor write, the database on next open has:

- a valid committed chain
- no anchor file
- `seq>0`

That fails closed on next open because `checkAnchor()` throws when the anchor is missing and `seq>0`.

This is the same failure mode the existing server path can hit, and it is the correct fail-closed behavior. The trade-off is availability, not integrity.

### 10.7 Process termination between commit and anchor write

This is an engineering risk, not a proven exploit in this repository:

- If it happens during admin setup under Option A, the next `admin.mjs` run or server start fails closed until the anchor is recovered.
- Recovery should not silently recreate an anchor for an unverified chain.

### 10.7a Anchor failure and recovery boundaries (Refinement E)

Failure scenario:

1. The SQLite chain transaction commits successfully.
2. Writing `audit.anchor.json` fails.
3. The next startup detects the missing or invalid anchor and fails closed.

This is security-preserving (integrity is not weakened) but creates an availability and recovery concern.

Required boundaries (no automatic recovery):

- Do not propose automatic anchor recreation.
- Do not silently re-sign an existing chain.
- Do not bypass integrity verification.
- Define the need for a documented, authorized recovery procedure.
- Require independent verification before any recovery operation.
- State that recovery behavior requires a separate design and explicit owner approval before implementation.

Documented recovery procedure requirements (for a future owner-authorized design):

- The procedure must be documented and authorized; it is not part of this design.
- Before any recovery action, independently verify the chain (sequence continuity, payload hashes, signatures, key match) without trusting the missing anchor.
- Recovery may re-emit an anchor only after that independent verification succeeds, and only through an explicit, logged, operator-initiated step.
- Recovery must not run automatically on startup or during setup.
- Recovery must not proceed if the chain is invalid, the key is missing/mismatched, or tampering is suspected.
- Any recovery mechanism requires a separate design and explicit owner approval before implementation.

Recommended recovery stance (unchanged):

- If anchor missing but chain appears present and valid, do **not** silently create an anchor without operator awareness.
- Prefer an explicit recovery path that verifies the chain first and then re-emits the anchor, or operators manually restore the anchor from a trusted backup.
- Do not auto-recover a missing anchor for an unverified or tampered chain.

I am proposing that stance; I am not implementing it.

### 10.8 Repeated command execution

- `admin.mjs init` on an already-initialized database:
  - `db.auditIntegrity` already exists
  - `new AuditIntegrity(db,{initialize:true})` is not reached
  - current owner init path would still see an existing owner and go to the repair or already-initialized branch
- This already prevents duplicate key generation for an existing chain.

### 10.9 Backup inclusion

`full-backup.mjs` already handles the case:

- If `_local_audit_chain` exists, the snapshot verifies the directory with `{anchor:false}`, captures `auditAnchor` from SQL, copies `audit-signing.key` and writes `audit.anchor.json` into the snapshot, and includes both in the manifest.
- Restore validates the directory via `verifyAuditDirectory`.

So moving initialization earlier does not change backup behavior for existing chains; it only means more databases reach the â€œchain existsâ€‌ state sooner.

### 10.10 Restore validation

`restoreFullBackup()` already calls `validateFullDirectory(...)`, which calls `verifyAuditDirectory(...)` for the audit files, and then manipulates transient tables. It does not recreate the key or anchor unless they are present in the backup.

### 10.11 Rollback to a previous application version

If operators roll back to a previous version that still expects a signed chain:

- The database already has the chain, key, and anchor.
- Older versions still verify on open.
- No incompatibility is introduced by creating the chain earlier, because the chain format is the same format the server already creates.

If operators roll back from a version with Option A to a version without it, the database still has the chain and key; the older version attaches and verifies it normally.

### 10.12 Existing installations with already-created keys

No change. The key file already exists, so `key(directory, false)` reads it. The `wx` write path is not exercised.

### 10.13 Recommendation for missing or mismatched key/anchor

- Missing key on an existing database: fail closed. Do not regenerate.
- Missing anchor on a valid existing chain: fail closed and require explicit operator recovery with chain verification.
- Mismatched key and chain: fail closed.
- Fresh database with no chain: initialize once and write anchor as part of setup.

## 11. Concurrency and Failure Analysis

### 11.0 Required concurrency scenarios and SQLite guarantees (Refinement B)

Scenarios to analyze:

1. Two simultaneous `admin.mjs init` processes on the same fresh database.
2. `admin.mjs init` running at the same time as server startup.
3. `reset-owner` running at the same time as another administrative operation.

What SQLite transaction behavior guarantees:

- `BEGIN IMMEDIATE` serializes write transactions within one database file. `LocalDatabase.batch()`, `LocalDatabase.transaction()`, `LocalAuth.transaction()`, and `AuditIntegrity.initialize()` all use `BEGIN IMMEDIATE`.
- A second writer blocks or fails with `SQLITE_BUSY` instead of corrupting the first writer's transaction.
- Migrations and audit inserts are therefore serialized at the SQLite level.

What SQLite transaction behavior does **not** guarantee:

- It does not make the whole multi-step admin setup command atomic across processes.
- It does not make `AuditIntegrity.exists()` a safe cross-process creation gate. Two processes can both observe "chain absent" before either creates it.
- It does not prevent both processes from attempting initialization; it only serializes their writes.
- It does not guarantee that a process that loses the race detaches cleanly or reports a clear error.
- It does not protect the anchor file write, which happens after the SQLite commit and is not inside the transaction.

Safe expected behavior for the second process (required):

- No signing-key replacement. If a key file already exists, `key(directory, false)` must be used and must throw on mismatch rather than regenerate.
- No chain reconstruction or re-signing of an existing chain. If `_local_audit_chain` exists, `initialize()` must not run again.
- No unprotected owner audit writes. The second process must not write `initialize-owner` or recovery events before it has attached and verified `AuditIntegrity`.
- No silent recovery from inconsistent integrity state. A second process that finds a partial or invalid chain must fail closed, not repair or rebuild it.
- Clear failure behavior if safe initialization cannot be guaranteed. The losing process must exit with a non-zero status and a clear message; it must not continue to owner init.

No new locking mechanism or runtime abstraction is added in this design. If additional synchronization is needed, it is recorded as an open design question requiring separate investigation and owner approval (see section 19).

### 11.1 Two simultaneous `admin.mjs init` processes

Risk level: real, must be considered, not currently proven as exploitable in the current code without a test.

Today, `admin.mjs` has no locking around the whole init flow. Two concurrent inits could:

- both run `migrate(db)` (migrate itself uses `CREATE TABLE IF NOT EXISTS` and batched statements inside `db.batch`, which uses `BEGIN IMMEDIATE`)
- both construct `LocalAuth`
- both attempt `initializeOwner` in transaction
- one commit succeeds and the other sees `طھظ…طھ طھظ‡ظٹط¦ط© ط§ظ„ظ…ط¯ظٹط± ظ…ط³ط¨ظ‚ظ‹ط§` and fails

Under Option A, if both processes run `new AuditIntegrity(db,{initialize:true})` concurrently before either commits the chain, there could be a race in chain creation:

- `initialize()` runs `BEGIN IMMEDIATE`
- `AuditIntegrity.exists()` checks the chain table

If both reach initialization before either creates the table, the second could attempt chain creation again. The current `initialize()` path is not guarded for concurrent duplicate initialization beyond SQLite `BEGIN IMMEDIATE` serialization. The constructorâ€™s `exists()` check is not a safe concurrency gate by itself.

This is a design risk that should be tested rather than assumed safe.

Recommended mitigation for implementation:

- Perform `AuditIntegrity` initialization once, before owner init, under the same `BEGIN IMMEDIATE` serialization that already protects batches.
- Or make init itself fail if `AuditIntegrity` already exists but is invalid, and let the winner create the chain.
- Or add an explicit â€œalready initializedâ€‌ check for admin setup that prevents a second fresh init from proceeding.

I am labeling this a required test, not a confirmed defect.

### 11.2 Two simultaneous `reset-owner` processes

Risk level: lower but still worth testing.

Today, `recoverOwner()` is transacted and checks owner existence. Only one recovery transaction should succeed; the other likely sees the same owner state and may overlap in session deletion and audit insert.

Under Option A, both processes would be post-integrity. The audit event for recovery is then signed. The more important question is whether concurrent recoveries cause inconsistent session revocation or audit noise. That is an operational concern, not a new integrity bypass.

This is a required test for clarity, not a confirmed defect.

### 11.3 A server starting while administrative initialization is running

Risk level: real for availability, low for integrity on a fresh database.

- If the server starts while admin is still initializing, the serverâ€™s `startServer()` will also reach `db.auditIntegrity || new AuditIntegrity(db,{initialize:true})`.
- If the chain is not yet created, the server would also attempt initialization.
- If the chain is being created, SQLite serialization still applies, but the two processes could race on initialization or one could attach a partially committed state depending on timing.

The safest model is:

- Admin setup and server startup should not run concurrently against the same fresh database.
- If they do, the result should still fail closed rather than produce an unsigned or partially initialized chain.

This is a required test and a required deployment-guidance note, not something I can assert as already safe without evidence.

### 11.4 Repeated initialization after a partial failure

- If `initialize()` throws, the constructor rolls back the chain transaction and throws.
- If the process dies after commit but before anchor write, the next open fails closed due to missing anchor.
- Re-running init after a failed attempt on a fresh database:
  - if the chain table was never created, `initialize()` runs again
  - if the chain table exists but anchor missing, the next constructor call would see the chain exists and skip initialization; then `verifyAuditDirectory` would fail on missing anchor

This means a failed anchor write can leave a recoverable-but-not-startable state. That is currently handled by the existing anchor-recovery test behavior: the commit is retained and `lastError` is set; subsequent operations can still insert audit rows and later recover the anchor.

For admin setup, the design should ensure that if the chain was created but anchor write failed, the setup command does not continue to owner init as if nothing happened. The recommended behavior is:

- Treat anchor-write failure during setup as a fatal setup error, because the database is now in a partially initialized integrity state.
- Do not proceed to owner init until the chain is valid and anchored.

### 11.5 SQLite locking and `BEGIN IMMEDIATE`

`LocalDatabase`:

- `batch()` uses `BEGIN IMMEDIATE`
- `transaction()` uses `BEGIN IMMEDIATE`
- `LocalAuth.audit()` runs inside `LocalAuth.transaction()`
- `AuditIntegrity.initialize()` uses `port.exec('BEGIN IMMEDIATE')`

So the critical writes are already serialized at the SQLite level. That reduces, but does not eliminate, concurrency risk across processes because SQLite serialization is per-database and does not guarantee application-level atomicity of a multi-step setup command.

### 11.6 Current `_local_audit_chain` creation behavior

`initialize()` creates the chain table unconditionally when it runs. It does not lock around the decision to create the chain across processes. That is acceptable for single-process server startup, but for concurrent admin setup it is a risk to test.

## 12. Migration and Database Impact

### 12.1 Current architecture

The audit chain is runtime-managed:

- `_local_audit_chain` table is created by `AuditIntegrity.initialize()`
- `audit_seal_*`, `audit_no_update_*`, `audit_no_delete_*` triggers are created by `AuditIntegrity.initialize()`
- `audit_chain_no_update` and `audit_chain_no_delete` triggers are created by `AuditIntegrity.initialize()`
- This is explicitly noted in `db/migrations/0.73.0_triggers.sql:103-106`, which says the append-only guard lives in `selfhost/audit-integrity.mjs` and is intentionally not duplicated in migrations.

### 12.2 Is a SQL migration necessary?

No migration is strictly necessary for Option A if the goal is purely to change setup ordering. The chain table and triggers already exist as runtime-created objects. The change is about when `AuditIntegrity.initialize(true)` is called, not about adding a new schema object.

So Option A can be implemented as an ordering/initialization change only.

### 12.3 What Option A does not require

- No new Drizzle table.
- No new `db/migrations/*.sql`.
- No PostgreSQL schema change for the SQLite path.
- No change to existing migration checksums.
- No change to existing data.

### 12.4 If a migration were later deemed necessary

If a future owner-authorized implementation decides that admin setup needs its own migration marker or integrity initialization marker, that would be a separate design decision. This design task does not propose one.

### 12.5 PostgreSQL considerations

The current SQLite audit implementation uses triggers and a user-defined seal function. The design notes indicate PostgreSQL would replace the port and trigger body, while chain format, signatures, and anchor files stay dialect-neutral. Option Aâ€™s ordering principle still applies on PostgreSQL, but the concrete initialization API may differ. This design stays SQLite-focused because that is the current administrative setup environment.

## 13. Detailed Test Matrix

I am proposing tests. I am not creating them, running them, or claiming they pass.

For each test, columns:

- ID
- Purpose
- Setup
- Action
- Expected result
- Security invariant
- Suggested location
- Type

### 13.1 Setup and ordering tests

| ID | Purpose | Setup | Action | Expected result | Security invariant | Suggested location | Type |
|---|---|---|---|---|---|---|---|
| T1 | Fresh init creates a signed first audit event | Synthetic temp SQLite; run a setup helper that does migrate, LocalAuth, AuditIntegrity init, initializeOwner | Compare audit chain before and after owner init | The `initialize-owner` row is inside `_local_audit_chain` and signed | First protected audit event is signed from the start | `tests/audit-initialization.integration.mjs` | Integration |
| T2 | AuditIntegrity exists before `initializeOwner` | Same as T1 | Assert `db.auditIntegrity` and `_local_audit_chain` exist before owner init call | Chain and triggers exist before any auth audit write | No unprotected auth audit window on fresh setup | same | Integration |
| T3 | AuditIntegrity exists before `recoverOwner` on reset-owner | Fresh DB; run reset-owner setup helper after integrity init | Run reset-owner flow | Recovery audit event is signed | Reset-owner audit is not unprotected | same | Integration |
| T4 | Initial owner audit event is signed | T1 | Verify signature and payload in `_local_audit_chain` for `initialize-owner` | Valid Ed25519 signature and matching payload | Owner init event is verifiable | same | Integration |
| T5 | Repeated init on a fresh database does not create a second chain | T1 completed; run setup helper again | Run the same init flow again | No duplicate chain creation; owner already exists error or no-op; key unchanged | No duplicate initialization or key regeneration | same | Integration |

### 13.2 Tamper and guard tests

| ID | Purpose | Setup | Action | Expected result | Security invariant | Suggested location | Type |
|---|---|---|---|---|---|---|---|
| T6 | Post-init UPDATE tamper is rejected (renamed from "pre-init update attempt") | Fresh DB with integrity initialized first; then attempt to UPDATE `_local_auth_audit` | Run malicious UPDATE | SQLite `Audit source is append-only` abort | Post-init tamper is blocked by triggers | same | Integration |
| T7 | Post-init DELETE tamper is rejected (renamed from "pre-init deletion attempt") | Same DB | Attempt DELETE on `_local_auth_audit` | SQLite abort | Post-init deletion is blocked | same | Integration |
| T8 | Pre-init legacy window: tamper before integrity is backfilled as-is, not detected as tampering | Fresh DB; tamper `_local_auth_audit` before integrity init; then initialize | Initialize integrity and verify | Chain backfills the tampered row as it exists at init time; verification passes for the backfilled value | Documents the pre-init window; does not claim backfill detects historical tampering | same | Integration |

Note: T6 and T7 prove post-initialization tamper prevention only. They do not prove anything about pre-initialization history. T8 proves that the first-time backfill reflects source rows as they exist at init time, including any pre-init alteration; it does **not** prove that backfill detects historical tampering. The current code backfills existing rows; this is the same behavior already present at first server startup. What T8 does not prove: that a pre-init tamper is detected or rejected. What T8 does prove: the chain's signed value matches the source row at init time, and the window closes for future writes.

### 13.3 Failure and closed-state tests

| ID | Purpose | Setup | Action | Expected result | Security invariant | Suggested location | Type |
|---|---|---|---|---|---|---|---|
| T9 | Invalid existing chain blocks administrative initialization | Synthetic DB with a deliberately invalid chain | Run admin setup helper | Setup fails before owner operation | Fail closed on invalid chain | same | Integration |
| T10 | Missing signing key fails closed on existing DB | Synthetic DB with chain but no key file | Run admin setup helper | Fails with missing key | No silent key regeneration | same | Integration |
| T11 | Missing anchor fails closed on existing DB | Synthetic DB with chain and key but no anchor | Run admin setup helper | Fails during verification/attach | No silent anchor creation | same | Integration |
| T12 | Anchor loss after successful init fails closed on reopen (renamed to clarify scope) | Synthetic fresh DB; initialize integrity successfully; then remove the anchor file | Remove anchor after successful init; attempt reopen | Reopen fails closed | Partial integrity state does not become trusted | same | Integration |
| T13 | Anchor-write failure during setup stops setup before owner init | Synthetic DB; replace `writeAnchor` with a throwing version during setup | Run setup helper | Setup fails before owner init | Partial integrity state is not carried into owner creation | same | Integration |

Note: T12 and T13 are distinct failure modes and must not be conflated.

- T12 simulates anchor **loss after** successful initialization (delete the anchor file). It is **not** equivalent to a crash between the SQLite commit and the anchor write. It tests post-init anchor absence, not the commit-to-anchor window.
- T13 simulates an **application-level anchor write failure** during setup by overriding the anchor-writing operation. It tests that setup stops before owner init.

Controlled test approach for the commit-to-anchor window (proposed future work, not implemented here):

- Use test-process fault injection: run the setup helper in a child process and terminate it at a controlled point between commit and anchor write; or
- Override the anchor-writing operation (`writeAnchor`) with a version that throws on first call, inside a test harness.
- Both approaches require code changes to the test harness or production code hooks and are marked as proposed future work. They are not implemented in this task. No runtime abstraction is added by this design.

T12/T13 do not prove a real crash race on Windows; they prove the fail-closed and stop-before-owner-init behaviors under controlled conditions.

### 13.4 Compatibility tests

| ID | Purpose | Setup | Action | Expected result | Security invariant | Suggested location | Type |
|---|---|---|---|---|---|---|---|
| T14 | Existing valid database compatibility | Synthetic DB with full chain, key, anchor, owner | Run admin setup helper | Reuses existing chain; no new key/anchor; owner operations continue | Existing installations not rebuilt | same | Integration |
| T15 | Legacy database without chain gets chain at setup time, same as first server startup | Synthetic DB with owner but no chain | Run admin setup helper | Chain created, legacy owner audit row signed, anchor written | Older DB reaches chain state safely; no data loss | same | Integration |
| T16 | Normal server startup still fails closed if integrity fails | Standard server startup helper | Induce integrity failure at startup | Server does not listen | Existing fail-closed preserved | `tests/selfhost-startup.integration.mjs` or augmented `http.test.mjs` area | Integration |
| T17 | Restore followed by startup verifies chain | Full backup/restore helper | Restore a database with a chain; start server | Chain verified on attach | Backup/restore validation preserved | same | Integration |

### 13.5 Concurrency and recovery tests

| ID | Purpose | Setup | Action | Expected result | Security invariant | Suggested location | Type |
|---|---|---|---|---|---|---|---|
| T18 | Concurrent init attempts | Two setup helpers against same fresh DB | Run both concurrently | One wins; other fails cleanly; no duplicate chain or key | No duplicate initialization in practice | same | Integration |
| T19 | Concurrent reset-owner attempts | Two reset flows against same DB with owner | Run both concurrently | Recovery audit events signed; session revocation consistent enough to test; no bypass | No recovery bypass | same | Integration |
| T20 | Audit event ordering and integrity verification | T1 database | Verify sequence order, previous-hash linkage, source payload match | All verified | Chain integrity preserved under setup path | same | Integration |
| T21 | Backup and restore of a database initialized via Option A | T1 database; capture full backup; restore; reopen | Verify chain, key, anchor | Chain and key identical; anchor valid | Backup/restore unchanged | same | Integration |

### 13.6 Suggested test locations

- Primary new file candidate: `tests/audit-initialization.integration.mjs`
- Startup/fail-closed candidate: augment or add near `tests/selfhost-*.integration.mjs` or `tests/http.test.mjs`
- Backup/restore candidate: near `tests/recovery-load.mjs` pattern
- These are suggestions, not file creations.

## 14. Regression and Scope Protection

The following must remain unchanged by any later implementation of Option A unless the owner explicitly authorizes otherwise.

### 14.1 Existing behaviors to preserve

- HTTP server startup and fail-closed behavior
- Server fails before listen if `AuditIntegrity` construction or verification fails
- `LocalDatabase` auto-attach and verification on open for existing chains
- Existing `_local_audit_chain` creation and trigger installation logic
- Existing signing key generation and anchor write implementation
- Existing backup/restore verification logic
- Existing `LocalAuth.audit()` behavior
- Existing owner, session, MFA, and membership behavior
- Existing `reset-owner` behavior, except that its audit event becomes signed earlier on fresh databases
- Existing approval/return/reject/reopen permissions and behavior
- Phase A closure state
- Phase B approved behavioral decisions
- Phase B remains OPEN; `finalClosure=false` remains unchanged by this design task
- No Phase C start
- No migration changes
- No schema changes unless separately authorized

### 14.2 Explicitly out of scope for this design

- Any change to approval governance
- Any change to Phase A
- Any change to Phase B closure status
- Any implementation of Option A
- Any migration
- Any test creation
- Any documentation change except this design report

### 14.3 What Option A must not do

- It must not silently replace an existing signing key.
- It must not silently recreate an existing anchor.
- It must not re-sign existing rows on a database that already has a chain.
- It must not weaken trigger guards.
- It must not allow admin setup to proceed when integrity verification fails.
- It must not introduce a second independent audit integrity initialization path.

## 15. Implementation Sequence

If the owner later authorizes implementation, the recommended sequence is:

1. Add a small isolated integration test proving the fresh-setup ordering and signed first audit event (T1, T2, T4).
2. Add tests proving guards after integrity init (T6, T7).
3. Add compatibility tests for existing valid chain reuse (T14).
4. Add legacy-without-chain backfill test (T15).
5. Add failure tests for missing key/anchor and invalid chain (T10, T11, T9).
6. Add anchor-write-failure-during-setup test (T13) and anchor-loss test (T12).
7. Add concurrency tests (T18, T19) only after the basic path is proven.
8. Implement the ordering change in `selfhost/admin.mjs` using the same `db.auditIntegrity || new AuditIntegrity(db,{initialize:true})` pattern.
9. Run the full existing audit integrity test suite and the new tests.
10. Run the full Phase B approval and notification integration tests and any relevant selfhost/http tests to ensure no regression.
11. Update progress files only after all required verification passes and owner approval.

This sequence is a recommendation, not an authorization.

## 16. Rollback Strategy

For the implementation phase, if enabled later:

- The change is limited to `selfhost/admin.mjs` ordering plus possibly a small setup helper.
- Rollback is reverting that change and re-running the same verification suite.
- Existing databases are not affected by rollback because they already have the chain.
- Fresh databases created under the new code would have a chain and key; rolling back the code still leaves those files present and valid for older code that attaches and verifies.
- If a partial implementation leaves a database with a chain but no anchor, rollback does not fix that; recovery must be explicit and verified.

## 17. Risks and Residual Limitations

### 17.1 Verified risks

- Fresh setup currently writes the first protected audit event without a chain, key, or anchor.
- Pre-init tamper can be backfilled and signed as valid once integrity is later initialized.
- A crash or failure between chain commit and anchor write can leave a valid chain without an anchor, which fails closed on next open and needs explicit recovery.

### 17.2 Unverified risks

- Concurrent admin init and server-start races are not proven here as live exploits; they are labeled as requirements for testing.
- Precise Windows process-termination timing between commit and anchor write is not proven as an exploitable window; it is treated as a design risk.
- The exact behavior of concurrent `reset-owner` session revocation and audit noise is not fully specified here; it is a required test area.

### 17.3 Residual limitations

- This design is SQLite-focused.
- This design is for the administrative setup path; it does not alter the server startup path.
- The design does not claim production operational acceptance.
- Synthetic SQLite fixtures are sufficient for design verification but are not production data.
- No SMTP delivery, external system, or company-data acceptance is in scope here.

## 18. Alternatives Considered

### 18.1 Option A â€” initialize `AuditIntegrity` in `admin.mjs` before owner writes

Selected for detailed design.

- Closes the fresh-setup auditability window.
- Reuses existing runtime initialization.
- No schema change required.
- Preserves existing fail-closed behavior.

### 18.2 Alternative: add a migration to create the chain during `migrate()`

- Would create the chain even earlier.
- Would mix runtime audit infrastructure into migration tooling.
- Is not necessary for the gap.
- Could complicate PostgreSQL divergence.
- Not recommended as the primary path.

### 18.3 Alternative: defer owner init until first server startup

- Would avoid the fresh-setup window by delaying owner creation.
- Would change the administrative contract and operational model.
- Would not be a clean â€œfixâ€‌; it would be a different product behavior.
- Not recommended.

### 18.4 Alternative: leave the current behavior and only document it

- Leaves a verified auditability gap.
- The owner has asked for a remediation design, so this is insufficient.
- Not recommended.

### 18.5 Alternative: implement a completely separate chain for admin setup

- Would create two integrity systems.
- Would increase complexity and risk.
- Not recommended.

## 19. Remaining Owner Decisions (Outside the Authorized Option A Change)

The owner has authorized Option A, implemented inline in `selfhost/admin.mjs`. The following items remain separate design decisions and are not silently included in this change:

1. Whether to add admin-level concurrency protection now or treat it as future test-driven work.
2. Whether to define a separately authorized anchor-recovery procedure for the crash-between-commit-and-anchor case.
3. Whether the documented treatment of legacy pre-chain owner databases is acceptable as â€œsame first-start behavior, earlier.â€‌
4. Whether any PostgreSQL-specific initialization behavior should be designed now or later.

## 20. Final Recommendation

**Verdict: OPTION A IMPLEMENTED AND CI-VERIFIED â€” PHASE B OPEN**

Reason:

- The gap is verified and narrow: the fresh administrative setup path writes the first protected audit event before `AuditIntegrity` exists.
- The server path already fails closed and already initializes or attaches `AuditIntegrity` before listen.
- Option A closes the gap by reusing the existing initialization pattern in `selfhost/admin.mjs` after migrations and before owner init or reset-owner recovery.
- It does not require new migrations or schema changes.
- It does not silently replace keys or anchors on existing installations.
- It preserves existing fail-closed, backup/restore, and server behavior.
- The new admin integration is verified by `tests/audit-initialization.integration.mjs` (58 checks) and GitHub Actions run #52060243050.

Implementation applied:

- Validate the command (`init` or `reset-owner`) before opening the local runtime/database, so an invalid command has no database side effect.
- Run `migrate(db)` before constructing `LocalAuth(db)`.
- Obtain the existing `db.auditIntegrity` instance or initialize one with `new AuditIntegrity(db,{initialize:true})`.
- Call `verify()` and stop before either owner operation unless the result is valid.
- Preserve existing owner initialization, recovery, membership repair, password prompts, and optional MFA reset behavior.

Verification status (updated after CI run #52060243050):

- JavaScript/TypeScript checks: PASS in CI run #52060243050 (`npx tsc --noEmit`, `npm run build:docker`); local syntax check was not run in this environment.
- Targeted admin integration tests: RUN - `bun tests/audit-initialization.integration.mjs` passed (58 checks, exit 0).
- GitHub Actions: PASS - run #52060243050 for commit `1360287` completed successfully and covered `tsc`, lint, the coverage suite with the new tests, Docker build, and HTTP checks.
- No production database migration or deployment was performed.
- Add integration tests for fresh-setup ordering, signed first audit event, post-init guards, existing-chain reuse, legacy backfill, missing key/anchor/invalid chain failures, and anchor-failure handling.
- Verify against the existing audit integrity test suite and relevant Phase B and selfhost integration tests.
- Do not change migrations, schema, PostgreSQL implementation, or existing runtime audit logic unless separately authorized.

Targeted verification of remaining unverified paths (T9-T13, T16-T19) completed:

- T9 (invalid chain blocks init): PASS - fails closed.
- T10 (missing signing key): PASS - fails closed, no silent key regeneration.
- T11 (missing anchor): PASS - fails closed, no silent anchor creation.
- T12 (anchor loss after init): PASS - fails closed on reopen.
- T13 (anchor-write failure): PASS - throws before owner init; corrected expectation: after writeAnchor throws, COMMIT already ran, so chain+key persist and AuditIntegrity attaches on reopen; chain remains valid (no "missing anchor" throw).
- T16 (server startup fail-closed): PASS - invalid chain/key/anchor each fail closed.
- T17 (restore + startup verifies chain): PASS - restored chain valid, gating passes.
- T18 (concurrent init): PASS - one succeeds, other fails cleanly; final chain valid, single owner.
- T19 (concurrent reset-owner): PASS - final chain valid (3 events).

- T14 (existing valid DB compatibility): PASS - admin init refuses reinit; chain/key/anchor unchanged; verify valid; single owner preserved.
- T15 (legacy DB without chain backfill): PASS - admin init creates chain; legacy audit row signed; key and anchor written.
- T20 (event ordering and integrity verification): PASS - seq ordered, previous-hash linkage, source payload match.
- T21 (backup/restore of Option A DB): PASS - restored chain valid; events/hash/key/anchor identical.

Persistent automated coverage (added in this task):

- Permanent test file: `tests/audit-initialization.integration.mjs`.
- Historical temporary probes are NOT repository tests and are not committed; the scenarios above are now covered by the permanent file.
- Covered test identifiers: T9, T10, T11, T12, T13, T14, T15, T16, T17, T18, T19, T20, T21.
- Exact command: `bun tests/audit-initialization.integration.mjs` (or `node tests/audit-initialization.integration.mjs` where node is Bun 1.4.2).
- Runtime/environment: Bun 1.4.2 on Windows, temp directories only, synthetic data.
- Result: 58 checks passed, exit code 0.
- Directly affected existing test: `bun selfhost/audit-integrity.test.mjs` -> 21 signed audit checks passed, exit code 0.
- T13 covered behavior: writeAnchor failure occurs after COMMIT; chain table and signing key persist; owner init prevented; reopen attaches AuditIntegrity; verify() valid with events=0; no "missing anchor" exception.

Phase B remains OPEN; finalClosure=false.

Remaining open items for the owner:

- Concurrency protection for concurrent admin init and server start.
- Explicit anchor-loss recovery guidance, if desired.
- Whether PostgreSQL setup initialization should be designed now or later.
- Synthetic integration tests T9-T21 verified via permanent test tests/audit-initialization.integration.mjs (58 checks).
- Phase B remains OPEN; finalClosure=false.

## Appendix A: Evidence commands used in this design task

All commands were run from the project root.

1. Git state:
   - `git status`
   - `git branch --show-current`
   - `git rev-parse HEAD`
   - `git log origin/main --oneline -1`
   - `git log --oneline --left-right main...origin/main`

   Results:
   - `HEAD`: `75ddc6a`
   - `origin/main`: `75ddc6a`
   - Working tree: clean
   - No difference between local and remote main.

2. Progress files:
   - `docs/PROGRESS_STATE.json`
   - `docs/IMPLEMENTATION_PROGRESS_AR.md`

   Results:
   - `finalClosure: false`
   - `currentPhase` unchanged from the documented Phase B record
   - No change introduced by this task.

3. Existing test suite:
   - `bun selfhost/audit-integrity.test.mjs`

   Result:
   - Exit `0`
   - `21 signed audit checks passed`

4. Fresh-setup probe before integrity:
   - `bun selfhost/probe-design-check.mjs` (then deleted)

   Result:
   - After migrate + `LocalAuth` + `initializeOwner` + `bootstrapWorkspace`, before `AuditIntegrity`:
     - `_local_auth_audit` rows: `1`
     - `_local_audit_chain` table exists: `false`
     - `audit_%` trigger count: `0`
   - After `new AuditIntegrity(db,{initialize:true})` and verify:
     - `valid: true`
     - `events: 1`
     - chain rows: `1`

5. Pre-init tamper probe:
   - `bun selfhost/probe-tamper-design-check.mjs` (then deleted)

   Result:
   - After tampering `initialize-owner` to `PRE-INIT-TAMPER` before integrity and then initializing:
     - `valid: true`
     - `events: 1`
     - The tampered source was incorporated into the chain, matching the current backfill behavior

6. Anchor-tamper probe:
   - `bun selfhost/probe-anchor-design-check.mjs` (then deleted)

   Result:
   - Inconclusive by construction: the tamper attempt hit the append-only guard before reaching the anchor check. I did not retune this probe and did not run it again. The missing-anchor-fails-closed behavior is treated as verified from code and existing tests rather than from this probe.

All three temporary probe files were removed. No project file was created or modified except this design report.

## Appendix B: Classification legend

- Verified fact: read from current source or observed from an executed command or probe on this checkout.
- Inference: logical conclusion from verified facts, but not itself directly executed here.
- Recommendation: suggested action for a future owner-authorized task.
- Open question: item left for the owner.
- Unverified assumption: statement that has not been proven in this task and should not be treated as established.

This document contains all four classes and labels them in context.
