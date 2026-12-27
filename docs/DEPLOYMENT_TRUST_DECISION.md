# AeroPlan — Deployment Trust Decision and Audit-Trust Repairs (F-02, F-03, F-07)

| Field | Value |
|---|---|
| Decision date | 2026-12-27 |
| Owner approval | Approved as the first Phase 1 audit remediation step; no feature work started |
| Repository baseline | `main` after commit `485ff77` (Phase 1 audit reports delivered from `docs/phase1-audit/`) |
| Phase B status | **OPEN** |
| `finalClosure` | `false` |
| Findings addressed | F-02 (audit coverage gap), F-03 (identity-header trust), F-07 (audit key/anchor location) |
| CI evidence | GitHub Actions run `52060243050` for commit `1360287`: success |

## 1. Owner Decision

**Self-host Docker with Node/SQLite is the only supported production deployment.**

The self-host path creates and verifies the signed Ed25519 audit chain, the separate anchor file, and the append-only audit triggers. **Cloudflare Workers with D1 is preview/development only** until it has an equivalent signed audit mechanism with fail-closed key and anchor management.

This decision closes the ambiguity in F-02 without porting the SQLite-only audit trigger and UDF design to D1. No audit guarantee is claimed for D1.

## 2. Enforcement

### 2.1 F-02 — D1 preview-only guard

`worker/index.ts` calls `deploymentTrust()` from `lib/deployment-trust.mjs` before any rate-limit or handler work:

- Local development (`import.meta.env.DEV`) and local preview hosts (`localhost`, `127.0.0.1`, `::1`) are allowed.
- The OpenAI-managed hosted preview namespace (`chatgpt.site` and `*.chatgpt.site`) is recognized as `hosted-preview` and allowed without extra variables. This is the hosting platform that injects and sanitizes the `oai-authenticated-user-*` headers.
- Any other Cloudflare/D1 deployment (including a custom domain attached to a hosted Site, or a standalone Cloudflare Worker) is refused with HTTP `503` and a clear message unless it sets the explicit preview acknowledgement:
  - `AEROPLAN_D1_PREVIEW_ACK=preview-only-no-signed-audit`
- The acknowledgement enables preview mode only. It does not add signed audit coverage.
- Hostname matching is exact on the label boundary: `evilchatgpt.site` and `chatgpt.site.evil.test` do not match.

### 2.2 F-03 — Identity-header trust boundary

`worker/index.ts` passes request headers through `sanitizeIngressHeaders()` before rate limiting and routing:

- Always removed: client `oai-*` headers, `x-oai-*`, `x-forwarded-*`, `Forwarded`, and `x-vinext-*`.
- Trusted platform identity is kept in local development and on the managed `*.chatgpt.site` hosted preview namespace.
- On any other hostname, platform identity is kept only when the deployment sets `AEROPLAN_TRUSTED_IDENTITY_SOURCE=platform`. A different non-empty value fails closed even on a managed hostname.
- Only the allowlisted headers are kept:
  - `oai-authenticated-user-id`
  - `oai-authenticated-user-email`
  - `oai-authenticated-user-full-name`
  - `oai-authenticated-user-full-name-encoding`
- Without an accepted identity source, all identity headers are removed and API requests fail closed with `401`.

The managed hosting platform contract still applies: it must strip client-supplied `oai-authenticated-user-*` values before injecting verified identity. The repository now enforces the allowlist, strips forwarding headers at the worker entry, and requires an explicit trust decision for the platform.

The self-host gateway already strips these headers and injects identity from the verified local session (`selfhost/server.mjs`); its forged-header behavior is covered by `selfhost/http.test.mjs`.

### 2.3 Configuring both variables

Hosted `*.chatgpt.site` previews need no extra configuration. Use both variables when the preview runs on a different hostname, such as a custom domain attached to a hosted Site or a standalone Cloudflare/Wrangler preview:

| Variable | Value | Effect if missing |
|---|---|---|
| `AEROPLAN_D1_PREVIEW_ACK` | `preview-only-no-signed-audit` | Worker returns `503` on non-managed hosts |
| `AEROPLAN_TRUSTED_IDENTITY_SOURCE` | `platform` | Worker strips `oai-authenticated-user-*` and API returns `401` |

How to set them:

- **Hosted OpenAI Sites, custom domain:** open the Site in Sites, select **More actions → Settings → Environment variables**, add both names with the values above (they are not secrets), save, and redeploy the saved version. The repository must not store them in `.openai/hosting.json`; that file is for `project_id` and storage bindings only.
- **Hosted OpenAI Sites, default `*.chatgpt.site` URL:** no action. The worker recognizes the managed host. Do not switch it to a custom domain without setting both variables.
- **Standalone Cloudflare/Wrangler preview:** add both as Worker variables in the Cloudflare dashboard (or the Wrangler config without committing values to this repo). Keep this path for preview only; self-host Docker remains the only production target.
- **Local development and localhost preview:** no action. `import.meta.env.DEV` and loopback hosts are already allowed.

