# AeroPlan — Findings Register (Phase 1 Audit)

Read-only audit at `485ff7707a7cf82a84124b0c42353f73cbb3ca15` (2026-12-27). No repair was implemented.

**Legend:** **Verified** = confirmed by source inspection and/or executed command/test; **Potential risk** = source-level risk whose exploit/trigger depends on deployment or future use and was not demonstrated; **Recommendation** = improvement.

**Severity summary:** P0: 0 verified. P1: F-01, F-02, F-03 (potential). P2: F-04–F-15. P3: F-16–F-18.

For every finding, the repair plan answers: what must change, why, how, affected files/DB objects, what could break, how to test, expected result.

---

## F-01 — No foreign key constraints or cascading rules in SQLite or PostgreSQL schemas

- **Severity:** P1
- **Type:** Verified defect (architecture/data integrity)
- **Problem:** All 26 application tables rely on application code for relational integrity. No `FOREIGN KEY`/`REFERENCES` constraint exists in any SQLite migration or in `drizzle/pg/0001_initial.sql`. There are no cascading delete/update rules. Links between modules are stored as text IDs inside JSON (`data`) or loose columns.
- **Location:** `drizzle/*.sql` (all tables), `drizzle/pg/0001_initial.sql`, `db/schema.ts`; example relationships: `planning_items.data.installation.aircraftId`, `corrections.target_id`, `flights.aircraft_id`, `document_versions.document_id`, `approval_bindings.target_id`.
- **Evidence:** `grep` count of `FOREIGN KEY|REFERENCES` across `drizzle/*.sql` = 0 and `grep -c "FOREIGN KEY" drizzle/pg/0001_initial.sql` = 0. `selfhost/storage.mjs` sets `PRAGMA foreign_keys=ON`, which has no effect with no declared FKs. `tests/pg-schema.test.mjs` passes 14 checks covering 26 tables/36 indexes but does not require FKs.
- **Root cause:** Schema evolved as document/JSON aggregates plus specialist tables; referential checks were implemented in route/helper guards (`lib/domain.ts` `newDependencies`, `commitDomain`, ETag guards) instead of DDL.
- **Affected modules:** records/aircraft, planning, corrections, flights, documents, approvals, components, compliance, backup/restore, imports.
- **Operational impact:** Direct SQL edits, imports, restore edge cases, future route mistakes, or deletes can create orphaned rows/dangling references. Aviation records could point to a deleted aircraft/document/approver without a DB error. Integrity depends entirely on application code paths being correct.
- **Proposed solution:** Introduce FKs in stages: (1) enforce existing relational columns with clear parent tables (`flights.aircraft_id`, `corrections.target_id` where kind maps to table, `document_versions.document_id`, `members.workspace_id`, `approval_bindings.workspace_id`); (2) define delete policy (RESTRICT for audit/records, cascade only for safe child rows); (3) add integrity audit queries and repair tooling for existing data before enabling constraints; (4) keep JSON target references validated by triggers/application until normalized.
- **Dependencies and risks:** Depends on F-08 (migration runner/metadata repair). Existing DBs may already contain orphans; enabling constraints without cleanup will fail startup. Must not break backup/restore (restore_rows may reference missing rows). PostgreSQL parity must be updated together.
- **Recommended verification tests:** Migration upgrade test from an existing DB with representative data; orphan-detection report asserting 0 orphans before constraint enable; attempted insert/update/delete of referenced rows fails as designed; cascade behavior tests; backup→restore→verify; `tests/pg-schema.test.mjs` updated for FK parity; full regression suites (`gap*`, `approval-*`, `advanced`, `aircraft-*`, `component-*`).
- **Repair plan:**
  - **What:** add FK clauses/indexes and documented delete rules; add pre-migration orphan cleanup/check.
  - **Why:** database-enforced integrity for aviation records.
  - **How:** new Drizzle migration + PG candidate update; convert `applySqlMigrations` checks; validation script.
  - **Files/DB objects affected:** `drizzle/*.sql` (new migration), `drizzle/pg/0001_initial.sql`, `db/schema.ts`, `tests/pg-schema.test.mjs`, affected route write paths if cleanup needed.
  - **Could break:** startup on legacy DBs with orphans; tests that insert synthetic rows without parents; backup/restore of partial snapshots.
  - **Test:** as above; **Expected:** clean upgrade, FK violations rejected, all existing tests and restore drill pass.

---

## F-02 — Cloudflare/D1 path lacks signed audit chain, anchor, and append-only audit triggers

- **Severity:** P1
- **Type:** Verified defect (audit integrity coverage gap)
- **Problem:** `AuditIntegrity` (signed `_local_audit_chain`, Ed25519 seal UDF, `audit_%` append-only triggers, anchor file) is implemented and constructed only in the self-host Node/SQLite runtime (`selfhost/storage.mjs`, `selfhost/server.mjs`, `selfhost/admin.mjs`). The Cloudflare Workers/D1 path (`worker/index.ts`, `app/api/**` via `env.DB`/Drizzle) never constructs it. `db/migrations/0.73.0_triggers.sql` lines 103–106 explicitly states audit append-only protection is left to the self-host audit-integrity layer.
- **Location:** `worker/index.ts`; `app/api/data/route.ts` (and all routes inserting `audit`); `selfhost/audit-integrity.mjs`; `db/migrations/0.73.0_triggers.sql`.
- **Evidence:** Search shows `AuditIntegrity` imported/used only in `selfhost/` (server, storage, admin, tests). `worker/index.ts` calls Vinext handler directly; `app/api` files import `env` from `cloudflare:workers` and use D1; no audit initialization or verify call exists in the worker path. `docs/PHASE_B_COMPLETE_OWNER_REVIEW_REPORT.md` (2026-12-26) also records that audit triggers are runtime-created and that `admin.mjs` previously had a window (Option A fixed only the self-host `admin.mjs`). `tests/audit-initialization.integration.mjs` and `selfhost/audit-integrity.test.mjs` use `LocalDatabase`/SQLite only.
- **Root cause:** Audit integrity was designed as SQLite dialect infrastructure (UDF + triggers + local anchor file) under `selfhost/`. The platform/D1 deployment was not given an equivalent mechanism or an explicit disablement guard.
- **Affected modules:** audit, authentication audit (`_local_auth_audit` on self-host), all modules writing audit rows, admin initialization, backup/restore, compliance/approval evidence on D1.
- **Operational impact:** If AeroPlan runs on Cloudflare/D1, the `audit` table has no append-only trigger, no hash chain, no signature, no anchor, and `initialize-owner` audit has no signed chain. Tampering with audit rows is not detectable by the product. Deployment-dependent audit guarantee is a compliance risk.
- **Proposed solution:** Owner decision first: either (a) declare Cloudflare/D1 unsupported for regulated production until an equivalent D1 audit mechanism is implemented and tested, or (b) implement a D1-native audit integrity layer (hash chain + signature via WebCrypto, append-only enforcement in application/DB, anchor storage in durable storage with independent key) and construct/verify it before any audit write (including admin/setup path), with fail-closed guards. Keep self-host behavior unchanged.
- **Dependencies and risks:** Depends on deployment target decision (F-03). D1 has different transaction/trigger/UDF capabilities; anchor storage in R2/KV needs its own durability/failure model; key management is F-07. Implementing triggers on D1 requires a D1 migration path (F-08).
- **Recommended verification tests:** D1-specific integration test (miniflare/emulated D1) proving audit row insert is chained/signed and update/delete is rejected; tamper detection; fresh setup audit row signed; restart verification; missing/invalid key/anchor fail closed; backup/restore or export verification; if D1 is declared unsupported, a deployment guard test asserting startup/health refuses protected operation without audit integrity.
- **Repair plan:**
  - **What:** add D1 audit integrity or a fail-closed deployment restriction.
  - **Why:** audit trail must not silently lose integrity on a supported deployment.
  - **How:** WebCrypto sign/verify + D1 schema/migration + startup validation + tests; or explicit guard in `worker/index.ts`.
  - **Files/DB objects affected:** `worker/index.ts`, `lib/` audit adapter, `drizzle/pg`/D1 migrations, `app/api` audit writes, docs/ops config.
  - **Could break:** D1 write latency/permissions; existing audit rows need backfill semantics; startup if key/anchor unavailable (intended fail-closed).
  - **Test:** emulated D1 test + existing self-host tests; **Expected:** same integrity guarantees on every supported path, or explicit refusal.

