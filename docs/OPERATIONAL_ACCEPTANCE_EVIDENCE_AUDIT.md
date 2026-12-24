# Operational Acceptance Evidence Audit

**Audit type:** Read-only diagnostic. No code, data, configuration, or repository changes were made.

---

## A. Audit Metadata

| Field | Value |
|---|---|
| Current branch | `main` |
| Latest commit SHA | `d54ce5f6fd64f409f9bed6d37eefe54760331757` |
| Audit timestamp (UTC) | 2026-12-24 (session date) |
| Environment audited | Local repository + committed evidence artifacts only |
| Read-only confirmation | Yes. No files were modified, no commits or pushes were made, no database was accessed or changed. |

---

## B. SLO Evidence

### B.1 SLO Targets (from `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md` and `docs/OPERATIONAL_ACCEPTANCE_RUNBOOK_AR.md`)

| Metric | Target | Source |
|---|---:|---|
| Availability | >= 99.5% | Operational acceptance plan, section 4 |
| Read p95 | < 500 ms | Operational acceptance plan, section 4 |
| Write p95 | < 1000 ms | Operational acceptance plan, section 4 |
| Continuous monitoring | 7 days uninterrupted | Operational acceptance plan, section 4 |
| RLS isolation | 100% pass (`pg-rls-test`) | Operational acceptance plan, section 4 |

### B.2 Available Evidence

| Evidence | Path | Description |
|---|---|---|
| SLO monitor log | `docs/proof/operational-acceptance-2026-12-20/slo-monitor.log` | Health-check latency log, 1-minute interval |
| Docker HTTP acceptance | `docs/proof/operational-acceptance-2026-12-20/docker-http-acceptance.log` | 316 production HTTP checks, exit 0 |
| Company data sign-off template | `docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md` | Pending (unfilled) |

### B.3 SLO Monitor Log Analysis

| Metric | Value |
|---|---|
| First entry | 2026-12-19T15:44:38.880Z |
| Last entry | 2026-12-20T07:06:27.881Z |
| Total span | 15.36 hours |
| Total entries | 704 |
| HTTP 200 responses | 627 |
| Errors (socket hang up) | 77 |
| Availability (200/total) | 89.06% |
| p95 (healthz only) | 32 ms |
| p99 (healthz only) | 136 ms |
| Max latency | 2329 ms |
| Min latency | 3 ms |
| Error window | 2026-12-20T01:51:14Z to 2026-12-20T03:07:14Z (1.27 hours) |

### B.4 SLO Assessment

| SLO Target | Evidence | Result |
|---|---|---|
| Availability >= 99.5% | Measured 89.06% over 15.36 hours (627/704 requests). 77 consecutive failures ("socket hang up") during a 1.27-hour window. | **FAIL** |
| Read p95 < 500 ms | Only `/healthz` endpoint was monitored. No read-operation (API query) latency was measured. Healthz p95 = 32 ms, but this does not represent application read latency. | **NOT PROVEN** |
| Write p95 < 1000 ms | No write-operation latency was measured. The SLO monitor only polls `/healthz`. | **NOT PROVEN** |
| Continuous monitoring 7 days | Monitoring span was 15.36 hours, not 7 days. A 1.27-hour outage occurred within that window. | **NOT PROVEN** |
| RLS isolation 100% | No `pg-rls-test` execution evidence found. The product currently uses SQLite (not PostgreSQL), so RLS is not applicable to the current architecture. See section D. | **ARCHITECTURE DECISION REQUIRED** |

### B.5 SLO Conclusion

SLO is **NOT PROVEN**. The only available monitoring log covers 15.36 hours (not 7 days), shows an availability of 89.06% (below the 99.5% target), and monitors only the `/healthz` endpoint (not real read/write operations). No 7-day continuous monitoring evidence exists. No write p95 or RLS isolation data is available.

---

## C. Company Data Evidence

### C.1 Acceptance Cases (62 cases)

The acceptance case catalog is defined in `lib/acceptance.ts`. It contains 62 cases, all marked `critical: true` and `version: '1'`. Categories include:

