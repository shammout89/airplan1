# AeroPlan — Architecture Audit

Read-only review at commit `485ff7707a7cf82a84124b0c42353f73cbb3ca15` (2026-12-27). Findings are cross-referenced in `FINDINGS_REGISTER.md`.

**Repair status update (2026-12-27):** F-08 migration runner and metadata issues are repaired in commit `5f04776` and CI-verified by run `52113733284`; see `docs/MIGRATION_RUNNER_GATE.md`. F-09 auth schema baseline is implemented and CI verified in GitHub Actions run 52152857590 (run #990, 2026-12-27, commit `cb77fe9a`); F-09 is `software_verified` (see `docs/AUTH_SCHEMA_BASELINE.md`). The audit text below describes the inspected commit `485ff77` and is kept as history. D1 remains preview-only.

## 1. Application Architecture

- **Product shape:** single-page, Arabic-first aircraft maintenance planning and records application. Package version `0.72.0` (`package.json`, `release.json`, `package-lock.json`, `compose.yaml`).
- **Two runtimes share one business codebase:**
  1. **Self-host / Docker:** Node 24, Vinext production server (`selfhost/server.mjs`), SQLite through `node:sqlite` (`selfhost/storage.mjs`), local object storage (`LocalBucket`), embedded auth/session/MFA/SSO/SCIM, full backups, native services worker. The Vite alias `cloudflare:workers` → `selfhost/runtime.mjs` makes the same `app/api/**` and `lib/**` code run against local SQLite/objects (`selfhost/vite.config.ts`).
  2. **Cloudflare Workers / D1:** `worker/index.ts` uses `vinext/server/fetch-handler`, D1 binding `DB`, and platform-provided identity headers (`lib/access.ts`). `db/index.ts` uses `drizzle-orm/d1`.
- **Startup sequence (`selfhost/server.mjs`):** `localRuntime()` → `migrate()` → `FullBackupManager.initialize()` → `LocalAuth` → `bootstrapWorkspace()` → `AuditIntegrity` → build fingerprint/installation id → `PUBLIC_URL` validation → `SSOStore`/`SCIMService` → reuse one Vinext request listener behind the authenticated gateway → `http.createServer` → `listen`.
- **Build/deploy:** `Dockerfile` multi-stage on `node:24-bookworm-slim`; runtime copies `node_modules`, `dist-node`, `selfhost`, `drizzle`, `package.json`, `release.json`; runs as `node`; read-only root filesystem in `compose.yaml` with a data volume and tmpfs `/tmp`.

## 2. Frontend Architecture

- React 19, Next.js 16, TypeScript 5.9, Tailwind CSS 4, shadcn/Radix/Base UI, Zustand, React Hook Form, Zod.
- `app/page.tsx` (308 lines) renders the SPA shell; navigation state is synchronised with the URL (`lib/nav-url.ts`, `lib/nav-store.ts`, `lib/sections-navigation.ts`).
- **103 components** under `app/components/` (10,490 lines). Largest: `AirworthinessDirectives.tsx` 2,049 lines; `Leasing.tsx` 562; `TaskTable.tsx` 410; `AircraftCertificates.tsx` 323; `IngestTokens.tsx` 294.
- Caching layer `app/data-cache.ts` (47 lines); client fetch helper `app/client-fetch.ts` (3 lines); i18n phrase tables `lib/i18n-phrases.ts` 4,396 lines and `lib/i18n.ts` 1,632 lines.
- Service worker/PWA registration and offline sync modules exist (`lib/offline-sync-core.ts`, `lib/offline-flight-queue.ts`, `app/components/PwaRegister.tsx`, `OfflineSyncStatus.tsx`).
- **Weaknesses:** very large single components (AD screen 2,049 lines) increase regression risk and make review difficult; UI is coupled to many API routes via direct fetch; i18n is a large static phrase table.

## 3. Backend Architecture

- **77 API route handlers** under `app/api/**` (4,918 lines total). Largest handlers: `ingest-tokens` 355, `ingest/oooi` 311, `imports` 269, `execution` 192, `airworthiness-directives/publications` 179, `aircraft-opening-balance` 164, `approvals/reassign` 159.
- **Business logic** lives in ~160 modules under `lib/` (22,764 lines), dominated by `i18n-phrases` 4,396, `i18n` 1,632, `fleet-compliance` 847, `acars` 507, `lease` 384, `forecast` 367.
- **Data access is mixed:** routes call `env.DB.prepare(...)` (D1/LocalDatabase facade) with raw SQL inline, and some paths use Drizzle (`db/schema.ts`, `lib/access.ts`, `lib/domain.ts`). `lib/domain.ts` hydrates workspace tables and applies conditional guarded writes for dependency proofs.
- **Patterns that exist:** ETag/CAS conditional updates (`etag` columns + `WHERE etag=?`), dependency-guard SQL (`newDependencies`/`commitDomain`), workspace scoping (`workspace_id`/`owner`), transaction batches, separate approval-policy engine, audit rows, pagination.
- **Weaknesses:**
  - Monolithic route handlers with long inline SQL and mixed concerns (validation, workflow, SQL, CSV/PDF rendering in one file). Example: `app/api/operations/route.ts` implements flight listing, corrections, counter versions, CSV/PDF exports, and POST correction workflow in one 147-line file with multi-thousand-character statements.
  - Not every route shares one service layer; workflow transitions, guards and audit inserts are repeated across routes.
  - Raw SQL built by string concatenation with bound parameters in several modules; schema/table names are interpolated from fixed maps, but review burden is high.
  - `db/schema.ts` describes only 26 tables in compact Drizzle definitions and is not the complete runtime schema (auth tables are created imperatively in `selfhost/auth.mjs`, `mfa.mjs`, `sso.mjs`, `scim.mjs`; triggers in `db/migrations/*.sql`).

## 4. API Structure

- REST-ish route handlers (`GET`/`POST`, some `PUT/PATCH/DELETE` under SCIM) organised by domain: aircraft, operations, planning, programs, execution, directives, compliance, inventory, leasing, documents, evidence, imports, ETL, ETL outbox, notifications, approvals, recovery, field sync, webhooks, etc.
- Common response helper `failure(e)` in `lib/access.ts`: `AccessError` keeps its status; all other errors return HTTP 400 with `e.message`.
- CSRF/origin checks: selfhost gateway requires same `Origin` for non-read requests (except OOOI machine route and SCIM); routes call `checkOrigin(req)` too. `PUBLIC_URL` is validated to be a bare http(s) origin.
- Request size limits at gateway (12 MiB) and per-route; rate limiting at gateway/worker (`lib/api-rate-limit.mjs`).
- Machine route `/api/ingest/oooi` uses a bearer token; `/api/lessor-portal` is token-authenticated read-only; `/scim/v2/*` uses SCIM bearer tokens.
- **Weaknesses:** inconsistent error status semantics (validation/server errors collapse to 400 in many routes), no OpenAPI-driven runtime validation (Zod used selectively; many handlers use hand-written checks), and duplicated date/number/string validation helpers.

## 5. Service and Business-Logic Separation

- Strong domain modules exist for compliance/forecasting/reliability/leasing/planning/approvals (`fleet-compliance`, `forecast`, `reliability`, `lease-billing`, `lease-settlement`, `planning`, `scheduling`, `task-approval`, `approval-policy`, `compliance-workflow`, `component-status`, `component-obligations`, `aircraft-configuration`, `mel`, `defects`).
- **Separation is uneven:** many routes embed workflow logic directly (`operations`, `control`, `programs`, `planning`, `aircraft-certificates`, `ingest-tokens`); other areas extract to `lib/` helpers. This is a maintainability and consistency risk, not a proven functional defect.
- Shared building blocks: `lib/domain.ts` (context + guarded commit), `lib/write-gate.ts` (write leases/recovery state), `lib/payload.ts` (schema read), `lib/record-write.ts` / `lib/record-query.ts`, `lib/approval-policy.ts`, `lib/notifications.ts`, `lib/integrations.ts`, `lib/webhooks.ts`.

## 6. Authentication and Authorization Architecture

**Self-host path (verified):**
- Local accounts with scrypt password hashing (`selfhost/auth.mjs`: N=32768, r=8, p=1, 16-byte salt, 64-byte key, timing-safe compare).
- Sessions: 32-byte random token, stored as SHA-256 hash in `_local_sessions`, 8-hour expiry, cookie `HttpOnly; SameSite=Strict; Path=/` (Secure on HTTPS).
- TOTP MFA (`selfhost/mfa.mjs`), encrypted enrollment, replay prevention, recovery codes, role MFA policy, session revocation; tested by `selfhost/mfa.test.mjs` (56 checks pass).
- SSO: OpenID Connect only (`selfhost/sso.mjs`, `docs/ENTERPRISE_0_51_0_AR.md` notes SAML is not enabled); SCIM 2.0 provisioning (`selfhost/scim.mjs`).
- Gateway strips client-supplied `oai-*`, `x-oai-*`, `x-forwarded-*`, `Forwarded`, `x-vinext-*` headers before forwarding, and injects `oai-authenticated-user-id/email` from the verified session (`selfhost/server.mjs` lines ~380–390). `selfhost/http.test.mjs` includes a forged-header 401 check.
- Role model: `admin`, `planner`, `reviewer`, `approver`, `viewer`; permission list and ceiling in `lib/permissions.ts`; member-level grants stored in `extension_items` (`access_grant`) with optional permission subset and aircraft scope (`lib/access.ts`, `lib/aircraft-scope.ts`).
- Origin/CSRF checks and loopback-only service token for `/api/system-service`.

**Cloudflare/D1 path (source observation):**
- `lib/access.ts` trusts `oai-authenticated-user-id` / `oai-authenticated-user-email` headers and provisions workspace membership from `AEROPLAN_OWNER_EMAIL`.
- `worker/index.ts` applies rate limiting and security headers then calls Vinext. It does **not** strip `oai-*` headers itself; it relies on the hosting platform to inject trusted identity headers. This is acceptable only if the deployment platform guarantees header stripping; if the app is exposed through another proxy, identity spoofing is possible. Marked as potential risk F-03.

**Approvals/time-of-check:**
- Approval chain logic (`lib/approval-policy.ts`) freezes policy in `approval_bindings`, enforces ordered named approvers and submitter exclusion, revalidates pending approvers, audit-matches reassignments, and guards writes with conditional SQL.
- Multiple approval paths exist (task engine, AD/component compliance workflow, release acceptance, generic policyGate, `workflowTransition`). Phase B is OPEN; coverage is extensive but consistency across all engines relies on tests, not one shared implementation.

## 7. Module Dependencies

- `lib/access.ts` → `lib/permissions.ts`, `lib/aircraft-scope.ts`, `lib/program.ts`, `db/schema.ts`, `lib/workspace.ts`.
- `lib/domain.ts` → `lib/backup-format.ts`, `lib/extensions.ts`, `lib/backup-files.ts`, `lib/permissions.ts`.
- `lib/approval-policy.ts` → `control-types`, `permissions`, `settings`, `correction-reasons`, `approval-labels`.
- Routes import both `lib/*` and `env` from `cloudflare:workers`, which is aliased in selfhost build.
- `selfhost/server.mjs` imports `vinext/server/prod-server`, `../lib/api-rate-limit.mjs`, local auth/backup/audit modules.
- Monorepo code is implemented as one package (no workspace packages); circular dependencies are avoided by layering `lib` below `app/api`, but common helpers are large and central (`domain.ts`, `access.ts`, `approval-policy.ts`).

## 8. Shared Components

- Reusable UI primitives: `SearchableSelect`, `AircraftDateInput`, `LoadingSkeleton`, `ErrorBoundary`, `LanguageProvider`, `NotificationBell`, `package-layout`/modals; shared constants/styles in `app/shared-constants.ts`, `app/globals.css`.
- Shared domain helpers are used consistently in newer features, but older screens each implement their own table/form/export logic (e.g., CSV escaping/export).

## 9. Error Handling

- Gateway: top-level catch logs `[aeroplan] Request failed:` with `e.message` and returns generic `تعذر إتمام الطلب` if headers are not sent.
- Route-level `failure(e)` returns raw `e.message`; only `AccessError` controls status. SQL constraint errors, JSON parse errors, and internal failures may surface as 400 with internal text (F-10).
- Audit anchor update failure after commit is logged and recorded as `auditIntegrity.lastError`; `/readyz` then returns 503 (fail-closed readiness without rolling back committed data). Audit initialization/verification failure during startup throws before listen.
- Client error display relies on `ErrorBoundary` and per-screen messages; no global toast/telemetry pipeline observed beyond sonner dependency.

## 10. Logging and Monitoring

- In-memory metrics in `selfhost/server.mjs`: request count, active requests, status buckets, latency samples (512-entry windows), error types, DB size/WAL info, backups health. Exposed only to owner via `/api/local-metrics`.
- Request logging only when `AEROPLAN_REQUEST_LOG === 'true'`; otherwise no per-request log line.
- Startup/service failures use `console.error` / `console.warn`.
- No external log shipping, metrics export, alerting, or persistent audit of HTTP errors in the repository.
- `docs/PROGRESS_STATE.json` records historical SLO monitoring results; an operational acceptance report records availability misses. No built-in continuous SLO monitoring beyond the owner metrics endpoint.
- Cloudflare worker: per-isolate in-memory rate limiter; console tools for scheduled feed logs only.

## 11. Configuration Management

- Environment variables: `AEROPLAN_DATA_DIR`, `PUBLIC_URL`, `PUBLIC_URL` must be bare origin; `AEROPLAN_OWNER_EMAIL` (Cloudflare path), `AEROPLAN_ADMIN_EMAIL`/`AEROPLAN_ADMIN_PASSWORD`/`AEROPLAN_ADMIN_NAME` (admin bootstrap), `AEROPLAN_API_RATE_LIMIT`, `AEROPLAN_API_RATE_WINDOW_MS`, `AEROPLAN_REQUEST_LOG`, `WEBHOOK_SIGNING_KEY`, `AUDIT_SEAL_KEY`, `VINEXT_TRUST_PROXY=false`.
- `compose.yaml` sets read-only root, tmpfs, `cap_drop: ALL`, `no-new-privileges`, loopback port bind default, `init`, log rotation, data volume.
- `release.json` and `package.json` versions are checked by `scripts/check-consistency.mjs`; Docker/CI check `docker compose config`.
- Full backup encryption uses an external key (validated by tests and docs).

## 12. Architectural Weaknesses Summary

| ID | Severity | Summary | Evidence |
|---|---|---|---|
| F-01 | P1 | No FK constraints in SQLite or PostgreSQL schemas | `drizzle/*.sql`, `drizzle/pg/0001_initial.sql` |
| F-02 | P1 | Cloudflare/D1 path lacks signed audit chain/anchor/append-only triggers | `worker/index.ts`, `app/api/**`, `selfhost/audit-integrity.mjs` |
| F-03 | P1 (potential) | Identity header trust on non-selfhost deployment; worker does not strip `oai-*` | `lib/access.ts`, `selfhost/server.mjs`, `worker/index.ts` |
| F-04 | P2 | JSON-blob core model with partial trigger validation | `db/schema.ts`, `db/migrations/0.73.0_triggers.sql` |
| F-05 | P2 | Monolithic inline-SQL route handlers / uneven service separation | `app/api/operations/route.ts`, route line counts |
| F-06 | P2 | Multiple parallel approval engines | `lib/permissions.ts`, `lib/approval-policy.ts`, `lib/compliance-workflow.ts`, `app/api/acceptance/route.ts` |
| F-07 | P2 | Audit key and anchor stored beside the DB in the data directory | `selfhost/audit-integrity.mjs` |
| F-08 | P2 | Migration metadata/runner drift; D1 has no SQL trigger runner | `drizzle/meta/_journal.json` (9 entries) vs 20 SQL files; `selfhost/migrate.mjs` |
| F-09 | P2 | Auth tables created imperatively outside migration runner | `selfhost/auth.mjs`, `mfa.mjs`, `sso.mjs`, `scim.mjs` |
| F-10 | P2 | Raw internal error messages exposed with 400 | `lib/access.ts` `failure()` |
| F-11 | P2 | Limited observability/logging | `selfhost/server.mjs`, `worker/index.ts` |
| F-12 | P2 | CSP allows `unsafe-inline` script/style on gateway headers | `selfhost/server.mjs` `DOCUMENT_CSP` |
| F-13 | P2 | Large legacy type/lint debt | 2,782 `: any`; baseline 3247/193 |
| F-14 | P2 | PostgreSQL runtime not implemented (schema parity only) | `selfhost/runtime.mjs`, `drizzle/pg/0001_initial.sql` |
| F-15 | P2 | Single-workspace ID hard-coded | `selfhost/migrate.mjs`, `selfhost/server.mjs` |
| F-16 | P3 | Local test environment gaps and Windows cleanup failure | `selfhost/storage.test.mjs`, absent `node_modules` |
| F-17 | P3 | Documentation status inconsistencies | `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md`, `docs/PHASE_B_APPROVAL_GOVERNANCE.md` |
| F-18 | P3 | Object blobs retained after metadata delete | `selfhost/storage.mjs` `LocalBucket.delete` |

Detailed remediation, verification tests and expected results are in `FINDINGS_REGISTER.md`.

## 13. Architecture Strengths

- Clear security intent in the self-host gateway: origin checks, header stripping, HttpOnly/Strict cookies, scrypt, timing-safe compares, MFA, audit chain, fail-closed readiness, encrypted backups, loopback service channel.
- Strong approval engine and extensive behavioral integration tests (181 test files).
- Good use of conditional SQL/ETag guards to prevent lost updates.
- One shared business codebase for two runtimes lowers duplication, though it raises the risk that platform assumptions differ between runtimes.
- CI covers typecheck, audit, lint ratchet, consistency, tokens, a11y, i18n, OpenAPI spec, SBOM, DB seam, PG schema, Docker build, coverage, restore drill, import diff, evidence tests, HTTP test and JS budget.

## 14. Limitations

This audit read source and ran targeted tests; it did not execute the app in a browser, Docker, or against real company data. No production data or external services were touched. Findings marked "potential" are deployment-conditional and were not demonstrated as exploits.
