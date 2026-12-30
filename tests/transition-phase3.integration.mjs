// Phase 3 Aircraft Transition Management integration: contract scope/parties/responsibilities,
// milestones, in-app notifications, financial reconciliation linkage, custody responsibilities,
// receiving-party acceptance for non-lease transitions, and authorization through /api/control.
import assert from 'node:assert/strict';
import { fixture } from './controlled-fixture.mjs';

const f = await fixture();
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

try {
  const leaseData = {
    aircraftId: f.planeId, lessor: 'SYNTHETIC LESSOR', reference: 'LEASE-P3-1', leaseType: 'dry',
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
  const action = async (who, id, body, status = 200) => {
    const row = await f.row(id);
    return f.call(who, 'control', { action: 'case', id, etag: row.etag, data: body }, status);
  };
  const setStage = async (id, stage) => {
    const row = await f.row(id);
    await f.db.prepare('UPDATE extension_items SET data=? WHERE id=? AND workspace_id=?').bind(JSON.stringify({ ...row.data, stage }), id, f.scope).run();
  };
  const portfolio = async (id) => {
    globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'viewer', 'oai-authenticated-user-email': 'viewer@example.test' });
    const res = await f.api.redeliveryCases(new Request('https://test.local/api/redelivery-cases', { headers: { origin: 'https://test.local' } }));
    eq(res.status, 200);
    const j = await res.json();
    const c = j.cases.find((x) => x.id === id);
    ok(!!c, 'case returned from portfolio');
    return c;
  };
  const liveDim = (c, key) => c.liveReadiness.dimensions.find((d) => d.key === key);

  // 1. Contract scope, party, responsibility, milestone and contract-basis snapshots
  await action('planner', caseId, { action: 'contract_scope_save', kind: 'lease', reference: 'LEASE-P3-1', description: 'Lease redelivery scope' });
  let row = await f.row(caseId);
  eq(row.data.contractScope.length, 1);
  eq(row.data.contractBasisHistory.length, 1);
  eq(row.data.contractBasisHistory[0].leaseBased, true);
  eq(row.data.contractBasisHistory[0].contractReference, 'LEASE-P3-1');
  ok(row.data.contractBasisHistory[0].contractScope.some((s) => s.reference === 'LEASE-P3-1'));
  const firstBasis = structuredClone(row.data.contractBasisHistory[0]);

  await action('planner', caseId, { action: 'party_save', role: 'other', organization: 'SYN CAMO', representative: 'SYN REP', note: 'Technical coordinator' });
  row = await f.row(caseId);
  ok(row.data.parties.some((p) => p.organization === 'SYN CAMO'));
  eq(row.data.contractBasisHistory[0], firstBasis, 'earlier contract basis snapshot is unchanged');
  eq(row.data.contractBasisHistory[row.data.contractBasisHistory.length - 1].parties.some((p) => p.organization === 'SYN CAMO'), true);

  await action('planner', caseId, { action: 'responsibility_save', role: 'CAMO', person: 'SYN Tech Manager', organization: 'SYN CAMO', dueDate: '2027-01-02', state: 'open' });
  row = await f.row(caseId);
  const respId = row.data.responsibilities[0].id;
  ok(!!respId);
  await action('planner', caseId, { action: 'responsibility_save', id: respId, role: 'CAMO', person: 'SYN Tech Manager', state: 'done' });
  row = await f.row(caseId);
  eq(row.data.responsibilities[0].state, 'done');

  await action('planner', caseId, { action: 'milestone_save', code: 'HANDOVER', label: 'Physical handover', targetDate: '2027-01-05' });
  row = await f.row(caseId);
  const msId = row.data.milestones[0].id;
  await action('planner', caseId, { action: 'milestone_save', id: msId, completedDate: '2027-01-04' }, 400);
  await action('planner', caseId, { action: 'milestone_save', id: msId, completedDate: '2027-01-06' });
  row = await f.row(caseId);
  eq(row.data.milestones[0].completedDate, '2027-01-06');
  ok(row.data.history.some((h) => h.action === 'milestone_save'));
  checks++;

  // 2. Notifications: active authorized recipient only; real in-app notification row created; viewer refused
  await action('planner', caseId, { action: 'notify', toUserId: 'reviewer', title: 'Transition review requested', message: 'Review the pending transition actions.' });
  row = await f.row(caseId);
  eq(row.data.notifications.length, 1);
  eq(row.data.notifications[0].toUserId, 'reviewer');
  const inboxRow = await f.db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='user_notification' AND id LIKE 'case-notif:%' AND json_extract(data,'$.targetId')=? AND json_extract(data,'$.userId')='reviewer'").bind(f.scope, caseId).first();
  ok(!!inboxRow, 'in-app user_notification row created for intended recipient');
  eq(JSON.parse(inboxRow.data).title, 'Transition review requested');
  let refused = await action('planner', caseId, { action: 'notify', toUserId: 'viewer', title: 'Attempt', message: 'Should be refused' }, 403);
  ok(/صلاحية/.test(String(refused.error)), 'viewer recipient refused');
  await action('planner', caseId, { action: 'notify', toUserId: 'missing-user', title: 'Attempt', message: 'Should be refused' }, 400);
  checks++;

  // 3. Financial reconciliation: linked settlement validated, amounts distinct, currency required
  await setStage(caseId, 'financial_reconciliation');
  await action('planner', caseId, { action: 'financial', state: 'reconciled', outstanding: 250, currency: 'USD', calculatedAmount: 1000, approvedAmount: 900, disputedAmount: 250, settledAmount: 650, linkedSettlementId: 'missing-set', note: 'Invalid link', evidenceVersionIds: [f.evidence] }, 400);
  const stamp = new Date().toISOString();
  await f.db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,submitted_by,reviewed_by,approved_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind('set-p3', f.scope, 'redelivery_settlement', 'SET-P3', 'approved', JSON.stringify({ aircraftId: f.planeId, reference: 'SET-P3' }), 'etag-set-p3', 'planner', 'planner', 'reviewer', 'approver', stamp, stamp).run();
  await action('planner', caseId, { action: 'financial', state: 'reconciled', outstanding: 250, currency: 'USD', calculatedAmount: 1000, approvedAmount: 900, disputedAmount: 250, settledAmount: 650, linkedSettlementId: 'set-p3', note: 'Synthetic partial settlement', evidenceVersionIds: [f.evidence] });
  row = await f.row(caseId);
  eq(row.data.financial.currency, 'USD');
  eq(row.data.financial.amounts, { calculated: 1000, approved: 900, disputed: 250, settled: 650 });
  eq(row.data.financial.linkedSettlementId, 'set-p3');
  await action('planner', caseId, { action: 'financial', state: 'settled', outstanding: 0, currency: 'USD', disputedAmount: 5, evidenceVersionIds: [f.evidence] }, 400);
  checks++;

  // 4. Custody responsibilities recorded separately from handover
  await action('planner', caseId, { action: 'custody', state: 'transferred', transferredAt: '2026-12-30', effectiveAt: '2026-12-30T12:00:00.000Z', location: 'SYN APRON', physicalPossession: 'SYN RECEIVER', operationalResponsibility: 'SYN OPERATOR B', riskResponsibility: 'SYN RECEIVER', insuranceResponsibility: 'SYN INSURER', evidenceVersionIds: [f.evidence] });
  row = await f.row(caseId);
  eq(row.data.custody.state, 'transferred');
  eq(row.data.custody.physicalPossession, 'SYN RECEIVER');
  eq(row.data.custody.operationalResponsibility, 'SYN OPERATOR B');
  eq(row.data.custody.insuranceResponsibility, 'SYN INSURER');
  eq(row.data.handover.state, 'pending', 'custody transfer does not record physical handover');
  checks++;

  // 5. Lease case uses lessor decision action, not receiving-party action
  await setStage(caseId, 'lessor_review');
  let refusedLease = await action('planner', caseId, { action: 'receiving_acceptance', state: 'accepted', party: 'SYN LESSOR', decidedAt: '2026-12-30', evidenceVersionIds: [f.evidence] }, 400);
  ok(/إجراء قرار المؤجر/.test(String(refusedLease.error)), 'lease case refuses receiving-party action: ' + refusedLease.error);
  checks++;

  // 6. Non-lease ownership transition: conflict-linked case, scope, external receiving acceptance distinct from handover
  const ownCreated = await f.call('planner', 'control', {
    action: 'save', kind: 'redelivery_case',
    data: {
      transitionType: 'ownership_transfer', aircraftId: f.planeId, caseType: 'aircraft_transfer', effectiveRedeliveryDate: '2027-01-15',
      parties: [{ role: 'owner', organization: 'SYN OWNER' }, { role: 'operator', organization: 'SYN OPERATOR' }, { role: 'receiving_owner', organization: 'SYN NEW OWNER' }],
      relatedCaseId: caseId, concurrentJustification: 'Synthetic overlapping redelivery and sale process',
      evidenceVersionIds: [f.evidence],
    },
  });
  const ownId = ownCreated.id;
  await f.approve('control', ownId);
  let ownRow = await f.row(ownId);
  eq(ownRow.data.contractId, '');
  eq(ownRow.data.receivingAcceptance.state, 'not_submitted');
  await setStage(ownId, 'lessor_review');
  await action('planner', ownId, { action: 'receiving_acceptance', state: 'accepted', decidedAt: '2026-12-30', note: 'Receiving owner accepted package', evidenceVersionIds: [f.evidence] });
  ownRow = await f.row(ownId);
  eq(ownRow.data.receivingAcceptance.state, 'accepted');
  eq(ownRow.data.receivingAcceptance.party, 'SYN NEW OWNER');
  eq(ownRow.data.handover.state, 'pending');
  const ownView = await portfolio(ownId);
  eq(ownView.acceptanceState, 'accepted');
  eq(liveDim(ownView, 'lessor_review_acceptance').live, 'PASS');
  ok(/Receiving-party acceptance/.test(String(liveDim(ownView, 'lessor_review_acceptance').detail)));
  eq(liveDim(ownView, 'reserve_reconciliation').applicable, false);
  await action('planner', ownId, { action: 'contract_scope_save', kind: 'sale', reference: 'SPA-P3', description: 'Synthetic sale scope' });
  ownRow = await f.row(ownId);
  eq(ownRow.data.contractScope[0].reference, 'SPA-P3');
  eq(ownRow.data.contractBasisHistory[ownRow.data.contractBasisHistory.length - 1].leaseBased, false);
  ok(ownRow.data.contractBasisHistory.some((b) => b.action === 'receiving_acceptance'));
  await action('viewer', ownId, { action: 'contract_scope_save', kind: 'sale', reference: 'DENIED', description: 'Denied' }, 403);
  checks++;

  console.log(`${checks} transition-case phase3 integration checks passed.`);
} finally {
  await f.cleanup();
}