- Company setup and exports
- Settings and aircraft catalogues
- AMP library
- Assembly units and tasks
- Program transition
- Future sector forecasting
- Engineering storage
- Workcard quality
- Reliability follow-up
- MFA and access policy
- Signed audit
- Integration contract
- Scheduling bases and variations
- Live operations and inventory
- SMTP delivery
- Reminder escalation
- Production HTTPS
- Production observability
- Reliability exposure
- Post-restore services
- Aircraft draft and reference
- Full backup automation, key protection, failure detection
- Full restore
- APU independent counters
- Unit overhaul and correction
- Defect register and MEL rules
- Technical applicability and revision
- Document versions
- Excel import
- Material issue
- Field config
- Custom policy
- Alerts and reports
- Backup integrity and restore drill
- Recovery controls
- Forecast match
- Resource conflict
- Component life and movement
- Login roles and deny-write
- Flight total and duplicate prevention
- Independent correction
- Completion impact
- Concurrency
- Engineering case

### C.2 Acceptance State Logic (from `lib/acceptance-state.ts`)

A case reaches `approved` status only when ALL of the following are true:
1. A result record exists with `result = 'passed'`
2. `evidenceType = 'company_case'` (real company data, not synthetic)
3. `engineeringReviewed = true`
4. A non-empty `evidenceSnapshot` array exists
5. The result matches the current deployment, recovery epoch, and build fingerprint
6. An independent review record exists with `decision = 'accept'` and matching `resultDigest`
7. The reviewer is a different user from the tester (`reviewer.actorId !== tester.actorId`)

`allApproved` is true only when ALL 62 cases have status `approved`.

`releaseStatus` is `accepted` only when `allApproved` is true AND a valid signoff record exists matching the current fingerprint.

### C.3 Company Data Sign-Off Status

| Item | Status |
|---|---|
| Sign-off template | `docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md` — Status: PENDING REAL APPROVER SIGN-OFF |
| Real company data | Not provided. Template is unfilled. |
| Independent review | Not performed. No review records found. |
| Owner sign-off | Not performed. No signoff records found. |
| `allApproved` | `false` (no cases approved) |
| `releaseStatus` | `not_accepted` |
| Published evidence | None for company cases |

### C.4 Company Data Assessment

| Question | Answer |
|---|---|
| Are all 62 cases complete? | No. No results have been recorded. All cases are `untested`. |
| Are there real company data and published evidence? | No. No real company data has been provided. |
| Was independent review performed? | No. |
| Is the final sign-off valid? | No. The template is unfilled and no signoff record exists. |

**Result: BLOCKED – REAL COMPANY DATA NOT PROVIDED**

No synthetic data or test results are presented as real company data. The 62 acceptance cases require real company data evidence (`evidenceType = 'company_case'`), independent engineering review, and owner sign-off — none of which have been completed.

---

## D. Environment and Architecture

### D.1 Database Architecture Decision (from `docs/POSTGRES_DECISION_AR.md`)

| Item | Value |
|---|---|
| Current database | SQLite (WAL mode) via `node:sqlite` (`DatabaseSync`) |
| Cloud deployment | Cloudflare D1 (Workers environment) |
| PostgreSQL | Not implemented. No converter, no migration script, no performance comparison. |
| RLS | Not applicable. SQLite does not support row-level security. RLS is a PostgreSQL feature. |
| Decision | SQLite retained for single-tenant per-customer installations. PostgreSQL re-evaluation triggers: multi-tenant SaaS, concurrent writers, data size limits, HA/PITR requirements, advanced analytics. |

### D.2 Environment Applicability of SLO Targets

| SLO Target | Applicable Environment | Notes |
|---|---|---|
| Availability 99.5% | Any (if monitored) | Currently only 15.36 hours of healthz monitoring exists. |
| Read p95 < 500 ms | Requires load testing on the target environment | No load test has been run against real operations. |
| Write p95 < 1000 ms | Requires load testing on the target environment | No write latency data collected. |
| RLS isolation 100% | PostgreSQL only | Not applicable to current SQLite architecture. Requires ARCHITECTURE DECISION. |