### 2.4 F-07 — External audit key and anchor

`selfhost/audit-integrity.mjs` now accepts external file paths:

- `AEROPLAN_AUDIT_SIGNING_KEY_FILE`: Ed25519 signing key outside the data directory.
- `AEROPLAN_AUDIT_ANCHOR_FILE`: audit anchor outside the data directory.

Rules:

- Default paths remain `<data-directory>/audit-signing.key` and `<data-directory>/audit.anchor.json` for compatibility with existing installs.
- An explicit external path that resolves inside the data directory is rejected with an error. The key and anchor paths must also differ.
- Missing key or anchor fails closed on reopen; nothing is regenerated.
- A wrong key (key ID mismatch) fails verification.
- Parent directories for configured paths are created with owner-only mode where the OS supports it; key files are written with mode `0o600` and exclusive create.
- `selfhost/full-backup.mjs` copies the configured signing key into the encrypted snapshot and writes the anchor into the snapshot. Backup validation verifies the snapshot's own key and anchor files, not live environment paths. Restore returns a self-contained directory with key and anchor in the default locations.
- If a restored installation uses external paths, point the environment variables to that installation's key and anchor after restore. A restored anchor older than the active external anchor will fail closed as truncation until the operator completes the documented restore step.
- Windows limitation: POSIX key-mode checks are not enforced on Windows. Operators must protect the key directory with Windows ACLs and must not store it on the data volume.

Threat model: external key/anchor paths separate the audit trust root from the database volume. They do not protect against an actor who controls both the database and the external key/anchor location.

## 3. Tests Added and Run

Run with Bun 1.4.2 on 2026-12-27 (Node/npm/node_modules are absent in this environment):

| Command | Result |
|---|---|
| `bun tests/deployment-trust.test.mjs` | PASS — 59 checks: D1 guard fails closed, managed `*.chatgpt.site` hosted preview works by default, explicit preview acknowledgement, local preview, identity trust on managed hosts and explicit opt-in, header stripping allowlist |
| `bun tests/audit-key-isolation.test.mjs` | PASS — 20 checks: external key/anchor creation, no copies in data directory, reopen, encrypted backup and restore, missing key fails closed, wrong key fails closed, missing anchor fails closed, inside-data-dir key rejected, self-contained restore |
| `bun selfhost/audit-integrity.test.mjs` | PASS — 21 checks (existing suite unchanged) |
| `bun tests/audit-initialization.integration.mjs` | PASS — 58 checks (existing T9–T21 suite unchanged) |
| `bun selfhost/full-backup.test.mjs` | PASS — 35 checks (existing backup suite unchanged) |

Added to the `selfhost/test.mjs` coverage list so CI runs the new tests.

Not run locally in this environment: `tsc --noEmit`, lint ratchet, production build, Docker/HTTP suite, and GitHub Actions. CI run [#52060243050](https://github.com/shammout89/airplan1/actions/runs/52060243050) for commit `1360287` completed successfully. It covered `npx tsc --noEmit`, `npm run lint:gate`, the coverage suite with the new tests, `npm run build:docker`, `docker build`, and `node selfhost/http.test.mjs`.

## 4. Documentation Alignment

- `README.md`: deployment roles and audit-key environment variables.
- `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md`: Option A status and external key/anchor configuration.
- `docs/PHASE_B_COMPLETE_OWNER_REVIEW_REPORT.md`: supersession note for the historical `ab287eb`/run 966 evidence.
- `docs/PHASE_B_APPROVAL_GOVERNANCE.md`: Phase B remains **OPEN**; `finalClosure=false`.
- `docs/PROGRESS_STATE.json` and `docs/IMPLEMENTATION_PROGRESS_AR.md`: verification record for this milestone.

The Phase 1 audit reports under `docs/phase1-audit/` remain read-only snapshots of the inspected commit. F-02, F-03, and F-07 are implemented for the decided deployment model and verified by CI run `52060243050`; owner review remains open. Phase B remains **OPEN** and `finalClosure=false`.

## 5. Hosted Preview Fix (post-decision follow-up)

The first F-02/F-03 revision required both environment variables on every hosted deployment because the repository had no way to supply them. Hosted `*.chatgpt.site` previews now work without repository-external configuration, while custom domains and standalone Cloudflare deployments remain fail-closed. The variables remain supported and are documented in Section 2.3. `worker/index.ts` passes the request hostname to both `deploymentTrust()` and `trustPlatformIdentity()`; `tests/deployment-trust.test.mjs` covers the managed host namespace, lookalike rejection, and custom-host opt-in.
