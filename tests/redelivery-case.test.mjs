import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/redelivery-case.ts'],
  outfile: '.sites-runtime/redelivery-case.mjs',
  bundle: true, platform: 'node', format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const M = await import('../.sites-runtime/redelivery-case.mjs');
let checks = 0;

const aircraft = { id: 'ac1', kind: 'aircraft', data: { name: 'SYN-A', profileStatus: 'verified', msn: '1234' } };
const otherAircraft = { id: 'ac2', kind: 'aircraft', data: { name: 'SYN-B', profileStatus: 'verified', msn: '9999' } };
const contract = { id: 'lc1', kind: 'lease_contract', state: 'approved', etag: 'etag-lc1', data: { aircraftId: 'ac1', reference: 'LEASE-2026-0001', lessor: 'Test Lessor', accrualStart: '2026-01-01', redeliveryDate: '2027-01-01' } };
const draftContract = { ...contract, id: 'lc2', state: 'draft', data: { ...contract.data, aircraftId: 'ac2', reference: 'LEASE-DRAFT' } };
const ctx = { records: [aircraft, otherAircraft], items: [contract, draftContract] };
const raw = { aircraftId: 'ac1', contractId: 'lc1', caseType: 'end_of_lease', effectiveRedeliveryDate: '2027-01-01', caseManager: 'Omar', lessee: 'Operator A' };

const ev = (id = 'v1') => [{ versionId: id, documentId: 'doc1', revision: 'A', fileName: 'proof.pdf', digest: 'ab'.repeat(32), size: 10 }];
const at = '2026-12-29T08:00:00.000Z';
const act = (data, body, extra = {}) => M.applyRedeliveryCaseAction(data, body, { actor: 'planner', role: 'planner', at, ...extra });

// 1. save validation: only an approved contract of the same verified aircraft governs the case
const created = M.normalizeRedeliveryCase(raw, null, ctx);
assert.equal(created.data.stage, 'case_initiated');
assert.equal(created.data.contractReference, 'LEASE-2026-0001');
assert.equal(created.data.originalRedeliveryDate, '2027-01-01');
assert.ok(created.checks.some(c => c.id === 'lc1' && c.table === 'extension_items'));
assert.ok(created.checks.some(c => c.id === 'ac1' && c.table === 'records'));
checks++;
assert.throws(() => M.normalizeRedeliveryCase({ ...raw, contractId: 'lc2' }, null, ctx), /معتمد/);
assert.throws(() => M.normalizeRedeliveryCase({ ...raw, contractId: 'lc2', aircraftId: 'ac2' }, null, ctx), /معتمد/);
assert.throws(() => M.normalizeRedeliveryCase({ ...raw, aircraftId: 'missing' }, null, ctx), /مرجع غير موجود/);
assert.throws(() => M.normalizeRedeliveryCase({ ...raw, caseType: 'unknown' }, null, ctx), /نوع حالة/);
checks++;
// aircraft and contract are frozen after creation
assert.throws(() => M.normalizeRedeliveryCase({ ...raw }, { id: 'case1', data: { ...created.data, contractId: 'other-contract' } }, ctx), /ثابتتان/);
checks++;

let data = created.data;

// 2. missing dimensions are PENDING, never PASS
let ready = M.redeliveryReadiness(data);
assert.equal(ready.overall, 'PENDING');
assert.equal(ready.dimensions.length, 18);
assert.equal(ready.pending.length, 18);
checks++;

// 3. linear advance only; readiness blocks package preparation
let next = act(data, { action: 'advance' });
assert.equal(next.stage, 'contract_scope_review');
assert.equal(next.history.length, 1);
assert.equal(next.history[0].fromStage, 'case_initiated');
assert.equal(next.history[0].toStage, 'contract_scope_review');
data = next;
for (const stage of ['redelivery_planning', 'technical_assessment', 'physical_inspection', 'records_evidence_audit', 'financial_reconciliation', 'internal_readiness_review']) {
  data = act(data, { action: 'advance' });
  assert.equal(data.stage, stage);
}
checks++;
assert.throws(() => act(data, { action: 'advance' }), /ليست PASS/);
checks++;
const liveFail = {overall: 'FAIL', dimensions: [{key: 'regulatory_compliance', state: 'FAIL', detail: '1 applicable AD overdue'}]};
const liveBlocked = {overall: 'FAIL', dimensions: [{key: 'contractual_compliance', state: 'BLOCKED', detail: 'Contract locked on the case is missing'}]};

