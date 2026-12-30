// Phase 2 Aircraft Transition Management integration: approved-case technical assessment
// actions through /api/control case=redelivery_case, live readiness changes, existing
// defect linkage and readiness snapshots.
import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

const f = await fixture();
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

try {
  const leaseData = {
    aircraftId: f.planeId, lessor: 'SYNTHETIC LESSOR', reference: 'LEASE-P2-1', leaseType: 'dry',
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
  const liveOf = async () => {
    globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'viewer', 'oai-authenticated-user-email': 'viewer@example.test' });
    const res = await f.api.redeliveryCases(new Request('https://test.local/api/redelivery-cases', { headers: { origin: 'https://test.local' } }));
    eq(res.status, 200);
    const j = await res.json();
    const c = j.cases.find((x) => x.id === caseId);
    ok(!!c, 'case returned from portfolio');
    return c;
  };
  const liveDim = (caseRow, key) => caseRow.liveReadiness.dimensions.find((d) => d.key === key);

  // 1. Baseline readiness snapshot computed with the live overlay
  await action('planner', { action: 'readiness_snapshot', reason: 'Baseline before inspection' });
  let row = await f.row(caseId);
  eq(row.data.readinessSnapshots.length, 1);
  eq(row.data.readinessSnapshots[0].capturedBy, 'planner');
  eq(row.data.readinessSnapshots[0].dimensions.length, 18);
  eq(row.data.readinessSnapshots[0].dimensions.find((d) => d.key === 'physical_inspection').state, 'PENDING');
  checks++;

  // 2. Inspection: planned then completed with evidence; live readiness reflects the recorded inspection
  await action('planner', { action: 'inspection_save', scope: 'Synthetic walkaround', status: 'planned', plannedDate: '2026-12-29' });
  row = await f.row(caseId);
  const insId = row.data.inspections[0].id;
  eq(row.data.inspections[0].status, 'planned');
  await action('planner', { action: 'inspection_save', id: insId, scope: 'Synthetic walkaround', status: 'completed', performedDate: '2026-12-30', inspector: 'QA', organization: 'CAMO', reference: 'INS-P2' }, 400);
  await action('planner', { action: 'inspection_save', id: insId, scope: 'Synthetic walkaround', status: 'completed', performedDate: '2026-12-30', inspector: 'QA', organization: 'CAMO', reference: 'INS-P2', evidenceVersionIds: [f.evidence] });
  row = await f.row(caseId);
  eq(row.data.inspections[0].status, 'completed');
  eq(row.data.history[row.data.history.length - 1].details.previous.status, 'planned');
  let c = await liveOf();
  eq(liveDim(c, 'physical_inspection').live, 'PASS');
  eq(liveDim(c, 'physical_inspection').basis, 'case_recorded');
  checks++;

  // 3. Observation finding: rectification requires evidence, verification needs approver, closed reopens readiness PASS
  await action('planner', { action: 'finding_add', inspectionId: insId, classification: 'observation', severity: 'minor', description: 'Synthetic paint chip' });
  row = await f.row(caseId);
  const findingId = row.data.findings[0].id;
  c = await liveOf();
  eq(liveDim(c, 'open_findings_exceptions').live, 'WARNING');
  await action('planner', { action: 'finding_update', id: findingId, state: 'rectified', correctiveAction: 'Repainted' }, 400);
  await action('planner', { action: 'finding_update', id: findingId, state: 'rectified', correctiveAction: 'Repainted', responsible: 'AMO', evidenceVersionIds: [f.evidence] });
  await action('planner', { action: 'finding_verify', id: findingId, state: 'verified', evidenceVersionIds: [f.evidence] }, 400);
  await action('approver', { action: 'finding_verify', id: findingId, state: 'verified', reinspectionDate: '2026-12-30', reinspectionBy: 'QA', reinspectionResult: 'Satisfactory', evidenceVersionIds: [f.evidence] });
  await action('approver', { action: 'finding_verify', id: findingId, state: 'closed', note: 'Closed after reinspection', evidenceVersionIds: [f.evidence] });
  row = await f.row(caseId);
  eq(row.data.findings[0].state, 'closed');
  c = await liveOf();
  eq(liveDim(c, 'open_findings_exceptions').live, 'PASS');
  checks++;

  // 4. Defect finding reuses an existing defect record; closure waits for the defect record to close
  const stamp = new Date().toISOString();
  await f.db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,submitted_by,reviewed_by,approved_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind('def-phase2', f.scope, 'defect', 'DEF-P2', 'open', JSON.stringify({ aircraftId: f.planeId, title: 'SYN DEFECT', severity: 'minor', discoveredAt: stamp, reference: 'DEF-P2' }), 'etag-def-phase2', 'planner', 'planner', 'reviewer', 'approver', stamp, stamp).run();
  await action('planner', { action: 'finding_add', inspectionId: insId, classification: 'defect', severity: 'major', description: 'Synthetic defect finding', linkedDefectId: 'def-phase2' });
  row = await f.row(caseId);
  const defectFindingId = row.data.findings.find((x) => x.linkedDefectId === 'def-phase2').id;
  await action('planner', { action: 'finding_update', id: defectFindingId, state: 'rectified', correctiveAction: 'Repaired per manual', evidenceVersionIds: [f.evidence] });
  await action('approver', { action: 'finding_verify', id: defectFindingId, state: 'verified', evidenceVersionIds: [f.evidence] });
  let refused = await action('approver', { action: 'finding_verify', id: defectFindingId, state: 'closed', note: 'Attempted while defect open', evidenceVersionIds: [f.evidence] }, 400);
  ok(/بلاغ العطل/.test(refused.error), 'closure blocked while linked defect open: ' + refused.error);
  await f.db.prepare("UPDATE extension_items SET state='closed' WHERE id=? AND workspace_id=? AND kind='defect'").bind('def-phase2', f.scope).run();
  await action('approver', { action: 'finding_verify', id: defectFindingId, state: 'closed', note: 'Defect record closed', evidenceVersionIds: [f.evidence] });
  row = await f.row(caseId);
  eq(row.data.findings.find((x) => x.id === defectFindingId).state, 'closed');
  const defectCount = await f.db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='defect'").bind(f.scope).first();
  eq(Number(defectCount.n), 1, 'no duplicate defect record created by findings');
  checks++;

  // 5. Records audit: complete needs evidence; not-required needs approver; live completeness is never PASS from missing audit coverage
  await action('planner', { action: 'records_audit_save', category: 'aircraft_logbooks', applicability: 'required', state: 'complete', reference: 'Lease clause 8', evidenceVersionIds: [f.evidence] });
  await action('planner', { action: 'records_audit_save', category: 'llp_records', applicability: 'not_required', state: 'pending', note: 'No LLP in synthetic configuration' }, 400);
  await action('approver', { action: 'records_audit_save', category: 'llp_records', applicability: 'not_required', state: 'pending', note: 'No LLP in synthetic configuration' });
  row = await f.row(caseId);
  eq(row.data.recordsAudit.length, 2);
  eq(row.data.recordsAudit.find((x) => x.category === 'llp_records').confirmedBy, 'approver');
  c = await liveOf();
  ok(liveDim(c, 'records_completeness').live !== 'PASS', 'records completeness is not PASS from partial setup');
  ok(c.liveReadiness.dimensions.length === 18);
  checks++;

  // 6. Regulatory transition: approver-only, source-referenced, evidence-backed; live readiness turns PASS with the recorded assessment
  const regBody = { action: 'regulatory_assessment', fromAuthority: 'CAA-A', fromCountry: 'X', toAuthority: 'CAA-B', toCountry: 'Y', summary: 'Synthetic export certificate and deregistration steps per cited reference', sourceReferences: ['Synthetic Authority Advisory 1 Rev A'], evidenceVersionIds: [f.evidence] };
  await action('planner', regBody, 400);
  await action('approver', regBody);
  row = await f.row(caseId);
  eq(row.data.regulatoryTransitionAssessment.confirmedBy, 'approver');
  c = await liveOf();
  eq(liveDim(c, 'regulatory_transition').live, 'PASS');
  eq(liveDim(c, 'regulatory_transition').basis, 'case_recorded');
  checks++;

  // 7. Digital handover cannot start without a registered package
  const refusedDigital = await action('planner', { action: 'digital_receipt', recipient: 'Lessor', deliveredAt: stamp, verification: 'pending' }, 400);
  ok(/حزمة/.test(refusedDigital.error), 'digital handover requires a package: ' + refusedDigital.error);

  // 8. Second snapshot preserves the first; viewer cannot execute case actions
  await action('planner', { action: 'readiness_snapshot', reason: 'After inspection and findings' });
  row = await f.row(caseId);
  eq(row.data.readinessSnapshots.length, 2);
  eq(row.data.readinessSnapshots[0].dimensions.find((d) => d.key === 'physical_inspection').state, 'PENDING');
  eq(row.data.readinessSnapshots[1].dimensions.find((d) => d.key === 'physical_inspection').state, 'PASS');
  eq(row.data.readinessSnapshots[0].reason, 'Baseline before inspection');
  await action('viewer', { action: 'readiness_snapshot', reason: 'Viewer attempt' }, 403);
  checks++;

  console.log(`${checks} transition-case phase2 integration checks passed.`);
} finally {
  await f.cleanup();
}