---

## F-03 — Identity-header trust outside self-host is deployment-conditional

- **Severity:** P1 (potential risk; not demonstrated)
- **Type:** Potential risk (authentication architecture)
- **Problem:** `lib/access.ts` derives user identity from `oai-authenticated-user-id` / `oai-authenticated-user-email` headers. In the self-host gateway, client-supplied `oai-*`, `x-oai-*`, `x-forwarded-*`, `Forwarded`, and `x-vinext-*` headers are deleted and the gateway injects verified session identity (`selfhost/server.mjs` lines ~380–390). `worker/index.ts` does not strip or validate these headers; it relies on the hosting platform to inject trusted identity and remove client values. `selfhost/http.test.mjs` confirms forged headers without a session are rejected on self-host (401 test).
- **Location:** `lib/access.ts` lines ~14–15; `selfhost/server.mjs` header strip/inject block; `worker/index.ts` `fetch()`.
- **Evidence:** Source inspection as above. `selfhost/http.test.mjs` line 85 sends forged `oai-authenticated-user-id`/email and expects 401; lines 196/207 show cookie + headers behavior. No equivalent header-stripping code exists in `worker/index.ts`.
- **Root cause:** Identity is delegated to the hosting platform for the worker runtime; the app assumes the platform strips client spoofed headers. This assumption is not enforced in repo code or tested for alternative deployments.
- **Affected modules:** authentication/authorization (`access.ts`), all API routes, member provisioning (`AEROPLAN_OWNER_EMAIL`), workspace authorization.
- **Operational impact:** If the Worker is deployed behind a proxy/platform that forwards client `oai-*` headers unchanged, an attacker could impersonate any user ID/email (including owner) and gain permissions. On the standard platform or self-host path, the risk is mitigated by platform behavior or gateway stripping, but the guarantee is external.
- **Proposed solution:** Treat identity headers as internal-only: strip client `oai-*`/`x-oai-*`/`x-forwarded-*` at the worker entrypoint and add an explicit trusted-identity adapter/secret-protected header from the platform, or enforce a deployment check; document the trust boundary. Add deny-by-default for untrusted header sources.
- **Dependencies and risks:** Must not break the existing hosting platform's identity injection (needs its contract verified); coordinate with F-02 deployment decision. Risk of locking out valid users if stripping occurs after platform injection — implement at correct layer and test.
- **Recommended verification tests:** Worker/edge test sending forged `oai-authenticated-user-id`/email without platform identity must return 401/403; valid platform-injected identity still works; owner provisioning only from configured `AEROPLAN_OWNER_EMAIL`; self-host forged-header tests continue to pass; authorization denial tests across roles.
- **Repair plan:**
  - **What:** enforce trusted identity source at every ingress.
  - **Why:** header-based identity must be provably non-spoofable.
  - **How:** strip incoming identity/forwarded headers in worker; inject only from verified platform binding/session; add tests; document deployment requirement.
  - **Files/DB objects affected:** `worker/index.ts`, `lib/access.ts`, `selfhost/server.mjs` (unchanged if self-host already correct), `selfhost/http.test.mjs`, docs.
  - **Could break:** authentication on Cloudflare test harness if platform injection relies on headers; update test harness accordingly.
  - **Test:** forged-header tests per runtime; **Expected:** forged identity rejected; legitimate identity accepted.

---

## F-04 — JSON-blob domain model lacks comprehensive DB-level validation

- **Severity:** P2
- **Type:** Verified defect (data quality / maintainability)
- **Problem:** Core business entities (`records`, `planning_items`, `extension_items`, `corrections`, `accomplishments`, `approval_bindings`, etc.) store their fields in a single JSON `data` text column. Only a subset of invariants is enforced by triggers (`db/migrations/0.73.0_triggers.sql`: component identity for some kinds, installation overlap/active/dates/status, applicability invariants, append-only history/exceptions). Other JSON fields (aircraft hours/counters, task links, document links, directive fields, lease/settlement fields) are validated only in application code.
- **Location:** `db/schema.ts`; `drizzle/*.sql`; `db/migrations/0.73.0_triggers.sql`; `db/migrations/0.74.0_ad_compliance_history.sql`; validation helpers in `lib/*`.
- **Evidence:** Schema columns are mostly `data TEXT NOT NULL`; triggers exist only for listed kinds; `json_extract` used in triggers/routes for ad-hoc checks; integration tests and route guards cover many paths but direct DB/import/restore bypasses them.
- **Root cause:** Flexible JSON model chosen for rapid domain evolution; validation implemented at API layer; triggers added reactively for selected invariants.
- **Affected modules:** records/aircraft/tasks, planning, components, directives/compliance, leases, documents, approvals, ingestion/import/ETL.
- **Operational impact:** Invalid/unsupported JSON values can enter through imports, restores, or direct SQL; cross-field invariants may be violated; future schema normalization is harder; queries rely on JSON extraction indexes.
- **Proposed solution:** Define a validation matrix per entity (`lib` schema + server-side validation), add SQLite `CHECK`/triggers for critical fields where feasible, normalize high-value entities into typed columns/tables (see F-01), and validate imports/restore against the same schema. Keep backward compatibility for existing JSON.
- **Dependencies and risks:** Depends on F-08 migration path and F-01 staging. Adding checks may reject legacy rows; needs data-cleanup/backfill plan. Avoid duplicating validation logic in two inconsistent places.
- **Recommended verification tests:** Entity valid/invalid matrix tests via API and direct DB; import/ETL invalid-record rejection; restore validation; trigger tests for each critical invariant; regression of existing integration suites.
- **Repair plan:**
  - **What:** add validation matrix + targeted DB checks/triggers and normalization.
  - **Why:** prevent corrupt records entering via all paths.
  - **How:** shared schema validation in `lib/` and triggers in migrations; import/restore reuse.
  - **Files/DB objects affected:** `lib/*` validators/routes, `db/migrations`, `drizzle/*`, `selfhost/migrate.mjs`, `selfhost/full-backup.mjs`.
  - **Could break:** legacy data that violates new rules; import flows; tests with partial fixtures.
  - **Test:** as above; **Expected:** invalid data rejected consistently, existing valid data accepted.

