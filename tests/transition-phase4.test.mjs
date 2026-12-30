import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: {
    contents: `export {normalizeRedeliveryCase,applyRedeliveryCaseAction,validateRedeliveryCaseData,advanceBlocker,closureRequirements,redeliveryDimensions,redeliveryCaseSummary} from './lib/redelivery-case';export {buildTransitionReport} from './lib/transition-report';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  outfile: '.sites-runtime/transition-phase4.mjs', bundle: true, platform: 'node', format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const C = await import('../.sites-runtime/transition-phase4.mjs');
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const throws = (fn, pattern, message) => { assert.throws(fn, pattern); checks++; if (message) ok(true, message); };

const at = '2026-12-30T08:00:00.000Z';
const ev = [{ versionId: 'v1', documentId: 'doc1', revision: 'A', fileName: 'proof.pdf', digest: 'ab'.repeat(32), size: 10 }];
const aircraft = { id: 'ac1', kind: 'aircraft', state: 'approved', data: { name: 'SYN-A', model: 'A320', msn: '1234', profileStatus: 'verified', hours: 1000, cycles: 500, counterConfirmed: true, counterAsOf: '2026-12-01T00:00:00.000Z', owner: 'Owner A', operator: 'Operator A' } };
const contract = { id: 'lc1', kind: 'lease_contract', state: 'approved', etag: 'etag-lc1', data: { aircraftId: 'ac1', reference: 'LEASE-4', lessor: 'Test Lessor', accrualStart: '2026-12-01', redeliveryDate: '2027-01-01' } };
const versions = [{ id: 'v1', workspace_id: 'w1', document_id: 'doc1', published: '2026-11-01T00:00:00.000Z', file_name: 'proof.pdf', revision: 'A', digest: 'ab'.repeat(32), size: 10 }];
const ctx = { records: [aircraft], items: [contract], versions, workspaceId: 'w1' };
const rawLease = { transitionType: 'lease_redelivery', aircraftId: 'ac1', contractId: 'lc1', caseType: 'end_of_lease', effectiveRedeliveryDate: '2027-01-01', lessee: 'Operator A', evidenceVersionIds: ['v1'] };
const base = C.normalizeRedeliveryCase(rawLease, null, ctx).data;
const allPassDims = () => Object.fromEntries(C.redeliveryDimensions.map((k) => [k, { state: 'PASS', note: '', updatedAt: '', updatedBy: '', evidenceVersionIds: [], evidenceSnapshot: [] }]));
const livePass = () => ({ overall: 'PASS', dimensions: C.redeliveryDimensions.map((k) => ({ key: k, state: 'PASS' })) });
const act = (data, body, extra = {}) => C.applyRedeliveryCaseAction(data, body, { actor: 'planner', role: 'planner', at, evidence: ev, ...extra });
const rawOwn = { transitionType: 'ownership_transfer', aircraftId: 'ac1', caseType: 'aircraft_transfer', effectiveRedeliveryDate: '2027-01-01', parties: [{ role: 'receiving_owner', organization: 'New Owner' }], evidenceVersionIds: ['v1'] };
const own = C.normalizeRedeliveryCase(rawOwn, null, { records: [aircraft], items: [], versions }).data;

// 1. Migration compatibility: legacy case data without Phase 2/3 fields validates unchanged
const legacy = structuredClone(base);
for (const key of ['receivingAcceptance', 'contractBasisHistory', 'packageHistory', 'digitalHandoverHistory', 'notifications', 'finalReports', 'inspections', 'findings', 'recordsAudit', 'regulatoryTransitionAssessment', 'digitalHandover', 'readinessSnapshots']) delete legacy[key];
const legacyValid = C.validateRedeliveryCaseData(legacy);
eq(legacyValid.caseReference, base.caseReference);
eq(legacyValid.stage, base.stage);
eq(legacyValid.contractReference, base.contractReference);
ok(Array.isArray(legacyValid.parties));
checks++;

// 2. Conditional closure requirements by transition type
const reqLease = C.closureRequirements(base);
eq(reqLease.leaseBased, true);
eq(reqLease.financialRequired, true);
eq(reqLease.acceptanceParty, 'lessor');
const reqOwn = C.closureRequirements(own);
eq(reqOwn.leaseBased, false);
eq(reqOwn.financialRequired, false);
eq(reqOwn.acceptanceParty, 'receiving_party');
eq(C.closureRequirements({ transitionType: 'operator_transition', contractId: '' }).financialRequired, false);
eq(C.closureRequirements({ transitionType: 'lessor_lessee_transition', contractId: 'lc1' }).financialRequired, true);
eq(C.closureRequirements({ transitionType: 'other_contractual_transition', contractId: '' }).financialRequired, true);
checks++;

// 3. Final report distinguishes current values from historical snapshots and is transition-type aware
let d = act(base, { action: 'contract_scope_save', kind: 'lease', reference: 'LEASE-4', description: 'Lease scope' }, { contractBasis: { leaseBased: true, contractId: 'lc1', contractReference: 'LEASE-4', contractScope: [{ kind: 'lease', reference: 'LEASE-4', description: 'Lease scope' }], amendments: [], conditions: [], parties: [] } });
d = act(d, { action: 'inspection_save', scope: 'Walkaround', status: 'completed', performedDate: '2026-12-30', evidenceVersionIds: ['v1'] });
const rep = C.buildTransitionReport(d, livePass(), { generatedAt: at, generatedBy: 'planner', trigger: 'manual' });
eq(rep.identity.transitionType, 'lease_redelivery');
eq(rep.identity.leaseBased, true);
eq(rep.current.stage, d.stage);
eq(rep.current.readiness.overall, 'PASS');
eq(rep.current.inspections.completed, 1);
eq(rep.current.acceptance.state, 'not_submitted');
eq(rep.historical.contractBasisCount, 1);
eq(rep.historical.latestContractBasis.contractReference, 'LEASE-4');
eq(rep.historical.readinessSnapshotCount, 0);
eq(rep.historical.latestReadinessSnapshot, null);
ok(rep.current.readiness.dimensions.length === 18);
checks++;

let fd = act(d, { action: 'final_report', note: 'Interim report for review', live: undefined }, { live: livePass() });
eq(fd.finalReports.length, 1);
eq(fd.finalReports[0].trigger, 'manual');
eq(fd.finalReports[0].generatedBy, 'planner');
eq(fd.finalReports[0].report.current.readiness.overall, 'PASS');
eq(fd.finalReports[0].note, 'Interim report for review');
const storedReport = structuredClone(fd.finalReports[0]);
const later = C.buildTransitionReport({ ...fd, finalReports: undefined, readinessSnapshots: [{ id: 's1', capturedAt: at, capturedBy: 'planner', overall: 'PENDING', dimensions: [] }] }, livePass(), { generatedAt: '2026-12-31T00:00:00.000Z', generatedBy: 'approver', trigger: 'manual' });
eq(later.historical.readinessSnapshotCount, 1);
eq(fd.finalReports[0], storedReport, 'stored report is immutable after later history is added');
checks++;

const ownReport = C.buildTransitionReport(own, livePass(), { generatedAt: at, generatedBy: 'planner' });
eq(ownReport.identity.transitionType, 'ownership_transfer');
eq(ownReport.identity.leaseBased, false);
eq(ownReport.current.acceptance.leaseBased, false);
eq(ownReport.current.acceptance.state, 'not_submitted');
ok(ownReport.contractScope.length >= 0 && ownReport.current.readiness.dimensions.length === 18);
checks++;

// 4. Closure auto-generates a final report; reopening preserves reports and closure history
const closeReady = {
  ...base, stage: 'final_documentation_settlement', dimensions: allPassDims(),
  lessorAcceptance: { state: 'accepted', decidedAt: '2026-12-30', conditions: [] },
  handover: { state: 'completed', date: '2026-12-30', location: 'APRON' },
  custody: { state: 'transferred', transferredAt: '2026-12-30' },
  financial: { state: 'settled', outstanding: 0 }, package: { digest: '11'.repeat(32), generatedAt: at, signed: false },
  finalReports: [{ id: 'rpt-old', generatedAt: at, generatedBy: 'planner', trigger: 'manual', note: 'Old', report: ownReport }],
};
const closed = act(closeReady, { action: 'advance', note: 'Final closure' }, { live: livePass() });
eq(closed.stage, 'closed');
eq(closed.closure.closedBy, 'planner');
eq(closed.finalReports.length, 2);
eq(closed.finalReports[0].id, 'rpt-old', 'existing report preserved at closure');
eq(closed.finalReports[1].trigger, 'closure');
eq(closed.finalReports[1].report.current.stage, 'closed');
eq(closed.finalReports[1].report.historical.closure.closedBy, 'planner');
eq(closed.finalReports[1].report.current.handover.state, 'completed');
const closedReport = structuredClone(closed.finalReports[1]);
throws(() => act(closed, { action: 'final_report', note: 'After close' }), /مغلقة/, 'manual report is refused after closure');
throws(() => act(closed, { action: 'reopen', note: 'Legal follow-up' }), /معتمد/, 'reopen needs approver');
const reopened = act(closed, { action: 'reopen', note: 'Legal follow-up on final statement' }, { role: 'approver', actor: 'approver' });
eq(reopened.stage, 'final_documentation_settlement');
eq(reopened.closure, null);
eq(reopened.reopenCount, 1);
eq(reopened.finalReports.length, 2, 'reopening never deletes final reports');
eq(reopened.finalReports[1], closedReport, 'closure report stays immutable after reopening');
eq(reopened.history[reopened.history.length - 1].details.previousClosure.closedBy, 'planner');
checks++;

// 5. Closure permits resolved conditional acceptance but refuses unresolved conditions
const conditionalBase = { ...closeReady, lessorAcceptance: { state: 'conditionally_accepted', decidedAt: '2026-12-30', conditions: [{ id: 'c1', text: 'Deliver report', resolved: false, resolvedAt: '', resolvedBy: '' }] } };
ok(!!C.advanceBlocker(conditionalBase, 'closed', livePass()));
let resolved = act(conditionalBase, { action: 'condition_resolve', id: 'c1', evidenceVersionIds: ['v1'] });
eq(C.advanceBlocker(resolved, 'closed', livePass()), null);
const closedConditional = act(resolved, { action: 'advance' }, { live: livePass() });
eq(closedConditional.stage, 'closed');
checks++;

// 6. Non-lease closure does not require a lease financial settlement gate (readiness gate still applies)
const ownClose = {
  ...own, stage: 'final_documentation_settlement', dimensions: allPassDims(), receivingAcceptance: { state: 'accepted', party: 'New Owner', decidedAt: '2026-12-30', conditions: [] },
  handover: { state: 'completed', date: '2026-12-30', location: 'APRON' }, custody: { state: 'transferred', transferredAt: '2026-12-30' },
  financial: { state: 'pending', outstanding: null }, package: { digest: '22'.repeat(32), generatedAt: at, signed: false },
};
eq(C.advanceBlocker(ownClose, 'closed', livePass()), null);
const ownClosed = act(ownClose, { action: 'advance' }, { live: livePass() });
eq(ownClosed.stage, 'closed');
eq(ownClosed.finalReports.length, 1);
eq(ownClosed.finalReports[0].report.identity.leaseBased, false);
checks++;

// 6b. Ownership/operator may enter final documentation with pending financial; lease stays blocked; closure and readiness gates remain
const preFinal = (data) => ({
  ...data, stage: 'physical_handover', dimensions: allPassDims(),
  handover: { state: 'completed', date: '2026-12-30', location: 'APRON' },
  financial: { state: 'pending', outstanding: null },
});
const ownPreFinal = preFinal(own);
eq(C.advanceBlocker(ownPreFinal, 'final_documentation_settlement', livePass()), null);
eq(act(ownPreFinal, { action: 'advance' }, { live: livePass() }).stage, 'final_documentation_settlement');
const operatorPreFinal = preFinal({ ...own, transitionType: 'operator_transition', contractId: '' });
eq(C.closureRequirements(operatorPreFinal).financialRequired, false);
eq(C.advanceBlocker(operatorPreFinal, 'final_documentation_settlement', livePass()), null);
eq(act(operatorPreFinal, { action: 'advance' }, { live: livePass() }).stage, 'final_documentation_settlement');
const leasePreFinal = preFinal(base);
ok(!!C.advanceBlocker(leasePreFinal, 'final_documentation_settlement', livePass()), 'lease still needs financial settlement before final documentation');
throws(() => act(leasePreFinal, { action: 'advance' }, { live: livePass() }), /التسوية المالية/, 'lease advance is refused while financial is pending');
ok(!!C.advanceBlocker({ ...closeReady, financial: { state: 'pending', outstanding: null } }, 'closed', livePass()), 'closure still needs settlement when financial is required');
const ownNotReady = { ...ownClose, dimensions: { ...allPassDims(), aircraft_technical_condition: { ...allPassDims().aircraft_technical_condition, state: 'FAIL' } } };
ok(!!C.advanceBlocker(ownNotReady, 'closed', livePass()), 'closure keeps recorded readiness gate');
ok(!!C.advanceBlocker(ownClose, 'closed', { overall: 'FAIL', dimensions: [{ key: 'aircraft_technical_condition', state: 'FAIL' }] }), 'closure keeps live readiness gate');
checks++;

// 7. Final report validation and summary counters
const badReports = { ...base, finalReports: [{ id: 'r1', generatedAt: at, generatedBy: 'planner', trigger: 'bogus', report: {} }] };
throws(() => C.validateRedeliveryCaseData(badReports), /مصدر التقرير النهائي/, 'invalid report trigger is rejected');
const badReportShape = { ...base, finalReports: [{ id: 'r1', generatedAt: at, generatedBy: 'planner', trigger: 'manual', report: null }] };
throws(() => C.validateRedeliveryCaseData(badReportShape), /محتوى التقرير النهائي/, 'missing report content is rejected');
const sum = C.redeliveryCaseSummary({ id: 'c', code: 'C', state: 'approved', etag: 'e', data: fd });
eq(sum.finalReportCount, 1);
eq(sum.latestFinalReport.trigger, 'manual');
checks++;

console.log(`${checks} transition-case phase4 checks passed.`);
