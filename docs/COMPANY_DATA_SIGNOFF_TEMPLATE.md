# Company-Data Sign-Off Template — AeroPlan

Status: PENDING REAL APPROVER SIGN-OFF. This template is not a sign-off by itself.
Synthetic data is never treated as a real sign-off.

## 1. Dataset scope (real production data)

- Workspace / company: ____________________
- Environment: production / staging (circle one)
- Data categories included (circle all that apply): aircraft, tasks, certificates, compliance records, AD directives, maintenance planning, documents, users/roles
- Record counts by category:
  - aircraft: ______
  - tasks: ______
  - certificates: ______
  - AD directives: ______
  - other: ______
- Date range covered: from ______ to ______
- Exclusions / known gaps: ____________________

## 2. What is being signed off

The approver confirms that the synthetic-data validation results (tests, SLO, cron tick) are acceptable to carry into production with the real dataset above, and that the real dataset has been reviewed for accuracy and completeness.

## 3. Approver

- Full name: ____________________
- Role / title: ____________________
- Company / department: ____________________
- Email: ____________________
- Authority to sign (owner / maintenance manager / quality manager): ____________________

## 4. Date and method

- Sign-off date (ISO-8601): ____________________
- Method (in person / email / signed PDF / ticket): ____________________
- Ticket / reference number: ____________________

## 5. Evidence references

List the evidence the approver reviewed (paths, commit IDs, test outputs):

- Commit (main HEAD): ____________________
- Test results: ____________________
- SLO monitoring window: 2026-12-20 -> 2026-12-27 (no failures observed: yes/no)
- Production cron tick: 2026-12-20T11:29:58.343Z (status ok, 1 skipped, 0 failed): yes/no
- Real-feed import run (>50 items): yes/no, count: ______
- Other evidence: ____________________

## 6. Statement

I have reviewed the dataset scope and the evidence listed above. I approve the use of AeroPlan with this production dataset.

Signature: ____________________  Date: ____________________

---

Notes:
- Do not record this as a pass until a real approver completes sections 1-6.
- Synthetic data (selfhost/seed-sample-data.mjs) is not a substitute for this sign-off.
- After completion, update docs/PROGRESS_STATE.json and docs/IMPLEMENTATION_PROGRESS_AR.md with the approver, date, and evidence references. Do not change finalClosure to true unless all remaining blockers (SLO window, NVDA, etc.) are also closed.