---

## F-05 — Monolithic inline-SQL route handlers and uneven service separation

- **Severity:** P2
- **Type:** Verified defect (maintainability/reliability risk)
- **Problem:** Many API handlers combine validation, SQL, workflow state transitions, notificaton/audit writes, and CSV/PDF rendering in one file with very long statements and duplicated logic. 77 route handlers total 4,918 lines; `app/api/operations/route.ts` (147 lines) alone handles flight listing, correction metrics/CSV/PDF export, counter version reconciliation/CSV, correction creation, delegation, reversal, backfill, save, return/reopen, and approval transitions.
- **Location:** `app/api/operations/route.ts`, `app/api/ingest-tokens/route.ts` (355 lines), `app/api/ingest/oooi/route.ts` (311), `app/api/imports/route.ts` (269), `app/api/execution/route.ts` (192), `app/api/airworthiness-directives/publications/route.ts` (179); contrasted with helpers in `lib/` (`lib/domain.ts`, `lib/record-write.ts`, `lib/approval-policy.ts`).
- **Evidence:** Route line counts; reading `app/api/operations/route.ts` and `app/api/data/route.ts` shows inline SQL, business rules, and presentation in handlers; duplicated `env.DB!.prepare(...).bind(...)` patterns and error handling.
- **Root cause:** Product grew incrementally; some flows extracted to `lib/` while others stayed in routes.
- **Affected modules:** all API modules; highest: operations, ingestion, imports, execution, directives.
- **Operational impact:** Higher defect risk, slow review/onboarding, harder targeted testing, risk of inconsistent behavior/authorization between similar routes; long single lines reduce Git review quality.
- **Proposed solution:** Behavior-preserving extraction: move domain operations into `lib/` services (input validation, authorization, transaction plan), keep route handlers thin; add request/response contract tests before/after; do not change behavior or permissions during extraction.
- **Dependencies and risks:** Must preserve Phase B semantics and existing tests; large diff risk; coordinate with F-06 approval consolidation; no schema change required.
- **Recommended verification tests:** Existing route integration tests must pass unchanged; add characterization tests per extracted handler; API contract test (`tests/api-contract.test.mjs`); role matrix test; i18n/error status assertions.
- **Repair plan:**
  - **What:** extract services and shared helpers incrementally.
  - **Why:** reduce defect surface and duplication.
  - **How:** one route at a time behind characterization tests.
  - **Files/DB objects affected:** `app/api/**/route.ts`, `lib/*` (no DB objects).
  - **Could break:** subtle behavior/status/error message changes; tests with exact messages.
  - **Test:** full targeted suites; **Expected:** identical API behavior with smaller handlers.

---

## F-06 — Multiple parallel approval engines (Phase B still OPEN)

- **Severity:** P2
- **Type:** Verified architectural risk
- **Problem:** Approval semantics live in several places: generic `workflowTransition` + `approval-policy.policyGate`/`orderedApproverGate`, task approval engine (`lib/task-approval.ts`, `lib/task-approval-store.ts`), compliance workflow (`lib/compliance-workflow.ts`), release acceptance (`app/api/acceptance/route.ts`), plus per-route branches. Rules (submitter independence, status codes, return/reject/reopen) are partly duplicated.
- **Location:** `lib/permissions.ts`, `lib/approval-policy.ts`, `lib/task-approval.ts`, `lib/compliance-workflow.ts`, `app/api/acceptance/route.ts`, routes `programs/control/operations/planning/execution`.
- **Evidence:** Multiple distinct transition functions; Phase B owner report records OPEN status and notes specialized engines; `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md` says route review was not exhaustive. Tests are extensive but spread across many files.
- **Root cause:** Specialized engines for tasks/compliance/acceptance plus a generic policy layer evolved separately; no single approval service abstraction.
- **Affected modules:** approvals, tasks, AD/component compliance, release acceptance, execution, programs, control, operations, planning, notifications.
- **Operational impact:** Risk that a future change or unexamined route diverges from approved governance rules; Phase B closure depends on comprehensive review; harder audit evidence.
- **Proposed solution:** Document an authoritative approval state machine and conformance matrix; extract shared helpers where safe; add route-level authorization matrix checks; keep specialized engines only where justified and test parity properties across engines. Do not change permissions/semantics without owner approval.
- **Dependencies and risks:** Depends on Phase B owner closure decision and existing tests; behavior changes risk breaking frozen policies/reassignment audit. Coordinate with F-05.
- **Recommended verification tests:** Existing Phase B suites (gap1–6, opening-status-return, schedule-variation-return, named-chain-return-reopen, notification-transport, approval-*), plus cross-engine parity tests for independence/status codes/return/reopen; role-matrix tests.
- **Repair plan:**
  - **What:** converge/document approval engines; close Phase B evidence gaps.
  - **Why:** one consistent approval governance model.
  - **How:** conformance matrix + targeted extraction + tests, preserving behavior.
  - **Files/DB objects affected:** `lib/permissions.ts`, `lib/approval-policy.ts`, task/compliance/acceptance modules, routes, tests/docs.
  - **Could break:** approval flows and frozen bindings; permissions semantics.
  - **Test:** full approval suites + parity tests; **Expected:** identical approvals across engines and green Phase B tests.

---

## F-07 — Audit key and anchor stored beside the database in the data directory