// 4. dimension rules: PASS requires evidence; WAIVED requires approver and reason
assert.throws(() => act(data, { action: 'dimension', key: 'aircraft_technical_condition', state: 'PASS' }), /شاهد/);
assert.throws(() => act(data, { action: 'dimension', key: 'aircraft_technical_condition', state: 'WAIVED', note: 'accepted risk', evidenceVersionIds: ['v1'] }, { evidence: ev(), role: 'planner' }), /معتمد/);
assert.throws(() => act(data, { action: 'dimension', key: 'aircraft_technical_condition', state: 'WAIVED', evidenceVersionIds: ['v1'] }, { evidence: ev(), role: 'approver' }), /سبب/);
assert.throws(() => act(data, { action: 'dimension', key: 'nope', state: 'PASS' }, { evidence: ev() }), /غير معروف/);
checks++;
// failing dimension blocks readiness (FAIL dominates)
let failing = act(data, { action: 'dimension', key: 'engine_apu_condition', state: 'FAIL', note: 'Engine 2 below return limit' });
assert.equal(M.redeliveryReadiness(failing).overall, 'FAIL');
assert.ok(M.redeliveryReadiness(failing).blocking.includes('engine_apu_condition'));
checks++;
// set all dimensions PASS with published evidence (one approved waiver)
for (const key of M.redeliveryDimensions) {
  data = key === 'digital_data_handover'
    ? act(data, { action: 'dimension', key, state: 'WAIVED', note: 'Not required by contract', evidenceVersionIds: ['v1'] }, { evidence: ev(), role: 'approver' })
    : act(data, { action: 'dimension', key, state: 'PASS', note: 'verified', evidenceVersionIds: ['v1'] }, { evidence: ev() });
}
assert.equal(M.redeliveryReadiness(data).overall, 'PASS');
checks++;

// 5. open exception blocks internal readiness; approval needs approver role and evidence
data = act(data, { action: 'advance' });
assert.equal(data.stage, 'package_preparation');
checks++;
let exData = act(data, { action: 'exception_add', ref: 'Clause 9.2', description: 'Cabin trim patch', reason: 'Cosmetic only' });
const exId = exData.exceptions[0].id;
assert.equal(exData.exceptions[0].state, 'open');
assert.throws(() => act(exData, { action: 'exception_decide', id: exId, decision: 'approved', note: 'CoN', evidenceVersionIds: ['v1'] }, { evidence: ev(), role: 'planner' }), /معتمد/);
exData = act(exData, { action: 'exception_decide', id: exId, decision: 'approved', note: 'Lessor CoN attached', evidenceVersionIds: ['v1'] }, { evidence: ev(), role: 'approver' });
assert.equal(exData.exceptions[0].state, 'approved');
checks++;

// 6. package digest required before submission
assert.throws(() => act(data, { action: 'advance' }), /بصمة الحزمة/);
// recorded PASS cannot bypass a live FAIL or BLOCKED for package registration
assert.throws(() => act(data, { action: 'package', digest: 'ab'.repeat(32), generatedAt: at }, {live: liveFail}), /الجاهزية الحية.*regulatory_compliance/);
assert.throws(() => act(data, { action: 'package', digest: 'ab'.repeat(32), generatedAt: at }, {live: liveBlocked}), /الجاهزية الحية.*contractual_compliance/);
assert.throws(() => act(data, { action: 'package', digest: 'xyz', generatedAt: at }), /SHA-256/);
data = act(data, { action: 'package', digest: 'ab'.repeat(32), generatedAt: at, signed: true });
assert.equal(data.package.signed, true);
data = act(data, { action: 'advance' });
assert.equal(data.stage, 'package_submitted');
data = act(data, { action: 'advance' });
assert.equal(data.stage, 'lessor_review');
assert.equal(data.lessorAcceptance.state, 'under_review');
checks++;

// 7. lessor decision requires evidence; lessor decision is separate from physical handover (Scenario P)
assert.throws(() => act(data, { action: 'advance' }), /قرار المؤجر/);
assert.throws(() => act(data, { action: 'lessor', state: 'accepted', decidedAt: '2026-12-29' }), /شاهد/);
assert.throws(() => act(data, { action: 'lessor', state: 'conditionally_accepted', decidedAt: '2026-12-29', conditions: [] }, { evidence: ev() }), /القبول المشروط/);
data = act(data, { action: 'lessor', state: 'accepted', decidedAt: '2026-12-29', note: 'Accepted', evidenceVersionIds: ['v1'] }, { evidence: ev() });
assert.equal(data.lessorAcceptance.state, 'accepted');
assert.equal(data.custody.state, 'with_lessee');
assert.equal(data.handover.state, 'pending');
checks++;
data = act(data, { action: 'advance' });
assert.equal(data.stage, 'lessor_decision');
data = act(data, { action: 'advance' });
assert.equal(data.stage, 'outstanding_items_resolution');
data = act(data, { action: 'advance' });
assert.equal(data.stage, 'handover_preparation');
checks++;