### D.3 Architecture Conflicts

| Conflict | Description | Status |
|---|---|---|
| SLO mentions PostgreSQL multi-tenant | The operational acceptance plan references "PostgreSQL multi-tenant" SLO targets, but the product currently uses SQLite (single-tenant). | **ARCHITECTURE DECISION REQUIRED** — The owner must decide whether to (a) adapt SLO targets to SQLite, or (b) proceed with PostgreSQL migration. No migration has been performed. |
| RLS isolation test | `pg-rls-test.mjs` is referenced but no execution evidence exists. RLS is a PostgreSQL feature not available in SQLite. | **ARCHITECTURE DECISION REQUIRED** — RLS testing requires PostgreSQL, which is not the current database. |
| SLO monitoring endpoint | The SLO monitor only checks `/healthz`, not real application operations (reads/writes). | Measurement gap. Requires a monitoring solution that tests actual API endpoints. |

---

## E. Browser Verification

### E.1 Screens Reviewed

| Screen | Reviewed | Notes |
|---|---|---|
| Operational Acceptance screen | Not accessible in this audit session | No authenticated browser session with real company data was available. The acceptance screen requires a live workspace with company data. |
| 62 acceptance cases screen | Not accessible | Same as above. |
| Evidence and review display | Not accessible | Same as above. |
| Release Sign-off button | Not accessible | Same as above. |
| SLO Dashboard | Not found | No SLO dashboard UI exists in the application. SLO is tracked via external monitoring only. |

### E.2 Console and Network Errors

Not applicable. No browser session was established for this audit because no isolated production-equivalent environment with real company data was available, and the audit is read-only.

### E.3 Tests That Could Not Be Performed

| Test | Reason |
|---|---|
| Browser review of acceptance screen | Requires authenticated session with real company data. Not available. |
| Browser review of 62 cases | Same as above. |
| Browser review of evidence/reviews | Same as above. |
| Browser review of sign-off button | Same as above. |
| SLO Dashboard review | No SLO dashboard exists in the application UI. |

---

## F. Blockers

### F.1 Missing Data or Permissions

| Blocker | Description |
|---|---|
| No real company data | No real company dataset has been provided. The acceptance template is unfilled. |
| No independent review | No independent reviewer has reviewed any acceptance case. |
| No owner sign-off | No workspace owner has signed off on the release. |
| No 7-day SLO monitoring | Only 15.36 hours of healthz monitoring exists. |
| No RLS test environment | RLS requires PostgreSQL, which is not the current database. |

### F.2 Incomplete Measurements

| Measurement | Status |
|---|---|
| Availability | 89.06% (target 99.5%) — FAIL |
| Read p95 | NOT PROVEN (only healthz monitored) |
| Write p95 | NOT PROVEN (no write latency data) |
| 7-day continuous monitoring | NOT PROVEN (only 15.36 hours) |
| RLS isolation | ARCHITECTURE DECISION REQUIRED |

### F.3 Incomplete Acceptance Cases

All 62 acceptance cases are `untested`. No results, reviews, or signoffs have been recorded.

### F.4 Decisions Requiring Owner Approval

1. **Database architecture:** Whether to proceed with PostgreSQL migration (for RLS and multi-tenant SLO) or adapt SLO targets to the current SQLite architecture.
2. **SLO monitoring approach:** Whether to implement application-level monitoring (real read/write endpoints) or continue with healthz-only monitoring.
3. **NVDA completion:** Whether to complete the remaining 5 blocked NVDA dialog tests or waive them.
4. **Company data sign-off:** Whether to provide real company data for acceptance testing.

---

## G. Final Assessment

### Overall Classification: **NOT PROVEN**

