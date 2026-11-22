# Current checkpoint — AeroPlan 0.20.0

Documented correction request upgrade (0.20.0): the «طلب تصحيح موثق» modal in the Operations/controlled-corrections tab was rebuilt as a sectioned international CAMO form — 880px modal with sticky header/footer, three section headings (scope & target record / proposed values / documentation & reason), a live target-record context card (aircraft current FH/FC + counter verification time for counters kind; flight identity with route/cities/UTC departure for usage kind; approved completion identity for completion kind), per-field current-value lines and live delta chips (+/- FH/FC/minutes computed client-side from before/proposed, using the stored `before` snapshot when editing a draft), reason textarea bounded 5..2000 chars aligned with server validation, full-width supporting-document reference. The corrections detail panel gained a four-step independent approval path stepper (draft/submit/review/approve with now/done highlighting), a target meta row and delta chips inside the before/proposed compare table; draft rows use a neutral badge instead of the pending-review amber. Zero field/schema/API/payload changes — saveCorrection body, submit/review/approve/return actions, permissions and etag handling unchanged. Registered tests/correction-request-modal.integration.mjs (18 DOM checks) into selfhost/test.mjs permanent suite — all 45 regression groups, 799 API checks, 245 production HTTP checks, 18 correction-modal component checks, strict TypeScript and production build passed. Evidence: docs/proof/correction-request-0.20.0-2026-11-23/

Prior checkpoint (0.19.0): Flight leg view upgrade (0.19.0): the flights table and the «تفاصيل الرحلة» modal (opened by the view button in the Operations/flight-utilization area) were rebuilt to the international leg-view model — hero route `AMM → AQJ` with airport-city enrichment from the airports domain, UTC departure timeline with a computed (view-only) arrival, metric cards (minutes + FH equivalent, cycles, counter impact ΔFH/ΔFC), before/after counter movement flows with deltas, status chips with copyable sector reference, audit grid (aircraft/posted by/posted at), wider 780px modal with sticky header/footer, Escape/outside-click/close-button dismissal, autoFocus, print-optimized footer button with break-avoid rules, and mobile single-column layout. Flights table rows got city sub-lines, mono FH/reference cells and hover feedback. Zero field/schema/API/payload changes — all 44 regression groups, 799 API checks, 245 production HTTP checks, 12 flight-detail modal component checks (now registered in selfhost/test.mjs permanent suite), strict TypeScript and production build passed. Evidence: docs/proof/flight-leg-view-0.19.0-2026-11-23/

Prior checkpoint (0.18.1): Directive modal alignment pass (0.18.1): the «توجيه إلزامي جديد / تعديل التوجيه» form in the fleet mandatory-directives tab was rebuilt on a single two-column grid — previously multiple stacked `.formgrid` blocks (50px gaps) with bare labels whose subject/supersedes/method inputs rendered at browser default width. Now: consistent column edges, full-width rows for subject / source reference / compliance method, three section headings (identity / compliance & recurrence / source & method), recurring checkbox bottom-aligned with the interval field (42px, 17px checkbox), LTR mono code fields (number/revision/supersedes), wider 880px modal with sticky header/footer via the existing `formfieldset` reset, deadline min = issue date, autoFocus, autoComplete off. Zero field/schema/API/payload changes — all 44 regression groups, 799 API checks, 245 production HTTP checks, strict TypeScript and production build passed; visual check at 1280px and 390px for add and edit modes.

Prior checkpoint (0.18.0): AD/SB directive management upgraded to the international MRO model: lifecycle (supersede/cancel with archive and restore), etag-protected directive editing, authority/revision/category/supersedes identity, editable applicableModels, repetitive ADs with computed per-aircraft forecast (ok/due_soon/overdue without touching stored statuses), planned/due dates per tail, 7 KPI cards, search/filters/sorting, and regulator CSV export. All new fields are conditional in the normalizers — 0.17.1 records and backups canonical-match unchanged, no migration. Evidence: docs/proof/ad-management-0.18.0-2026-11-22/ (44 regression groups, 245 production HTTP checks, 31 component checks, strict TypeScript and production build passed). Target Windows/Docker, actual browser and real-company acceptance remain pending. The prior records below are historical; do not reset implemented features.