// 8. handover is blocked until the physical handover is recorded
assert.throws(() => act(data, { action: 'advance' }), /التسليم الفعلي غير مسجل/);
assert.throws(() => act(data, { action: 'handover', date: '2026-12-30', location: 'AMM', hours: 1000, cycles: 500, lessorRep: 'L', lesseeRep: 'T' }), /شاهد/);
// recorded PASS cannot bypass a live FAIL for physical handover
assert.throws(() => act(data, { action: 'handover', date: '2026-12-30', location: 'AMM', hours: 1000, cycles: 500, lessorRep: 'L', lesseeRep: 'T', evidenceVersionIds: ['v1'] }, { evidence: ev(), live: liveFail }), /الجاهزية الحية.*regulatory_compliance/);
data = act(data, { action: 'handover', date: '2026-12-30', location: 'AMM', hours: 1000, cycles: 500, lessorRep: 'L', lesseeRep: 'T', evidenceVersionIds: ['v1'] }, { evidence: ev() });
assert.equal(data.handover.state, 'completed');
data = act(data, { action: 'advance' });
assert.equal(data.stage, 'physical_handover');
checks++;

// 9. handover may occur while financial settlement is outstanding; closure waits for settlement
assert.throws(() => act(data, { action: 'advance' }), /التسوية المالية غير مسجلة/);
assert.throws(() => act(data, { action: 'financial', state: 'reconciled', outstanding: '' }, { evidence: ev() }), /المبلغ المعلق مطلوب/);
data = act(data, { action: 'financial', state: 'reconciled', outstanding: 150000, note: '30k disputed', evidenceVersionIds: ['v1'] }, { evidence: ev() });
data = act(data, { action: 'advance' });
assert.equal(data.stage, 'final_documentation_settlement');
checks++;
assert.throws(() => act(data, { action: 'advance' }), /الحيازة|المالية/);
assert.throws(() => act(data, { action: 'financial', state: 'settled', outstanding: 30000 }, { evidence: ev() }), /صفرًا/);
data = act(data, { action: 'custody', state: 'transferred', transferredAt: '2026-12-30', location: 'AMM', evidenceVersionIds: ['v1'] }, { evidence: ev() });
data = act(data, { action: 'financial', state: 'settled', outstanding: 0, note: 'Final statement', evidenceVersionIds: ['v1'] }, { evidence: ev() });
// recorded PASS cannot bypass a live FAIL or BLOCKED for closure
assert.throws(() => act(data, { action: 'advance' }, {live: liveFail}), /الجاهزية الحية.*regulatory_compliance/);
assert.throws(() => act(data, { action: 'advance' }, {live: liveBlocked}), /الجاهزية الحية.*contractual_compliance/);
assert.throws(() => act(data, { action: 'advance' }, {live: {overall: 'PENDING', dimensions: [{key: 'records_completeness', state: 'PENDING'}]}}), /الجاهزية الحية ليست PASS/);
const closed = act(data, { action: 'advance' });
assert.equal(closed.stage, 'closed');
assert.ok(closed.closure && closed.closure.closedAt === at);
assert.equal(closed.closure.closedBy, 'planner');
checks++;

// 10. Scenario Y: reopening requires approver and preserves the closure history
assert.throws(() => act(closed, { action: 'advance' }), /مغلقة/);
assert.throws(() => act(closed, { action: 'reopen', note: 'Legal follow-up' }), /معتمد/);
const reopened = act(closed, { action: 'reopen', note: 'Legal follow-up on final statement' }, { role: 'approver', actor: 'approver' });
assert.equal(reopened.stage, 'final_documentation_settlement');
assert.equal(reopened.closure, null);
assert.equal(reopened.reopenCount, 1);
const reopenEntry = reopened.history[reopened.history.length - 1];
assert.equal(reopenEntry.action, 'reopen');
assert.equal(reopenEntry.details.previousClosure.closedAt, at);
// original history entries are preserved as an unchanged prefix
assert.deepEqual(reopened.history.slice(0, closed.history.length), closed.history);
checks++;