- **Severity:** P2
- **Type:** Potential risk (audit key management)
- **Problem:** The Ed25519 signing key (`audit-signing.key`) and anchor (`audit.anchor.json`) are written in `path.dirname(db.filename)` — the same data directory as `aeroplan.sqlite` (and local objects). The key file mode is 0o600, but POSIX mode checks are skipped on `win32`. The external full-backup encryption key is separate; however, anyone with filesystem access to the data volume has both DB and signing key/anchor, so they can alter audit rows and re-sign/re-anchor.
- **Location:** `selfhost/audit-integrity.mjs` `key(directory, create)` (`path.join(directory,'audit-signing.key')`), `writeAnchor` (`audit.anchor.json.tmp`/rename); `selfhost/runtime.mjs` data directory; `selfhost/full-backup.mjs` includes key/anchor in snapshot.
- **Evidence:** Source inspection; key creation with `mode:0o600, flag:'wx'`; `modeUnsafe` check gated by `process.platform!=='win32'`; anchor temp file in same directory; docs design states key path `<database-directory>/audit-signing.key`.
- **Root cause:** Self-contained backup/restore simplicity; anchor and key co-located with DB.
- **Affected modules:** audit integrity, backup/restore, key management, Docker volume security.
- **Operational impact:** Audit signatures protect against DB-file-only tampering, not against an actor with write access to the data volume/host. Windows key permissions are not enforced, increasing exposure on shared hosts. Restore requires the same key (good for integrity, but loss of key blocks verification/restore).
- **Proposed solution:** Support external/secret-managed signing key (env/file outside data dir/secret store) with a documented migration path; keep backup key inclusion as an option; add integrity checks and key rotation/recovery procedure design; explain threat model (DB-only vs host-level compromise). Do not silently regenerate keys/anchors.
- **Dependencies and risks:** Depends on deployment/ops decision and backup design; moving key requires careful migration of existing installs and restore compatibility; misconfiguration could make records unverifiable (must fail closed, not auto-create).
- **Recommended verification tests:** Existing audit chain tests; key outside data dir + restart/backup/restore; key lost/mismatch fail-closed; anchor missing fail-closed; Windows permission test/limitation documented; export verify with trusted public key.
- **Repair plan:**
  - **What:** externalize signing key option and harden key handling.
  - **Why:** separate audit trust root from DB volume.
  - **How:** configurable key location/secret source, migration tool, docs, tests.
  - **Files/DB objects affected:** `selfhost/audit-integrity.mjs`, `selfhost/full-backup.mjs`, `selfhost/runtime.mjs`, config/docs/ops scripts.
  - **Could break:** existing installs if key path changes; backup/restore tests; permissions.
  - **Test:** as above; **Expected:** key outside volume verifies; missing key fails closed; backups restore correctly.

---

## F-08 — Migration metadata drift and fragile SQL trigger runner; no D1 SQL migration path

- **Repair status (2026-12-27):** Repaired in commit `5f04776` and CI-verified by GitHub Actions run `52113733284` (success). `selfhost/migrate.mjs` now uses `db/migrations/manifest.json`, fail-closed checksum and order preflight, and one transaction per migration file with its ledger row; `drizzle/meta/_journal.json` lists `0000`–`0020`; missing snapshots after `0008` are documented in `drizzle/meta/README.md`. D1 remains preview-only under `docs/DEPLOYMENT_TRUST_DECISION.md`, so no D1 runner is claimed. Details and limits: `docs/MIGRATION_RUNNER_GATE.md`. The original audit text below is kept as history.
- **Severity:** P2
- **Type:** Verified defect (migration reliability)
- **Problem:** (a) `drizzle/meta/_journal.json` has 9 entries (0000–0008) while 20 SQL migration files exist (0009–0020 missing from journal/meta). (b) `applySqlMigrations()` splits `db/migrations/*.sql` with regex (`\n\s*\n`, `(?=CREATE\s+TRIGGER)`) and only enqueues pieces containing exactly one `CREATE TRIGGER` — other statements are silently ignored. (c) No call to `applySqlMigrations` exists outside `selfhost/migrate.mjs`; the Cloudflare/D1 worker has no SQL trigger migration runner in the repository.
- **Location:** `drizzle/meta/_journal.json`, `drizzle/*.sql`, `selfhost/migrate.mjs` lines 146–151, `worker/index.ts`.
- **Evidence:** Python parse: journal entries 9, last tag `0008_redundant_dust`; SQL files count 20; grep for `applySqlMigrations|db/migrations` finds only `selfhost/migrate.mjs` and tests. `tests/pg-schema.test.mjs` validates candidate SQL only, not the D1 runner.
- **Root cause:** Manual SQL migrations added after Drizzle metadata stopped being regenerated; regex runner written for the existing trigger-only files; D1 migrations handled outside repository/not documented in code.
- **Affected modules:** migrations, schema parity, D1 deployment, backup/restore schema validation, tests (`components-registry`, `settings-upgrade`, `storage.test` count migrations).
- **Operational impact:** Drift between generated metadata and actual schema; future migration containing comments/other statements may be partially skipped (silent schema gaps); D1 may lack triggers/invariants present in self-host SQLite, causing environment-specific behavior.
- **Proposed solution:** Regenerate/repair Drizzle metadata or explicitly document manual migrations; replace regex parsing with a deterministic migration loader (explicit statement splitting with tested SQL grammar or a migration manifest); add D1 migration execution path/documentation; add a schema-drift test comparing expected tables/indexes/triggers across SQLite, PG candidate, and D1.
- **Dependencies and risks:** Must not change already-applied migration checksums (would fail `Applied migration checksum changed`); fixing journal/meta must not cause Drizzle to generate conflicting diffs. Coordinate with F-01/F-04 new migrations.
- **Recommended verification tests:** Migration from empty DB and from previous release; checksum guard; trigger presence assertions; idempotent re-run; D1 migration test or documented gate; `tests/pg-schema.test.mjs`; `tests/storage.test.mjs` migration count; `tests/components-registry.integration.mjs`.
- **Repair plan:**
  - **What:** deterministic migration system + metadata alignment + D1 path.
  - **Why:** prevent silent schema gaps and drift.
  - **How:** manifest/explicit parser; update journal/meta; add drift tests; document D1.
  - **Files/DB objects affected:** `drizzle/meta/*`, `selfhost/migrate.mjs`, new migrations, `worker/index.ts`/deploy config, tests.
  - **Could break:** existing checksum history or upgrade order; test expectations of migration count.
  - **Test:** as above; **Expected:** identical schema on fresh and upgraded DBs; no silent skips; D1 path explicit.

---

## F-09 — Auth/security tables created imperatively outside the migration runner