---

# Current checkpoint — AeroPlan 0.16.0

Customer setup, owner-only company history, guided first use and explicitly partial view exports are software_verified. TypeScript, production build and all 43 regression groups passed. See docs/PROGRESS_STATE.json, docs/TEST_REPORT_0_16_0_AR.md and docs/CUSTOMER_SETUP_0_16_0_AR.md. Target Windows/Docker, actual browser and real-company acceptance remain pending. The prior records below are historical; do not reset implemented features.

---

# Latest QR checkpoint

QR enrollment, local SVG generation, manual fallback, numeric localization and retained pending confirmation are software-verified. All 29 regression scripts passed, including 57 MFA and 159 production HTTP checks; independent decoding passed for 9 QR images (60 assertions). User-host installation and phone enrollment remain pending. A new npm audit was blocked by automatic approval review; no new audit result is claimed.

# AeroPlan implementation and verification

Status rule: an item is complete only after its implementation, relevant regression tests and production build pass. Company operational acceptance requires company evidence and independent review; synthetic fixtures never satisfy it.

## Current authoritative checkpoint — 2026-11-16 13:50 Asia/Amman

The 0.13.0 implementation was preserved, installed with npm ci, rebuilt and revalidated in this session. All 29 test scripts passed, including 157 production HTTP checks; the current full dependency audit reports zero known findings. Representative load P95 was 275 ms with zero errors. Isolated restore plus validation took 1452 ms; maintenance-gateway recovery plus checks took 5741 ms.

The original implementation checkboxes below denote software verification. Full phase closure remains pending for every applicable unexecuted UI, Windows/Docker or real operational check. Browser launch was blocked before opening a page; Docker/PowerShell were unavailable. The precise current status and resume point are in docs/PROGRESS_STATE.json and docs/IMPLEMENTATION_PROGRESS_AR.md. Older checkpoints below are history, not a current outstanding-work list. Do not restart the implementation.

## Ordered work

- [x] F01/F03: central task validation; invalid dates/counters fail closed on entry, review, reports and restore.
- [x] F02: every maintenance task closes through an independently approved accomplishment, including manual tasks and external evidence.
- [x] F04: component forecast includes life and overhaul, with independent unit utilisation.
- [x] F05: task-level package timetable, dependencies, resource capacity and due-limit checks.
- [x] Dependencies: assess advisories, update compatible packages and verify the production path.
- [x] AMP: scalable searchable task definitions and controlled bulk import.
- [x] Opening status: approved Last Done/Next Due migration with source evidence.
- [x] Unit task targets and source-specific counters; component hierarchy and history.
- [x] Controlled AMP revision comparison and transition without rewriting history.
- [x] Future sectors, forecast by planned utilisation, station opportunities and scenarios.
- [x] Structured applicability, modifications/repairs, storage and return-to-service follow-up.
- [x] Qualifications, tool calibration, part batches/certificates and work-card evidence.
- [x] Reliability follow-up, statistical exposure, corrective actions and frozen reports.
- [x] Security/operations: functional access restrictions, second factor, audit integrity and measured isolated recovery.
- [x] Integration contract authoring and isolated acceptance checks; live company connections remain acceptance inputs.
- [x] Final regression, production build, representative load and distributable source package.
- [ ] Company host and operational acceptance: Windows/Docker, browser interaction and visual review, company sources and real external connections.

## Verification record

Baseline 0.12.0 was built and passed the supplied Node/SQLite test suite during the preceding review. Additional synthetic review checks reproduced F01–F05. No operational acceptance has been recorded.

## Inputs required for real operational acceptance