// 11. Scenario X: conditional acceptance blocks handover preparation until every condition is resolved
const atLessorReview = (d) => ({
  ...d, stage: 'lessor_review', closure: null,
  package: { digest: 'ab'.repeat(32), generatedAt: at, signed: true },
  lessorAcceptance: { state: 'under_review', decidedAt: '', decidedBy: '', note: '', conditions: [], evidenceVersionIds: [], evidenceSnapshot: [] },
  handover: { state: 'pending', date: '', location: '', hours: null, cycles: null, fuel: '', lessorRep: '', lesseeRep: '', note: '', evidenceVersionIds: [], evidenceSnapshot: [], completedAt: '', completedBy: '' },
  financial: { state: 'pending', outstanding: null, note: '', evidenceVersionIds: [], evidenceSnapshot: [] },
  custody: { state: 'with_lessee', transferredAt: '', location: '', note: '', evidenceVersionIds: [], evidenceSnapshot: [] },
  exceptions: [],
});
let cond = atLessorReview(closed);
cond = act(cond, { action: 'lessor', state: 'conditionally_accepted', decidedAt: '2026-12-29', note: 'Subject to repaint', conditions: ['Repaint cargo door', 'Replace placard'], evidenceVersionIds: ['v1'] }, { evidence: ev() });
assert.equal(cond.lessorAcceptance.conditions.length, 2);
const c1 = cond.lessorAcceptance.conditions[0].id;
cond = act(cond, { action: 'condition_resolve', id: c1, evidenceVersionIds: ['v1'] }, { evidence: ev() });
cond = act(cond, { action: 'advance' });
cond = act(cond, { action: 'advance' });
assert.equal(cond.stage, 'outstanding_items_resolution');
assert.throws(() => act(cond, { action: 'advance' }), /القبول المشروط/);
const c2 = cond.lessorAcceptance.conditions[1].id;
cond = act(cond, { action: 'condition_resolve', id: c2, evidenceVersionIds: ['v1'] }, { evidence: ev() });
cond = act(cond, { action: 'advance' });
assert.equal(cond.stage, 'handover_preparation');
checks++;

// 12. lessor rejection blocks handover; return for correction resets lessor review and is logged
let rej = act(atLessorReview(closed), { action: 'lessor', state: 'rejected', decidedAt: '2026-12-29', note: 'Open dent on fuselage', evidenceVersionIds: ['v1'] }, { evidence: ev() });
rej = act(rej, { action: 'advance' });
rej = act(rej, { action: 'advance' });
assert.throws(() => act(rej, { action: 'advance' }), /رفض الحزمة/);
assert.throws(() => act(rej, { action: 'return_for_correction', targetStage: 'handover_preparation', note: 'fix' }), /سابقة/);
const corrected = act(rej, { action: 'return_for_correction', targetStage: 'package_preparation', note: 'Repair dent and regenerate package' });
assert.equal(corrected.stage, 'package_preparation');
assert.equal(corrected.lessorAcceptance.state, 'not_submitted');
assert.equal(corrected.package, null);
assert.equal(corrected.history[corrected.history.length - 1].action, 'return_for_correction');
assert.equal(corrected.history[corrected.history.length - 1].note, 'Repair dent and regenerate package');
checks++;

// 13. stored data validation rejects tampered values (restore guard)
assert.doesNotThrow(() => M.validateRedeliveryCaseData(closed));
assert.throws(() => M.validateRedeliveryCaseData({ ...closed, stage: 'made_up' }), /مرحلة/);
assert.throws(() => M.validateRedeliveryCaseData({ ...closed, dimensions: { ...closed.dimensions, engine_apu_condition: { state: 'GO' } } }), /بعد جاهزية/);
assert.throws(() => M.validateRedeliveryCaseData({ ...closed, financial: { ...closed.financial, state: 'settled', outstanding: 'free' } }), /المبلغ/);
checks++;

// 14. portfolio summary separates acceptance, custody, handover and financial states
const summary = M.redeliveryCaseSummary({ id: 'case1', code: 'redelivery_case-case1', state: 'approved', etag: 'e', data: cond });
assert.equal(summary.lessorState, 'conditionally_accepted');
assert.equal(summary.custodyState, 'with_lessee');
assert.equal(summary.handoverState, 'pending');
assert.ok(Array.isArray(summary.dimensions) && summary.dimensions.length === 18);
checks++;

console.log(`${checks} redelivery-case checks passed.`);