- **Repair status (2026-12-27):** Implemented locally: `db/migrations/0.75.0_auth_baseline.sql` creates the 10 self-host auth/security tables and the SCIM token index through the F-08 runner, and runtime DDL was removed from `auth.mjs`, `mfa.mjs`, `sso.mjs`, `scim.mjs`, and `runtime.mjs`. Local checks: `tests/auth-schema-baseline.test.mjs` 51, plus related auth and upgrade suites. CI verified by GitHub Actions run 52152857590 (run #990, 2026-12-27) for commit `cb77fe9a`; F-09 is `software_verified`. Details: `docs/AUTH_SCHEMA_BASELINE.md`. The original audit text below is kept as history.
- **Severity:** P2
- **Type:** Verified architectural risk
- **Problem:** `_local_users`, `_local_auth_meta`, `_local_auth_audit`, `_local_sessions`, `_local_enrollment`, `_local_login_limits`, `_local_mfa`, `_local_sso`, `_local_sso_state`, `_local_scim_tokens` are created with `CREATE TABLE IF NOT EXISTS` inside `selfhost/auth.mjs`, `mfa.mjs`, `sso.mjs`, `scim.mjs` constructors/methods, not through the migration runner or Drizzle schema. Changes to their columns rely on ad-hoc code and are not covered by `_local_migrations` checksums.
- **Location:** `selfhost/auth.mjs` (`CREATE TABLE IF NOT EXISTS ...`), `selfhost/mfa.mjs`, `selfhost/sso.mjs`, `selfhost/scim.mjs`; compare `selfhost/migrate.mjs`.
- **Evidence:** grep of CREATE TABLE IF NOT EXISTS lists those tables in auth modules; `db/schema.ts`/`drizzle/*.sql` do not include them (except workspace/members/audit application tables).
- **Root cause:** Auth subsystem evolved with inline schema bootstrap; migration runner covers Drizzle + trigger files only.
- **Affected modules:** authentication, sessions, MFA, SSO, SCIM, backup/restore, upgrades.
- **Operational impact:** Schema drift between versions/environments if an upgrade adds columns only in code without ALTER migration; backup/restore validation/schemaHash only covers audit-related tables; harder to audit schema history.
- **Proposed solution:** Move auth-table DDL into versioned migrations (with baseline migration matching current schema) or add an explicit schema-version check at startup; keep idempotent creation as compatibility fallback; add tests for upgrade from older DBs.
- **Dependencies and risks:** Existing DBs already have tables; new migration must be idempotent (`IF NOT EXISTS`) and not rewrite data; auth failures lockout risk if bootstrap breaks. Coordinate with F-08.
- **Recommended verification tests:** Fresh DB create; upgrade from DB at older version; repeated initialization idempotent; backup/restore + login/MFA/SSO/SCIM smoke tests; `selfhost/accounts.test.mjs`, `mfa.test.mjs`, `sso.test.mjs`, `scim.test.mjs`.
- **Repair plan:**
  - **What:** version auth schema in migrations with idempotent baselines.
  - **Why:** schema history and upgrade safety.
  - **How:** baseline migration for existing tables + ALTER migrations; startup schema check.
  - **Files/DB objects affected:** `selfhost/auth.mjs`, `mfa.mjs`, `sso.mjs`, `scim.mjs`, `selfhost/migrate.mjs`, new migration files, tests.
  - **Could break:** auth initialization order (tables needed before LocalAuth); existing DB compatibility.
  - **Test:** as above; **Expected:** identical tables after fresh/upgrade, auth tests pass.

---

## F-10 — Raw internal error messages returned with HTTP 400

- **Severity:** P2
- **Type:** Verified defect (error handling/security hygiene)
- **Problem:** `fail()` helper `failure(e)` in `lib/access.ts` returns `{error: e.message}` with status 400 for any error that is not an `AccessError` (AccessError keeps its status). Route catches pass raw errors from SQLite/D1, JSON parsing, validation helpers, file/stream operations into this helper. The gateway's top-level catch also logs and returns 400 (generic message if headers not sent).
- **Location:** `lib/access.ts` `failure()`; used by nearly every `app/api/**/route.ts` catch block; `selfhost/server.mjs` top-level catch.
- **Evidence:** Source code: `export function failure(e:unknown){return Response.json({error:e instanceof Error?e.message:'تعذر إتمام العملية'},{status:e instanceof AccessError?e.status:400})}`. Example route catches `catch(e){return failure(e)}`. SQL/constraint/JSON error text can therefore reach clients.
- **Root cause:** Single helper used for both expected domain/validation errors (often plain `Error`) and unexpected internal failures; no distinction between 400 validation and 500 internal errors.
- **Affected modules:** all API routes, client error displays.
- **Operational impact:** Information disclosure (table/column names, SQL fragments, filesystem paths), incorrect 400 status for server faults making monitoring/alerting harder; client may show internal text.
- **Proposed solution:** Introduce typed errors with explicit status/classification (validation 400, auth 401/403, conflict 409, not found 404); map unknown errors to generic 500 message while logging details server-side with request ID; keep user-facing Arabic validation messages for known errors. Update `failure()` and routes in a behavior-preserving way where possible.
- **Dependencies and risks:** Tests assert some exact Arabic error messages/statuses — keep those for domain errors; changing unknown-error status from 400 to 500 may affect clients/tests; needs logging (F-11).
- **Recommended verification tests:** Error contract tests: validation errors return 400 with safe message; unexpected errors return 500 with generic message and request ID; no SQL/stack/path in body; existing route tests pass.
- **Repair plan:**
  - **What:** typed error mapping + sanitized 500 responses.
  - **Why:** avoid leaking internals and classify server failures correctly.
  - **How:** error classes/helper update across routes with logging.
  - **Files/DB objects affected:** `lib/access.ts`, `lib/permissions.ts`, route catch blocks, tests.
  - **Could break:** clients/tests expecting 400/message text for internal errors.
  - **Test:** as above; **Expected:** safe consistent error responses, internals logged only.

---

## F-11 — Limited observability: opt-in request logs, in-memory metrics, per-isolate rate limiting

- **Severity:** P2
- **Type:** Verified architectural risk
- **Problem:** Request logging only occurs when `AEROPLAN_REQUEST_LOG === 'true'`. Metrics (`selfhost/server.mjs`) are in-memory counters and 512-sample latency windows, reset on restart, exposed via owner-only `/api/local-metrics`. No external log shipping, metrics export, alerting, or persistent error log. Cloudflare `worker/index.ts` rate limiter is per-isolate (documented in code). No built-in continuous SLO monitor; historical SLO evidence lives in docs.
- **Location:** `selfhost/server.mjs` metrics/logging block (~lines 250–300 and finish handler), `app/api/local-metrics` handling inside `selfhost/server.mjs`; `worker/index.ts` `limiterFor()`; `lib/api-rate-limit.mjs`.
- **Evidence:** Source inspection: `if(options.requestLogging!==false&&process.env.AEROPLAN_REQUEST_LOG==='true') console.log(...)`; metrics object only in process memory; worker comment says "Worker has no durable counter, so the budget is per isolate".
- **Root cause:** Minimal-dependency self-host design; observability treated as owner dashboard rather than operational pipeline.
- **Affected modules:** operations, monitoring, incident response, rate limiting across instances.
- **Operational impact:** Limited ability to detect/alert on failures, latency regressions, or abuse; metrics lost on restart; per-isolate limiter can be bypassed across isolates on Cloudflare; audit of HTTP errors not retained.
- **Proposed solution:** Structured JSON logs (opt-in configurable default for production), optional external log/metrics sink (stdout is sufficient for Docker log collection), readiness/health checks, documented rate-limit semantics; alert thresholds for audit anchor failure/backup failure. Do not add a new dependency without owner approval.
- **Dependencies and risks:** Log volume/PII; must not log secrets/session tokens; Cloudflare durable limiter needs KV/Durable Object decision; coordinate with ops docs.
- **Recommended verification tests:** Request log schema test; metrics reset behavior documented; failure/readyz alert test; rate-limit test per runtime; ensure logs never contain passwords/tokens/cookies.
- **Repair plan:**
  - **What:** structured logging + documented monitoring hooks + optional persistence.
  - **Why:** incident detection and operational acceptance.
  - **How:** emit JSON to stdout/file, metrics endpoint unchanged/enhanced, docs; no dependency changes without approval.
  - **Files/DB objects affected:** `selfhost/server.mjs`, `selfhost/backup-manager.mjs`/`services.mjs` logging, `worker/index.ts`, `lib/api-rate-limit.mjs`, ops docs.
  - **Could break:** log volume/performance; tests parsing output.
  - **Test:** as above; **Expected:** structured logs visible in Docker, metrics documented, no secret leakage.

---

## F-12 — CSP allows `unsafe-inline` script/style on self-host gateway headers

- **Severity:** P2
- **Type:** Verified weakness (defense-in-depth)
- **Problem:** `selfhost/server.mjs` sets `DOCUMENT_CSP` with `script-src 'self' 'unsafe-inline'` and `style-src 'self' 'unsafe-inline'` for all gateway responses and hand-written pages (though `html()` overrides with a stricter `script-src 'self'; style-src 'unsafe-inline'` policy). The worker applies `applySecurityHeaders` (`lib/security-headers.ts`); its production CSP should be checked for parity (consistency test exists in `check:consistency` per repo docs).
- **Location:** `selfhost/server.mjs` `DOCUMENT_CSP` and `headers(res)`/`html(res)`.
- **Evidence:** Source strings as above; `scripts/check-consistency.mjs` reportedly asserts CSP parity between layers (not executed locally due to Node absence).
- **Root cause:** Inline scripts/styles used by hand-written auth pages and app shell; `unsafe-inline` added to allow them.
- **Affected modules:** frontend security, auth pages, XSS mitigation.
- **Operational impact:** If any HTML injection exists, `unsafe-inline` weakens CSP protection against script execution; hand-written pages already inject inline `<script>` (e.g., language localStorage) and inline styles.
- **Proposed solution:** Move inline scripts to nonce/hash or external files; replace `unsafe-inline` with nonces/hashes in gateway; verify worker CSP parity; keep `style-src` exception only if necessary with documented rationale.
- **Dependencies and risks:** Breaking inline scripts would break login/language behavior unless refactored; requires browser tests; don't weaken worker CSP.
- **Recommended verification tests:** CSP header assertions per route; auth pages render and function with nonce; `scripts/check-consistency.mjs`; browser smoke test of login/session assets.
- **Repair plan:**
  - **What:** nonce/hash-based CSP and externalized inline scripts.
  - **Why:** stronger XSS mitigation.
  - **How:** nonce middleware + template changes; tests.
  - **Files/DB objects affected:** `selfhost/server.mjs`, `selfhost/login-page.mjs`, `selfhost/session-page.mjs`, `selfhost/session-sync.mjs`, `lib/security-headers.ts`, tests/docs.
  - **Could break:** auth page JS; inline styles.
  - **Test:** as above; **Expected:** pages work with strict CSP, no `unsafe-inline` script.

---

## F-13 — Legacy type/lint debt remains large

- **Severity:** P2
- **Type:** Verified maintainability risk
- **Problem:** Legacy ESLint debt remains: committed ratchet baseline 3247 errors / 193 warnings; latest measured in docs/CI context 3123 errors / 191 warnings in 163/682 files (not locally rerun in this audit). Static count: 2,782 occurrences of `: any` in `app/` + `lib/` TypeScript. Many route/lib files are untyped (`db:any`, `data:any`).
- **Location:** `scripts/eslint-baseline.json`; `scripts/lint-baseline.mjs`; `app/**/*.ts(x)`, `lib/*.ts` (e.g., `lib/domain.ts`, `lib/approval-policy.ts`, routes).
- **Evidence:** Baseline file contents; docs/PHASE_B_COMPLETE_OWNER_REVIEW_REPORT.md records 3123/191 exit 0; grep count `:\s*any\b` = 2,782; `docs/PROGRESS_STATE.json` known defects mentions explicit `any` debt.
- **Root cause:** Long-lived fast feature development; ratchet was introduced to stop growth rather than require zero.
- **Affected modules:** all TypeScript code; weaker compile-time safety for JSON/domain logic.
- **Operational impact:** Higher chance type errors escape `tsc` (because explicit any suppresses checks), harder refactoring, slower code review.
- **Proposed solution:** Continue incremental conversion per file (as prior phases did), keep ratchet; prioritize core data integrity and JSON validation paths (`domain.ts`, routes handling records/approvals) and add `unknown`/Zod parsing; avoid expanding `any` in new code.
- **Dependencies and risks:** Large mechanical diff; must not change runtime behavior; needs `tsc`/lint/build in environment with node_modules/CI.
- **Recommended verification tests:** `tsc --noEmit`, lint ratchet no regression, targeted route tests, build; per-batch regression suites.
- **Repair plan:**
  - **What:** incremental type conversion and ratchet enforcement.
  - **Why:** reduce hidden-defect risk.
  - **How:** file-by-file conversion with `check:consistency` and tests; raise baseline-down only when measured.
  - **Files/DB objects affected:** `app/`, `lib/`, `scripts/eslint-baseline.json`.
  - **Could break:** runtime coercion behavior for malformed data; keep compatibility and tests.
  - **Test:** `tsc`, lint, build, regression suites; **Expected:** lint counts fall, no behavior change.

---

## F-14 — PostgreSQL parity exists only as schema candidate; runtime is SQLite-only

- **Severity:** P2
- **Type:** Verified architecture gap
- **Problem:** `drizzle/pg/0001_initial.sql` and `tests/pg-schema.test.mjs` (14 checks pass) provide PostgreSQL DDL parity (26 tables, 36 indexes, 15 jsonb/GIN). However, the runtime always uses SQLite: `selfhost/runtime.mjs` constructs `LocalDatabase` (`node:sqlite`); no PostgreSQL driver/config exists; `selfhost/audit-integrity.mjs` explicitly notes PostgreSQL would replace the dialect port and trigger body. `db/index.ts` uses D1 in the worker path.
- **Location:** `drizzle/pg/0001_initial.sql`, `tests/pg-schema.test.mjs`, `selfhost/runtime.mjs`, `selfhost/audit-integrity.mjs`, `docs/POSTGRES_MIGRATION_ARCHITECTURE_*`, `docs/P3_POSTGRES_PLAN_AR.md`.
- **Evidence:** Source inspection; only `LocalDatabase` constructed in `selfhost/storage.mjs`/`runtime.mjs`; no `pg` dependency in `package.json`; docs describe Stage B/C as planned.
- **Root cause:** SQLite-first self-host; PostgreSQL planned for multi-tenant/scale, not implemented.
- **Affected modules:** persistence, multi-tenancy, audit integrity, backup/restore, deployment.
- **Operational impact:** Cannot run PostgreSQL production as documented candidate; multi-tenant/SaaS scaling and RLS not available; dual-dialect code paths untested at runtime.
- **Proposed solution:** Keep PG schema parity gate; proceed only after explicit architecture decision; implement dialect port + transaction/audit trigger parity + backup/restore for PG; or remove/defer PG claims until implemented.
- **Dependencies and risks:** Depends on owner decision (`docs/POSTGRES_DECISION_AR.md`), F-01/F-02/F-08; high effort; data migration from SQLite; performance/transaction semantics changes.
- **Recommended verification tests:** PG integration suite against real/postgres container; parity of triggers/audit chain; backup/restore; RLS tests if multi-tenant; dual-run regression of core suites.
- **Repair plan:**
  - **What:** implement PG runtime or formally defer; do not present schema-only as runtime readiness.
  - **Why:** avoid unsupported deployment expectations.
  - **How:** staged architecture work after approval.
  - **Files/DB objects affected:** `selfhost/runtime.mjs`, new DB adapter, migrations, audit port, backup, docs.
  - **Could break:** broad; requires dedicated phase.
  - **Test:** PG integration suite + regression; **Expected:** PG runtime verified or documented unsupported.

---

## F-15 — Single-workspace ID hard-coded (`maintenance-department`)

- **Severity:** P2
- **Type:** Verified architecture limitation
- **Problem:** Workspace scope `'maintenance-department'` is hard-coded in multiple places: `selfhost/migrate.mjs` (`bootstrapWorkspace`, seed queries), `selfhost/server.mjs` (serviceRequest/recovery control queries), `lib/workspace.ts` (`WORKSPACE_ID`) used by `lib/access.ts`, and `app/api/system-service/route.ts` (`scope:'maintenance-department'`). `docs/PROGRESS_STATE.json` commercial readiness states "Independent installation per customer; shared-SaaS isolation not established".
- **Location:** `selfhost/migrate.mjs`, `selfhost/server.mjs`, `lib/workspace.ts`, `lib/access.ts`, `app/api/system-service/route.ts`.
- **Evidence:** grep shows constant used in those files; runtime creates one workspace/members set.
- **Root cause:** Install-per-customer product design; workspace abstraction exists in schema but single hard-coded instance.
- **Affected modules:** workspaces/membership, authorization scoping, services, backups, any future multi-tenant feature.
- **Operational impact:** Cannot host multiple customers in one install; tenant isolation assumptions are not proven; risk if code assumes workspace can vary but constant is used.
- **Proposed solution:** Decide product model: explicitly document single-workspace-per-install and enforce it, or introduce configurable workspace context and tenant isolation (with RLS/PG or separate DBs). Do not partially generalize without tests.
- **Dependencies and risks:** Multi-tenant work depends on F-14 PostgreSQL/RLS; misconfiguration could cross tenant data if workspace ID wrong; backups scoped to DB file.
- **Recommended verification tests:** Single-workspace guard tests; if multi-tenant implemented: tenant isolation tests (same IDs across tenants impossible, authorization scoping, backup per tenant); regression of access/role tests.
- **Repair plan:**
  - **What:** document/enforce single-workspace or implement configurable tenancy.
  - **Why:** remove ambiguity and prevent isolation bugs.
  - **How:** owner decision; guard constant with config validation; tests.
  - **Files/DB objects affected:** workspace/access modules, `selfhost/server.mjs`/`migrate.mjs`, docs.
  - **Could break:** all scope queries if changed incorrectly.
  - **Test:** as above; **Expected:** explicit supported tenancy model verified.

---

## F-16 — Test environment gaps and Windows cleanup failure in `storage.test.mjs`

- **Severity:** P3
- **Type:** Verified test-hygiene defect / verification limitation
- **Problem:** In this audit environment `node_modules` is absent, `node` is not on PATH, `npm` fails ("Could not determine Node.js install directory"), so full test suite, `tsc`, lint, build, coverage and Docker tests could not run locally (dependency installation is prohibited by audit mode). `bun selfhost/storage.test.mjs` prints PASS then exits 1 because temp-directory removal fails with `EBUSY` on Windows/Bun (`rm` of `%TEMP%/aeroplan-storage-test-*`).
- **Location:** `selfhost/storage.test.mjs` cleanup path; project environment; `package.json` scripts.
- **Evidence:** Actual commands/output recorded in `PROJECT_BASELINE.md`; storage test output `PASS: ...` followed by `EBUSY: resource busy or locked, rm ...`; `ls node_modules` → absent.
- **Root cause:** Windows/Bun keeps a SQLite statement handle/file lock briefly in the temp folder at cleanup time; test does not retry/detach or close all handles before rm; environment lacks Node/dependencies.
- **Affected modules:** test tooling, CI/local parity, developer experience.
- **Operational impact:** False failure signal on Windows/Bun; verification gaps in environments without installed dependencies; may mask real failures if exit code interpreted loosely.
- **Proposed solution:** Make test cleanup retry with backoff and force `gc`/close handles before rm; or skip cleanup failure only after assertions pass with explicit warning; document supported test runtime (Node 24) and provide a local setup check. Do not weaken assertions.
- **Dependencies and risks:** Do not hide genuine failures; cleanup change only affects test harness; Node CI should still pass.
- **Recommended verification tests:** Run `storage.test.mjs` under Bun/Windows and Node/CI; verify exit 0 on success and non-zero on assertion failure (negative control); ensure temp dirs removed/cleanup tolerant.
- **Repair plan:**
  - **What:** robust close/retry cleanup and documented test runtime.
  - **Why:** consistent exit codes and reliable verification.
  - **How:** close DB + Bun GC + retry rm; test harness doc.
  - **Files/DB objects affected:** `selfhost/storage.test.mjs` (and similar tests if needed), docs.
  - **Could break:** none expected; keep assertions.
  - **Test:** run on Windows/Bun and CI Node; **Expected:** exit 0 when checks pass, no EBUSY.

---

## F-17 — Documentation status inconsistencies

- **Severity:** P3
- **Type:** Verified documentation defect
- **Problem:** (a) `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md` status line still says "Runtime/test verification is pending; do not treat implementation as complete until the workflow and required tests are reviewed" and cites evidence base commit `5ef27a1`, while tests T9–T21 pass (58 checks), `selfhost/audit-integrity.test.mjs` passes (21), and CI runs passed. (b) `docs/PHASE_B_APPROVAL_GOVERNANCE.md` table for `npm audit (general)` says "13 vulnerabilities found ... 13 vulns, exit 0"; `npm audit` with vulnerabilities normally exits non-zero (the Phase B owner review recorded exit 1 with 13 vulnerabilities). (c) `docs/PHASE_B_COMPLETE_OWNER_REVIEW_REPORT.md` references older HEAD/run `ab287eb`/run 966; current HEAD is `485ff77`.
- **Location:** `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md` lines 3–5; `docs/PHASE_B_APPROVAL_GOVERNANCE.md` "F. Dependency Advisory" table; `docs/PHASE_B_COMPLETE_OWNER_REVIEW_REPORT.md` header.
- **Evidence:** Files read directly; test results and CI runs verified in this audit (`PROJECT_BASELINE.md`). `npm audit` was not re-executed locally (npm unavailable; node_modules absent), so (b) is based on the repository's own prior recorded result and the internal contradiction in the row ("13 vulnerabilities found" vs "exit 0").
- **Root cause:** Status blocks not updated after later commits; historical reports preserved without a clear supersession pointer.
- **Affected modules:** documentation, audit evidence, owner review.
- **Operational impact:** Readers may believe Option A verification is pending or that npm audit is clean/exit 0 when it reports 13 vulnerabilities; audit trail clarity is weakened.
- **Proposed solution:** Update current status/evidence lines with actual commit/test/CI references; mark historical reports explicitly with inspected commit/date; correct npm audit row (13 vulnerabilities, exit 1, dev toolchain scope; CI uses production-only audit). Preserve history rather than deleting it.
- **Dependencies and risks:** Low risk; coordinate with F-04 Phase B closure decision; do not rewrite historical records as if they were current.
- **Recommended verification tests:** `npm run check:consistency`/doc lint if any; manual diff review; CI link check if present. No source test needed.
- **Repair plan:**
  - **What:** reconcile status lines and historical headers.
  - **Why:** accurate evidence and decision-making.
  - **How:** doc edits only.
  - **Files/DB objects affected:** those three docs (and progress records if owner requires).
  - **Could break:** nothing code-wise.
  - **Test:** consistency check + review; **Expected:** status matches verified tests/CI.

---

## F-18 — Local object blobs are retained after metadata deletion

- **Severity:** P3
- **Type:** Verified behavior/operational risk
- **Problem:** `LocalBucket.delete(keys)` deletes only rows from `_local_objects`; the blob file on disk is intentionally retained ("Replaced/unreferenced blobs are retained until offline maintenance; never delete an in-flight reader's file"). Routes that delete `document_versions` rows (e.g., `app/api/operations/route.ts` stale correction attachment cleanup: `DELETE FROM document_versions ...`) leave object files unreferenced. No automated garbage collection was found.
- **Location:** `selfhost/storage.mjs` `LocalBucket.delete`; `app/api/operations/route.ts` `dvStmts` stale version deletion; other replace/delete upload paths.
- **Evidence:** Source inspection; comment in `LocalBucket.delete`; `LocalBucket.get` verifies stored bytes/etag.
- **Root cause:** Safe deletion design to avoid deleting files while readers stream them; offline maintenance assumed but not implemented in repo.
- **Affected modules:** documents/attachments, storage, backups (backup files listing), disk usage.
- **Operational impact:** Disk growth from deleted/replaced files; stale sensitive documents remain on disk; backup manifest may include or exclude based on object listing (deleted metadata removes from listing, but blob remains local).
- **Proposed solution:** Implement safe GC (periodic job or admin command) that removes blobs not referenced by `_local_objects` and older than a grace period; ensure backup/restore and readers are safe; document retention. Do not hard-delete without grace period.
- **Dependencies and risks:** Race with in-flight readers; backup/manifest consistency; filesystem permissions; coordinate with backup manager.
- **Recommended verification tests:** Upload → replace/delete → GC removes unreferenced blob after grace; referenced blob preserved; in-flight read test; backup/restore after GC; disk usage test.
- **Repair plan:**
  - **What:** safe garbage collection for local blobs.
  - **Why:** control storage and sensitive residue.
  - **How:** reference scan + age threshold + admin/maintenance command, logged.
  - **Files/DB objects affected:** `selfhost/storage.mjs`, `_local_objects`/blob directory, maintenance/backup tooling, docs.
  - **Could break:** active readers or restored objects if reference scan wrong; test thoroughly.
  - **Test:** as above; **Expected:** unreferenced old blobs removed, referenced/in-flight preserved.

---

## Summary Table

| ID | Severity | Type | Area | Short title |
|---|---|---|---|---|
| F-01 | P1 | Verified | DB | No FK constraints/cascades |
| F-02 | P1 | Verified | Audit/Deploy | D1 path lacks signed audit chain/triggers |
| F-03 | P1 | Potential risk | Auth | Identity header trust outside self-host |
| F-04 | P2 | Verified | DB | JSON-blob validation gaps |
| F-05 | P2 | Verified | Code | Monolithic inline-SQL routes |
| F-06 | P2 | Verified | Approvals | Multiple parallel approval engines |
| F-07 | P2 | Potential risk | Audit key | Key/anchor beside DB in data dir |
| F-08 | P2 | Verified | Migrations | Journal/meta drift + regex runner + D1 path |
| F-09 | P2 | Verified | DB/Auth | Auth tables outside migration runner |
| F-10 | P2 | Verified | API | Raw internal errors returned (400) |
| F-11 | P2 | Verified | Ops | Limited observability/logging |
| F-12 | P2 | Verified | Security | CSP `unsafe-inline` scripts/styles |
| F-13 | P2 | Verified | Quality | Legacy `any`/lint debt |
| F-14 | P2 | Verified | DB/Deploy | PostgreSQL schema parity only, SQLite runtime |
| F-15 | P2 | Verified | Architecture | Hard-coded single workspace |
| F-16 | P3 | Verified | Tests | Windows cleanup EBUSY; environment gaps |
| F-17 | P3 | Verified | Docs | Stale/inconsistent status lines |
| F-18 | P3 | Verified | Storage | Orphaned local object blobs |