Approved aircraft maintenance programmes and source documents; fleet and component opening records; actual staff authorisations and procedures; external-system endpoints/credentials; backup destination/key custody; target Windows/Docker host; organisation review and sign-off. These remain pending until supplied and verified and do not block isolated software work.

Verified checkpoint: strict TypeScript and native production build passed. The supplied Node/SQLite regression suite passed, including 799 base API checks, 325 advanced API checks, 152 scheduling API checks and 125 HTTP checks. New remediation suite: 40 checks; package timetable suite: 20 checks. Production dependency audit: zero advisories. Full build-tool dependency audit still has advisories and remains in progress.

Second verified checkpoint: full suite passed on the updated framework and migrated test tools. The 10000-definition fixture passed indexed paging/search, preview/commit, independent approval, task initialization and semantic backup checks. Opening-status workflow passed independent approval and semantic backup; opening engine passed 16 cases. Full dependency audit returned zero findings across production and build dependencies. UI browser access is blocked by the test environment and is not recorded as a visual pass.

Third verified checkpoint: nested assemblies resolve ancestor counters, preserve life after detach, reject cycles and occupied positions, and guard historical counter references. Unit tasks use approved source definitions, documented/opening baselines, reviewed execution and recurrence, permitted variations and source-specific counters. 66 new API checks passed, together with the complete existing regression suite and production build.

Fourth verified checkpoint: controlled programme comparison covers every affected open duty and new obligation in an explicitly selected asset scope. Changed intervals require calculated replacement; prior accomplishments remain intact. Sector plans have independent approval, scenario isolation, station opportunities, intra-sector FH/FC projection and explicit gaps for independent counters. Expanded domain API fixture passed 108 checks and future projection passed 14 cases; full suite, native production build and strict types passed again.

Fifth verified checkpoint: 73 quality API checks and 67 engineering checks passed, together with strict TypeScript, a fresh native production build and the complete regression suite. Credential validity and model scope, independent inspection identity, calibration over the whole work window, traced stock lots and measured complete work cards are enforced. Storage is protected from direct status changes and return requires completed reactivation work plus a valid release authorisation. These are recorded-source checks; actual company licences and certificates remain acceptance inputs. Resource reservations remain planning capacities; work-card gates validate actual resources and materials.

Sixth verified checkpoint: strict TypeScript, native production build and full regression passed. Additional checks: 42 MFA, 21 signed audit, 30 functional access policy, 27 statistical reference cases, 56 reporting and 50 interface contract cases. Production HTTP checks increased to 151. Real paginated HTTP and TLS SMTP contract tests passed (34 checks); these use disposable local sources, not company systems. Report snapshots support explicit historical-at-capture approval or strict current-source approval, preserve figures and validate mathematical confidence bounds on restore. Signed audit exports and full encrypted restore include protected key continuity. Representative recovery timing and final packaging remain pending.

Release 0.13.0 verification: full regression, strict types and production build passed. Added 77 unit amendment checks and 17 reliability exposure/classification checks. MFA increased to 49, complete backup to 35 and production HTTP to 157. Recovery load exposed and fixed a missing-row maintenance-gate defect; the fixture now asserts exact maintenance state and production readiness 503. Representative reading load P95: 680ms with 40 requests at concurrency 5 on 120 aircraft / 10000 tasks / 5000 flights. Full encrypted restore measured 3.793s, and maintenance gateway plus verification 14.802s, including 15004 signed audit events and 200 objects. Full dependency audit: zero known advisories. Browser launch remained blocked by host socket policy; Docker and PowerShell unavailable. See docs/TEST_REPORT_0_13.md for scope, proof files and remaining company acceptance.

Distributable verification: the source ZIP passed archive integrity and protected-path checks, was extracted to a separate directory and rebuilt using the same locked dependencies, then passed strict types and 157 production HTTP checks again. Both builds have the same source fingerprint. Only verification documentation changed after that source comparison. The target-host and company acceptance item remains open.