| Area | Classification | Reason |
|---|---|---|
| SLO Availability | **FAIL** | Measured 89.06% over 15.36 hours, below 99.5% target. 1.27-hour outage occurred. |
| SLO Read p95 | **NOT PROVEN** | Only `/healthz` monitored. No real read-operation latency data. |
| SLO Write p95 | **NOT PROVEN** | No write-operation latency data collected. |
| SLO 7-day monitoring | **NOT PROVEN** | Only 15.36 hours of monitoring exists. |
| RLS isolation | **ARCHITECTURE DECISION REQUIRED** | Requires PostgreSQL; product uses SQLite. |
| Company data sign-off | **BLOCKED** | No real company data provided. Template unfilled. |
| 62 acceptance cases | **NOT PROVEN** | All untested. No results, reviews, or signoffs. |
| NVDA accessibility | **PARTIALLY PASSED** | 39/39 screens Pass, 30 dialogs Pass, 5 dialogs Blocked. Not complete. |
| Docker/Windows | **PASS** | 316 HTTP checks passed, Docker build succeeded, container healthy. |
| finalClosure | **false** | Multiple blockers remain. |

---

## H. Owner Decisions

The following decisions require the project owner's explicit approval. No action has been taken on any of them.

1. **PostgreSQL migration decision:** The operational acceptance plan references PostgreSQL multi-tenant SLO targets and RLS isolation. The product currently uses SQLite. The owner must decide whether to (a) migrate to PostgreSQL, or (b) adapt SLO and acceptance criteria to the SQLite architecture. No migration has been performed.

2. **SLO monitoring scope:** The current SLO monitor only checks `/healthz`. The owner must decide whether to implement monitoring of real read/write API endpoints to measure actual application latency, or accept healthz-only monitoring.

3. **7-day SLO evidence:** No 7-day continuous monitoring has been performed. The owner must decide whether to run a 7-day monitoring window and what constitutes acceptable evidence.

4. **Company data provision:** No real company data has been provided for acceptance testing. The owner must decide whether to provide real company data (aircraft, tasks, certificates, AD directives, maintenance records, documents, users/roles) in an isolated environment.

5. **NVDA completion:** 5 dialogs remain Blocked due to missing data or preconditions. The owner must decide whether to complete these tests or waive them.

6. **Acceptance case execution:** All 62 acceptance cases are untested. The owner must decide when and by whom to execute them with real company data.

7. **Independent review assignment:** No independent reviewer has been assigned. The owner must designate a reviewer (QA or client) for the 62 acceptance cases.

8. **Release sign-off timing:** No owner sign-off has been performed. The owner must decide when to perform the final release sign-off.

---

## Summary of Answers to Required Questions

1. **Is SLO actually achieved?** No. Availability measured at 89.06% (target 99.5%). Read p95 and write p95 are NOT PROVEN. RLS is ARCHITECTURE DECISION REQUIRED.

2. **Are there 7 days of continuous evidence?** No. Only 15.36 hours of monitoring exists.

3. **Do the measurements apply to the correct environment?** Partially. The healthz monitoring applies to the Docker self-hosted environment. However, it only checks the health endpoint, not real operations. The SLO targets reference PostgreSQL, which is not the current database.

4. **Are all 62 acceptance cases complete?** No. All are untested.

5. **Is there real company data and published evidence?** No. No real company data has been provided.

6. **Was independent review performed?** No.

7. **Is the final sign-off valid?** No. The template is unfilled and no signoff record exists.

8. **What prevents `finalClosure` from being true?**
   - SLO not achieved (availability 89.06% < 99.5%)
   - No 7-day monitoring evidence
   - No read/write p95 data
   - RLS not applicable (SQLite architecture)
   - No real company data
   - No independent review
   - No owner sign-off
   - 62 acceptance cases untested
   - NVDA partially complete (5 dialogs Blocked)

9. **What is the recommended next step?**
   - Owner decision on database architecture (PostgreSQL vs. SQLite SLO adaptation).
   - Owner decision on providing real company data.
   - If PostgreSQL is chosen: implement RLS, run pg-rls-test, and collect 7-day monitoring.
   - If SQLite is retained: adapt SLO targets, implement application-level monitoring, and run 7-day window.
   - Complete NVDA dialog tests.
   - Execute 62 acceptance cases with real company data.
   - Perform independent review and owner sign-off.