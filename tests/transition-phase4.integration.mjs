// Phase 4 Aircraft Transition Management integration: final transition report action,
// report visibility in the portfolio read model, authorization, and report input validation.
import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

const f = await fixture();
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

try {
  const leaseData = {
    aircraftId: f.planeId, lessor: 'SYNTHETIC LESSOR', reference: 'LEASE-P4-1', leaseType: 'dry',
    accrualStart: '2026-12-01', redeliveryDate: '2026-12-31', settlementCycle: 'monthly', returnNoticeDays: 90,
    plannedUtilization: { hoursPerDay: 4, cyclesPerDay: 2 }, returnLimits: { hours: '', cycles: '' },
    reserves: [{ code: 'AIRFRAME', basis: 'flight_hour', rate: 100, cap: 0, openingBalance: 0 }],
    notes: 'SYNTHETIC LEASE', evidenceVersionIds: [f.evidence],
  };
  const contract = await f.call('planner', 'control', { action: 'save', kind: 'lease_contract', data: leaseData });
  await f.approve('control', contract.id);
  const created = await f.call('planner', 'control', {
    action: 'save', kind: 'redelivery_case',
    data: { transitionType: 'lease_redelivery', aircraftId: f.planeId, contractId: contract.id, caseType: 'end_of_lease', effectiveRedeliveryDate: '2026-12-31', parties: [{ role: 'lessee', organization: 'SYN OPERATOR' }], evidenceVersionIds: [f.evidence] },
  });
  const caseId = created.id;
  await f.approve('control', caseId);
  const action = async (who, body, status = 200) => {
    const row = await f.row(caseId);
    return f.call(who, 'control', { action: 'case', id: caseId, etag: row.etag, data: body }, status);
  };

  // 1. Contract scope then final report: report contains current and historical sections
  await action('planner', { action: 'contract_scope_save', kind: 'lease', reference: 'LEASE-P4-1', description: 'Synthetic lease scope' });
  await action('planner', { action: 'final_report', note: 'Interim final report for review' });
  let row = await f.row(caseId);
  eq(row.data.finalReports.length, 1);
  const rpt = row.data.finalReports[0];
  eq(rpt.trigger, 'manual');
  eq(rpt.generatedBy, 'planner');
  eq(rpt.note, 'Interim final report for review');
  eq(rpt.report.identity.transitionType, 'lease_redelivery');
  eq(rpt.report.identity.leaseBased, true);
  eq(rpt.report.identity.contractReference, 'LEASE-P4-1');
  eq(rpt.report.current.readiness.dimensions.length, 18);
  eq(rpt.report.historical.contractBasisCount >= 1, true);
  ok(rpt.report.historical.latestContractBasis.contractScope.some((s) => s.reference === 'LEASE-P4-1'));
  ok(typeof rpt.report.current.readiness.overall === 'string');
  eq(row.data.history[row.data.history.length - 1].action, 'final_report');
  eq(row.data.history[row.data.history.length - 1].details.id, rpt.id);
  checks++;

  // 2. Portfolio read model exposes report counters and the immutable report list
  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'viewer', 'oai-authenticated-user-email': 'viewer@example.test' });
  const res = await f.api.redeliveryCases(new Request('https://test.local/api/redelivery-cases', { headers: { origin: 'https://test.local' } }));
  eq(res.status, 200);
  const j = await res.json();
  const listed = j.cases.find((c) => c.id === caseId);
  ok(!!listed);
  eq(listed.finalReportCount, 1);
  eq(listed.latestFinalReport.id, rpt.id);
  eq(listed.latestFinalReport.trigger, 'manual');
  eq(listed.data.finalReports.length, 1);
  checks++;

  // 3. Authorization and input validation
  await action('viewer', { action: 'final_report', note: 'Viewer attempt' }, 403);
  await action('planner', { action: 'final_report', note: 'x'.repeat(501) }, 400);
  row = await f.row(caseId);
  eq(row.data.finalReports.length, 1, 'refused report attempts do not change stored reports');
  checks++;

  // 4. Second report appends; first report content is preserved unchanged
  const firstReport = structuredClone(row.data.finalReports[0]);
  await action('planner', { action: 'final_report', note: 'Second report after review' });
  row = await f.row(caseId);
  eq(row.data.finalReports.length, 2);
  eq(row.data.finalReports[0], firstReport, 'earlier final report is not rewritten');
  eq(row.data.finalReports[1].note, 'Second report after review');
  checks++;

  console.log(`${checks} transition-case phase4 integration checks passed.`);
} finally {
  await f.cleanup();
}
