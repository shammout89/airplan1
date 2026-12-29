// Redelivery case lifecycle through the real control API and SQLite: approved lease
// contract required, approval workflow, lifecycle actions with permissions and
// published evidence, separate lessor acceptance / handover / financial / custody,
// reopening with preserved history, and the read-only portfolio endpoint.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {fixture} from './controlled-fixture.mjs';

await mkdir('.sites-runtime', {recursive: true});
await build({stdin: {contents: `export {redeliveryDimensions} from './lib/redelivery-case';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/redelivery-case-lib.mjs', bundle: true, platform: 'node', format: 'esm'});
const f = await fixture();
let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

try {
  const leaseData = {
    aircraftId: f.planeId, lessor: 'SYNTHETIC LESSOR', reference: 'LEASE-RD-1', leaseType: 'dry',
    accrualStart: '2026-12-01', redeliveryDate: '2026-12-31', settlementCycle: 'monthly', returnNoticeDays: 90,
    plannedUtilization: { hoursPerDay: 4, cyclesPerDay: 2 }, returnLimits: { hours: '', cycles: '' },
    reserves: [{ code: 'AIRFRAME', basis: 'flight_hour', rate: 100, cap: 0, openingBalance: 0 }],
    notes: 'SYNTHETIC LEASE', evidenceVersionIds: [f.evidence],
  };
  const contract = await f.call('planner', 'control', { action: 'save', kind: 'lease_contract', data: leaseData });
  const caseBody = { aircraftId: f.planeId, contractId: contract.id, caseType: 'end_of_lease', effectiveRedeliveryDate: '2026-12-31', caseManager: 'planner', lessee: 'SYNTHETIC OPERATOR', evidenceVersionIds: [f.evidence] };
  // 1. an unapproved (draft) contract cannot govern a redelivery case
  await f.call('planner', 'control', { action: 'save', kind: 'redelivery_case', data: caseBody }, 400);
  checks++;
  await f.approve('control', contract.id);
  checks++;

  // 2. save + three-step approval of the case
  const saved = await f.call('planner', 'control', { action: 'save', kind: 'redelivery_case', data: caseBody });
  let row = await f.row(saved.id);
  eq(row.state, 'draft');
  eq(row.data.stage, 'case_initiated');
  eq(row.data.contractReference, 'LEASE-RD-1');
  eq(row.data.originalRedeliveryDate, '2026-12-31');
  eq(row.data.contractEtag, (await f.row(contract.id)).etag);
  checks++;
  await f.approve('control', saved.id);
  row = await f.row(saved.id);
  eq(row.state, 'approved');
  const caseId = saved.id;

  const action = async (who, body, status = 200) => {
    const r = await f.row(caseId);
    return f.call(who, 'control', { action: 'case', id: caseId, etag: r.etag, data: body }, status);
  };

  // 3. permissions: viewer cannot act; planner advances one stage
  await action('viewer', { action: 'advance' }, 403);
  checks++;
  await action('planner', { action: 'advance' });
  row = await f.row(caseId);
  eq(row.data.stage, 'contract_scope_review');
  eq(row.data.history.length, 1);
  eq(row.data.history[0].by, 'planner');
  checks++;

  // 4. dimensions require published evidence for PASS; evidence is verified by the API
  await action('planner', { action: 'dimension', key: 'aircraft_technical_condition', state: 'PASS', note: 'ok' }, 400);
  await action('planner', { action: 'dimension', key: 'aircraft_technical_condition', state: 'PASS', note: 'ok', evidenceVersionIds: ['not-published'] }, 400);
  await action('planner', { action: 'dimension', key: 'aircraft_technical_condition', state: 'PASS', note: 'ok', evidenceVersionIds: [f.evidence] });
  row = await f.row(caseId);
  eq(row.data.dimensions.aircraft_technical_condition.state, 'PASS');
  eq(row.data.dimensions.aircraft_technical_condition.evidenceVersionIds[0], f.evidence);
  checks++;
  // waiver requires approver role
  await action('planner', { action: 'dimension', key: 'digital_data_handover', state: 'WAIVED', note: 'Not in contract', evidenceVersionIds: [f.evidence] }, 400);
  await action('approver', { action: 'dimension', key: 'digital_data_handover', state: 'WAIVED', note: 'Not in contract', evidenceVersionIds: [f.evidence] });
  row = await f.row(caseId);
  eq(row.data.dimensions.digital_data_handover.state, 'WAIVED');
  checks++;

  // 5. advance to internal readiness; package preparation blocked until all dimensions are PASS
  for (const stage of ['redelivery_planning', 'technical_assessment', 'physical_inspection', 'records_evidence_audit', 'financial_reconciliation', 'internal_readiness_review']) await action('planner', { action: 'advance' });
  await action('planner', { action: 'advance' }, 400);
  checks++;
  const {redeliveryDimensions} = await import('../.sites-runtime/redelivery-case-lib.mjs');
  for (const key of redeliveryDimensions) {
    if (['aircraft_technical_condition', 'digital_data_handover'].includes(key)) continue;
    await action('planner', { action: 'dimension', key, state: 'PASS', note: 'verified', evidenceVersionIds: [f.evidence] });
  }
  await action('planner', { action: 'advance' });
  row = await f.row(caseId);
  eq(row.data.stage, 'package_preparation');
  checks++;

  // 6. package digest required, then lessor review
  await action('planner', { action: 'advance' }, 400);
  await action('planner', { action: 'package', digest: 'ab'.repeat(32), generatedAt: new Date().toISOString(), signed: true });
  await action('planner', { action: 'advance' });
  await action('planner', { action: 'advance' });
  row = await f.row(caseId);
  eq(row.data.stage, 'lessor_review');
  eq(row.data.lessorAcceptance.state, 'under_review');
  checks++;

  // 7. Scenario X: conditional acceptance; handover preparation waits for every condition
  await action('planner', { action: 'lessor', state: 'conditionally_accepted', decidedAt: '2026-12-29', note: 'Subject to repaint', conditions: ['Repaint cargo door'], evidenceVersionIds: [f.evidence] });
  await action('planner', { action: 'advance' });
  await action('planner', { action: 'advance' });
  row = await f.row(caseId);
  eq(row.data.stage, 'outstanding_items_resolution');
  await action('planner', { action: 'advance' }, 400);
  const conditionId = row.data.lessorAcceptance.conditions[0].id;
  await action('planner', { action: 'condition_resolve', id: conditionId }, 400);
  await action('planner', { action: 'condition_resolve', id: conditionId, evidenceVersionIds: [f.evidence] });
  await action('planner', { action: 'advance' });
  row = await f.row(caseId);
  eq(row.data.stage, 'handover_preparation');
  checks++;

  // 8. Scenario P: lessor accepted, custody not transferred until recorded
  eq(row.data.lessorAcceptance.state, 'conditionally_accepted');
  eq(row.data.custody.state, 'with_lessee');
  eq(row.data.handover.state, 'pending');
  checks++;
  // final acceptance is recorded after the conditional items are cleared
  await action('planner', { action: 'lessor', state: 'accepted', decidedAt: '2026-12-29', note: 'Final acceptance after conditions', evidenceVersionIds: [f.evidence] });
  row = await f.row(caseId);
  eq(row.data.lessorAcceptance.state, 'accepted');
  checks++;

  // 9. handover with financial settlement still outstanding; closure waits for settlement and custody
  await action('planner', { action: 'advance' }, 400);
  await action('planner', { action: 'handover', date: '2026-12-30', location: 'AMM', hours: 1000, cycles: 500, lessorRep: 'L', lesseeRep: 'T' }, 400);
  await action('planner', { action: 'handover', date: '2026-12-30', location: 'AMM', hours: 1000, cycles: 500, lessorRep: 'L', lesseeRep: 'T', evidenceVersionIds: [f.evidence] });
  await action('planner', { action: 'advance' });
  row = await f.row(caseId);
  eq(row.data.stage, 'physical_handover');
  await action('planner', { action: 'financial', state: 'reconciled', outstanding: '' }, 400);
  await action('planner', { action: 'financial', state: 'reconciled', outstanding: 150000, note: 'Dispute open', evidenceVersionIds: [f.evidence] });
  await action('planner', { action: 'advance' });
  row = await f.row(caseId);
  eq(row.data.stage, 'final_documentation_settlement');
  eq(row.data.financial.outstanding, 150000);
  await action('planner', { action: 'advance' }, 400);
  await action('planner', { action: 'custody', state: 'transferred', transferredAt: '2026-12-30', location: 'AMM', evidenceVersionIds: [f.evidence] });
  await action('planner', { action: 'financial', state: 'settled', outstanding: 0, note: 'Final statement', evidenceVersionIds: [f.evidence] });
  await action('planner', { action: 'advance' });
  row = await f.row(caseId);
  eq(row.data.stage, 'closed');
  eq(row.data.closure.closedBy, 'planner');
  checks++;

  // 10. Scenario Y: reopening needs approver; history and closure preserved; append-only history
  await action('planner', { action: 'reopen', note: 'Legal follow-up' }, 400);
  const beforeReopen = row.data.history;
  await action('approver', { action: 'reopen', note: 'Legal follow-up on final statement' });
  row = await f.row(caseId);
  eq(row.data.stage, 'final_documentation_settlement');
  eq(row.data.closure, null);
  eq(row.data.reopenCount, 1);
  eq(row.data.history.slice(0, beforeReopen.length), beforeReopen);
  eq(row.data.history[row.data.history.length - 1].details.previousClosure.closedBy, 'planner');
  checks++;

  // 10b. live readiness overlay refuses closure when a recorded-PASS case has an overdue AD
  const stamp = new Date().toISOString();
  const insertItem = (id, kind, code, data, state = 'approved') => f.db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,submitted_by,reviewed_by,approved_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id, f.scope, kind, code, state, JSON.stringify(data), 'etag-' + id, 'planner', 'planner', 'reviewer', 'approver', stamp, stamp).run();
  const deleteItem = (id) => f.db.prepare('DELETE FROM extension_items WHERE id=? AND workspace_id=?').bind(id, f.scope).run();
  await insertItem('ad-overdue-int', 'ad_directive', 'AD-OVERDUE-INT', {title: 'Overdue synthetic AD', applicableModels: ['SYN'], deadline: '2026-06-01'}, 'active');
  await insertItem('ad-comp-overdue-int', 'ad_compliance', 'AD-OVERDUE-INT|' + f.planeId, {directiveId: 'ad-overdue-int', aircraftId: f.planeId, status: 'in_progress', dueDate: '2026-06-01'});
  let refused = await action('planner', {action: 'advance'}, 400);
  ok(/الجاهزية الحية/.test(refused.error) && /regulatory_compliance/.test(refused.error), 'closure refused with live AD failure: ' + refused.error);
  row = await f.row(caseId);
  eq(row.data.stage, 'final_documentation_settlement');
  ok(row.data.closure === null);
  await deleteItem('ad-comp-overdue-int');
  await deleteItem('ad-overdue-int');

  // 10c. live readiness overlay refuses closure when a recorded-PASS case has an expired component
  const expiredPart = {name: 'SYN EXPIRED PUMP', partNumber: 'PN-EXP', serialNumber: 'SN-EXP', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 50, totalCycles: 10, limitHours: 40, limitCycles: null, expiryDate: '', installation: {aircraftId: f.planeId, position: 'WING'}};
  await f.db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('comp-expired-int', f.scope, 'component', 'PN-EXP|SN-EXP', 'approved', JSON.stringify(expiredPart), 'etag-comp-expired-int', 'planner', stamp, stamp).run();
  refused = await action('planner', {action: 'advance'}, 400);
  ok(/الجاهزية الحية/.test(refused.error) && /component_status/.test(refused.error), 'closure refused with live component failure: ' + refused.error);
  row = await f.row(caseId);
  eq(row.data.stage, 'final_documentation_settlement');
  ok(row.data.closure === null);
  await f.db.prepare('DELETE FROM planning_items WHERE id=? AND workspace_id=?').bind('comp-expired-int', f.scope).run();

  // 10d. with the live overlay clean again, closure succeeds
  await action('planner', {action: 'advance'});
  row = await f.row(caseId);
  eq(row.data.stage, 'closed');
  ok(row.data.closure && row.data.closure.closedAt);
  checks++;

  // 11. portfolio endpoint returns cases with aircraft names and readable contract references
  globalThis.__headers = new Headers({'oai-authenticated-user-id': 'viewer', 'oai-authenticated-user-email': 'viewer@example.test'});
  const res = await f.api.redeliveryCases(new Request('https://test.local/api/redelivery-cases', {headers: {origin: 'https://test.local'}}));
  const j = await res.json();
  eq(res.status, 200);
  eq(j.cases.length, 1);
  eq(j.cases[0].caseReference, 'LEASE-RD-1 · End-of-Lease Redelivery');
  eq(j.cases[0].lessorState, 'accepted');
  eq(j.cases[0].custodyState, 'transferred');
  eq(j.cases[0].handoverState, 'completed');
  eq(j.cases[0].financialState, 'settled');
  eq(j.cases[0].reopenCount, 1);
  eq(j.cases[0].data.stage, 'closed');
  eq(j.cases[0].data.lessorAcceptance.state, 'accepted');
  ok(Array.isArray(j.cases[0].data.exceptions));
  eq(j.cases[0].readiness, 'PASS');
  eq(j.cases[0].dimensions.length, 18);
  // live readiness overlay: 18 derived/recorded dimensions, never missing
  ok(j.cases[0].liveReadiness && Array.isArray(j.cases[0].liveReadiness.dimensions));
  eq(j.cases[0].liveReadiness.dimensions.length, 18);
  ok(j.cases[0].liveReadiness.dimensions.every((d) => typeof d.key === 'string' && typeof d.state === 'string' && typeof d.detail === 'string' && typeof d.derived === 'boolean'));
  ok(['PASS', 'FAIL', 'WARNING', 'PENDING'].includes(j.cases[0].liveReadiness.overall));
  eq(j.cases[0].liveReadiness.dimensions.find((d) => d.key === 'financial_settlement').state, 'PASS');
  ok(j.aircraft.some((a) => a.id === f.planeId && a.name === 'SYN-A'));
  ok(j.contracts.some((c) => c.id === contract.id && c.reference === 'LEASE-RD-1'));
  checks++;

  console.log(`${checks} redelivery-case integration checks passed.`);
} finally {
  await f.cleanup();
}
