import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: {
    contents: `export {normalizeRedeliveryCase,applyRedeliveryCaseAction,validateRedeliveryCaseData,validateTransitionCaseReferences,dimensionApplicability,redeliveryDimensions,redeliveryDimensionStates,redeliveryContractBasis,advanceBlocker} from './lib/redelivery-case';export {deriveLiveReadiness} from './lib/redelivery-readiness';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  outfile: '.sites-runtime/transition-phase3.mjs', bundle: true, platform: 'node', format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const C = await import('../.sites-runtime/transition-phase3.mjs');
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const throws = (fn, pattern, message) => { assert.throws(fn, pattern); checks++; if (message) ok(true, message); };

const at = '2026-12-30T08:00:00.000Z';
const now = Date.parse(at);
const today = '2026-12-30';
const ev = [{ versionId: 'v1', documentId: 'doc1', revision: 'A', fileName: 'proof.pdf', digest: 'ab'.repeat(32), size: 10 }];
const aircraft = { id: 'ac1', kind: 'aircraft', state: 'approved', data: { name: 'SYN-A', model: 'A320', msn: '1234', profileStatus: 'verified', hours: 1000, cycles: 500, counterConfirmed: true, counterAsOf: '2026-12-01T00:00:00.000Z', owner: 'Owner A', operator: 'Operator A' } };
const contract = { id: 'lc1', kind: 'lease_contract', state: 'approved', etag: 'etag-lc1', data: { aircraftId: 'ac1', reference: 'LEASE-3', lessor: 'Test Lessor', accrualStart: '2026-12-01', redeliveryDate: '2027-01-01', plannedUtilization: { hoursPerDay: 2, cyclesPerDay: 1 }, reserves: [{ code: 'MR1', basis: 'flight_hour', rate: 10, cap: 0, openingBalance: 0 }], returnLimits: { hours: 5000, cycles: 3000 }, settlementCycle: 'monthly', returnNoticeDays: 90 } };
const pump = { id: 'p1', kind: 'component', data: { name: 'Pump', partNumber: 'PN1', serialNumber: 'SN1', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 50, totalCycles: 10, limitHours: 500, limitCycles: null, installation: { aircraftId: 'ac1', position: 'WING' } } };
const task = { id: 't1', kind: 'task', state: 'approved', data: { aircraftId: 'ac1', name: 'Check', date: '2027-03-01' } };
const workCard = { id: 'wc1', kind: 'work_card', state: 'approved', data: { taskId: 't1' } };
const documents = [{ id: 'doc1', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'aircraft', id: 'ac1' }] } }];
const versions = [{ id: 'v1', workspace_id: 'w1', document_id: 'doc1', published: '2026-11-01T00:00:00.000Z', file_name: 'proof.pdf', revision: 'A', digest: 'ab'.repeat(32), size: 10 }];
const ctx = { records: [aircraft], items: [contract], versions, workspaceId: 'w1' };
const rawLease = { transitionType: 'lease_redelivery', aircraftId: 'ac1', contractId: 'lc1', caseType: 'end_of_lease', effectiveRedeliveryDate: '2027-01-01', lessee: 'Operator A', evidenceVersionIds: ['v1'] };
const base = C.normalizeRedeliveryCase(rawLease, null, ctx).data;
const allPassDims = () => Object.fromEntries(C.redeliveryDimensions.map((k) => [k, { state: 'PASS', note: '', updatedAt: '', updatedBy: '', evidenceVersionIds: [], evidenceSnapshot: [] }]));
const livePass = () => ({ overall: 'PASS', dimensions: C.redeliveryDimensions.map((k) => ({ key: k, state: 'PASS' })) });
const act = (data, body, extra = {}) => C.applyRedeliveryCaseAction(data, body, { actor: 'planner', role: 'planner', at, evidence: ev, ...extra });

// 1. Contract scope and contract-basis snapshots bind decisions without rewriting history
let d = act(base, { action: 'contract_scope_save', kind: 'lease', reference: 'LEASE-3', description: 'Original lease scope' }, { contractBasis: C.redeliveryContractBasis({ items: [contract] }, base) });
eq(d.contractScope.length, 1);
eq(d.contractBasisHistory.length, 1);
eq(d.contractBasisHistory[0].leaseBased, true);
eq(d.contractBasisHistory[0].contractReference, 'LEASE-3');
eq(d.contractBasisHistory[0].contractScope[0].reference, 'LEASE-3');
const firstSnapshot = structuredClone(d.contractBasisHistory[0]);
const amendment = { id: 'am1', kind: 'contract_amendment', state: 'approved', etag: 'etag-am1', data: { contractId: 'lc1', reference: 'AM-1', version: 1, effectiveDate: '2026-12-20' } };
d = act(d, { action: 'contract_scope_save', kind: 'lease', reference: 'LEASE-3-A', description: 'Amended scope' }, { contractBasis: C.redeliveryContractBasis({ items: [contract, amendment] }, d) });
eq(d.contractBasisHistory.length, 2);
eq(d.contractBasisHistory[0], firstSnapshot, 'earlier contract basis snapshot is not rewritten by a later amendment');
eq(d.contractBasisHistory[1].amendments[0].reference, 'AM-1');
checks++;

// 2. Non-lease contractual scope and parties never require a lease contract
const rawOwn = { transitionType: 'ownership_transfer', aircraftId: 'ac1', caseType: 'aircraft_transfer', effectiveRedeliveryDate: '2027-01-01', parties: [{ role: 'receiving_owner', organization: 'New Owner' }], evidenceVersionIds: ['v1'] };
const own = C.normalizeRedeliveryCase(rawOwn, null, { records: [aircraft], items: [], versions }).data;
eq(own.contractId, '');
eq(own.receivingAcceptance.state, 'not_submitted');
const nonLeaseBasis = C.redeliveryContractBasis({ items: [] }, own);
eq(nonLeaseBasis.leaseBased, false);
eq(nonLeaseBasis.parties.some((p) => p.role === 'receiving_owner'), true);
let od = act(own, { action: 'contract_scope_save', kind: 'sale', reference: 'SPA-2026', description: 'Sale and purchase agreement scope' }, { contractBasis: nonLeaseBasis });
eq(od.contractScope[0].reference, 'SPA-2026');
ok(od.contractBasisHistory[0].leaseBased === false && od.contractBasisHistory[0].contractScope[0].reference === 'SPA-2026');
checks++;

// 3. Parties, responsibilities and milestones: validation, update history and completion rules
let pd = act(od, { action: 'party_save', role: 'other', organization: 'Escrow Agent', representative: 'Rep A', note: 'Coordinates closing' }, { contractBasis: C.redeliveryContractBasis({ items: [] }, od) });
eq(pd.parties.filter((p) => p.organization === 'Escrow Agent').length, 1);
const idx = pd.parties.findIndex((p) => p.organization === 'Escrow Agent');
pd = act(pd, { action: 'party_save', index: idx, role: 'other', organization: 'Escrow Agent Ltd', representative: 'Rep B' }, { contractBasis: C.redeliveryContractBasis({ items: [] }, pd) });
eq(pd.parties[idx].organization, 'Escrow Agent Ltd');
eq(pd.contractBasisHistory[pd.contractBasisHistory.length - 1].parties[idx].organization, 'Escrow Agent Ltd');
let rd = act(pd, { action: 'responsibility_save', role: 'CAMO', person: 'Tech Manager', organization: 'CAMO', dueDate: '2027-01-02', state: 'open' });
const respId = rd.responsibilities[0].id;
ok(!!respId);
rd = act(rd, { action: 'responsibility_save', id: respId, role: 'CAMO', person: 'Tech Manager', state: 'done' });
eq(rd.responsibilities[0].state, 'done');
throws(() => act(rd, { action: 'responsibility_save', role: 'CAMO', person: 'X', state: 'bogus' }), /حالة المسؤولية/, 'invalid responsibility state is refused');
let md = act(rd, { action: 'milestone_save', code: 'HANDOVER', label: 'Physical handover', targetDate: '2027-01-05' });
const msId = md.milestones[0].id;
throws(() => act(md, { action: 'milestone_save', id: msId, completedDate: '2027-01-04' }), /قبل تاريخه المستهدف/, 'milestone completion before target is refused');
md = act(md, { action: 'milestone_save', id: msId, completedDate: '2027-01-06' });
eq(md.milestones[0].completedDate, '2027-01-06');
checks++;

// 4. Notification action stores a recipient-scoped record (delivery is tested in integration)
let nd = act(md, { action: 'notify', toUserId: 'reviewer', title: 'Review package', message: 'Please review transition case' });
eq(nd.notifications.length, 1);
eq(nd.notifications[0].toUserId, 'reviewer');
eq(nd.history[nd.history.length - 1].action, 'notify');
throws(() => act(nd, { action: 'notify', toUserId: '', title: 'x', message: 'y' }), /مستلم الإشعار/);
checks++;

// 5. Financial reconciliation: distinct amounts, currency, linked settlement integrity and dispute guard
let fd = { ...base, stage: 'financial_reconciliation' };
fd = act(fd, { action: 'financial', state: 'reconciled', outstanding: 250, currency: 'USD', calculatedAmount: 1000, approvedAmount: 900, disputedAmount: 250, settledAmount: 650, linkedSettlementId: 'set1', note: 'Partial settlement', evidenceVersionIds: ['v1'] });
eq(fd.financial.currency, 'USD');
eq(fd.financial.amounts, { calculated: 1000, approved: 900, disputed: 250, settled: 650 });
eq(fd.financial.linkedSettlementId, 'set1');
const settlement = { id: 'set1', kind: 'redelivery_settlement', data: { aircraftId: 'ac1' } };
C.validateTransitionCaseReferences(fd, { ...ctx, items: [contract, settlement] });
throws(() => C.validateTransitionCaseReferences(fd, { ...ctx, items: [contract] }), /سجل التسوية المالي المرتبط غير موجود/, 'linked settlement must exist');
const otherPlaneSettlement = { id: 'set1', kind: 'redelivery_settlement', data: { aircraftId: 'ac2' } };
throws(() => C.validateTransitionCaseReferences(fd, { ...ctx, items: [contract, otherPlaneSettlement] }), /لا يخص هذه الطائرة/, 'linked settlement must belong to the same aircraft');
throws(() => act({ ...base, stage: 'financial_reconciliation' }, { action: 'financial', state: 'reconciled', outstanding: 100, calculatedAmount: 100, evidenceVersionIds: ['v1'] }), /عملة/, 'amounts require a currency');
throws(() => act({ ...base, stage: 'financial_reconciliation' }, { action: 'financial', state: 'settled', outstanding: 0, currency: 'USD', disputedAmount: 5, evidenceVersionIds: ['v1'] }), /متنازع/, 'settled state refuses an unresolved disputed amount');
checks++;

// 6. Custody keeps possession, operational, risk and insurance responsibility separate
let cd = act(base, { action: 'custody', state: 'transferred', transferredAt: '2026-12-30', effectiveAt: '2026-12-30T12:00:00.000Z', location: 'TEST APRON', physicalPossession: 'New Owner', operationalResponsibility: 'Operator B', riskResponsibility: 'New Owner', insuranceResponsibility: 'Insurer B', evidenceVersionIds: ['v1'] });
eq(cd.custody.physicalPossession, 'New Owner');
eq(cd.custody.operationalResponsibility, 'Operator B');
eq(cd.custody.riskResponsibility, 'New Owner');
eq(cd.custody.insuranceResponsibility, 'Insurer B');
eq(cd.custody.state, 'transferred');
checks++;

// 7. Package manifest, SHA-256 validation against published versions, and package version history
let pkgData = { ...base, stage: 'package_preparation', dimensions: allPassDims() };
const manifest = [{ fileName: 'proof.pdf', versionId: 'v1', documentId: 'doc1', revision: 'A', size: 10, sha256: 'ab'.repeat(32) }];
let p1 = act(pkgData, { action: 'package', digest: '11'.repeat(32), generatedAt: at, signed: false, manifest }, { live: livePass(), manifestDigest: '22'.repeat(32) });
eq(p1.package.manifest.length, 1);
eq(p1.package.manifestDigest, '22'.repeat(32));
eq(p1.packageHistory.length, 1);
C.validateTransitionCaseReferences(p1, ctx);
const badManifest = [{ ...manifest[0], sha256: 'ff'.repeat(32) }];
const badPkg = act(pkgData, { action: 'package', digest: '33'.repeat(32), generatedAt: at, manifest: badManifest }, { live: livePass(), manifestDigest: '44'.repeat(32) });
throws(() => C.validateTransitionCaseReferences(badPkg, ctx), /لا تطابق المستند المنشور/, 'manifest hash must match published version digest');
const unpublished = { ...versions[0], published: null };
const unpubPkg = act(pkgData, { action: 'package', digest: '55'.repeat(32), generatedAt: at, manifest }, { live: livePass(), manifestDigest: '66'.repeat(32) });
throws(() => C.validateTransitionCaseReferences(unpubPkg, { ...ctx, versions: [unpublished] }), /مستندًا منشورًا/, 'manifest only references published document versions');
const p2 = act(p1, { action: 'package', digest: '77'.repeat(32), generatedAt: '2026-12-30T09:00:00.000Z', signed: true, manifest }, { live: livePass(), manifestDigest: '88'.repeat(32) });
eq(p2.packageHistory.length, 2);
eq(p2.packageHistory[0].digest, '11'.repeat(32), 'older package version is preserved');
eq(p2.package.digest, '77'.repeat(32));
checks++;

// 8. Digital receipt history: failed then verified attempt for the current package, older history preserved
let dg = act(p2, { action: 'digital_receipt', recipient: 'Lessor', deliveredAt: '2026-12-30T10:00:00.000Z', verification: 'failed', note: 'Hash mismatch on transfer', evidenceVersionIds: ['v1'] });
eq(dg.digitalHandover.verification, 'failed');
eq(dg.digitalHandoverHistory.length, 1);
dg = act(dg, { action: 'digital_receipt', recipient: 'Lessor', deliveredAt: '2026-12-30T11:00:00.000Z', receiptAt: '2026-12-30T12:00:00.000Z', verification: 'verified', note: 'Re-transfer verified', evidenceVersionIds: ['v1'] });
eq(dg.digitalHandoverHistory.length, 2);
eq(dg.digitalHandoverHistory[0].verification, 'failed');
eq(dg.digitalHandover.verification, 'verified');
checks++;

// 9. Receiving-party acceptance on non-lease cases, separate from internal readiness and handover
let rec = { ...own, stage: 'lessor_review', package: { digest: '11'.repeat(32), generatedAt: at, signed: false } };
throws(() => act({ ...rec, parties: [] }, { action: 'receiving_acceptance', state: 'accepted', decidedAt: '2026-12-30', evidenceVersionIds: ['v1'] }), /الطرف المستلم/, 'receiving party must be known');
rec = act(rec, { action: 'receiving_acceptance', state: 'accepted', party: 'New Owner', decidedAt: '2026-12-30', evidenceVersionIds: ['v1'] });
eq(rec.receivingAcceptance.state, 'accepted');
eq(rec.receivingAcceptance.party, 'New Owner');
eq(rec.handover.state, 'pending', 'external acceptance does not complete physical handover');
eq(C.advanceBlocker(rec, 'lessor_decision', livePass()), null);
let cond = { ...own, stage: 'lessor_review', package: { digest: '11'.repeat(32), generatedAt: at, signed: false } };
cond = act(cond, { action: 'receiving_acceptance', state: 'conditionally_accepted', party: 'New Owner', decidedAt: '2026-12-30', conditions: ['Deliver engine shop visit report'], evidenceVersionIds: ['v1'] });
const condId = cond.receivingAcceptance.conditions[0].id;
ok(/شروط القبول المشروط غير محلولة/.test(String(C.advanceBlocker({ ...cond, stage: 'outstanding_items_resolution' }, 'handover_preparation', livePass()))));
cond = act(cond, { action: 'condition_resolve', id: condId, evidenceVersionIds: ['v1'] });
eq(cond.receivingAcceptance.conditions[0].resolved, true);
eq(C.advanceBlocker({ ...cond, stage: 'outstanding_items_resolution' }, 'handover_preparation', livePass()), null);
let further = { ...own, stage: 'lessor_review' };
further = act(further, { action: 'receiving_acceptance', state: 'further_info_required', party: 'New Owner', decidedAt: '2026-12-30', note: 'Need export certificate evidence', evidenceVersionIds: ['v1'] });
ok(!!C.advanceBlocker(further, 'lessor_decision', livePass()), 'further information required blocks stage advance until a new decision');
throws(() => act({ ...base, stage: 'lessor_review' }, { action: 'receiving_acceptance', state: 'accepted', party: 'Lessor', decidedAt: '2026-12-30', evidenceVersionIds: ['v1'] }), /إجراء قرار المؤجر/, 'lease cases use the lessor decision action');
checks++;

// 10. Live readiness: receiving-party acceptance, handover checklist warning, digital receipt history
const readyBase = (extra = {}) => ({ aircraft, caseData: base, directives: [], compliance: [], components: [pump], componentReserves: [], leaseContracts: [contract], settlements: [], documents, versions, tasks: [task], completions: [], workCards: [workCard], assemblies: [], packages: [], defects: [], flights: [], now, today, ...extra });
const dim = (r, key) => r.dimensions.find((x) => x.key === key);
let r = await C.deriveLiveReadiness(readyBase({ caseData: { ...own, receivingAcceptance: { state: 'accepted', decidedAt: '2026-12-30' } }, leaseContracts: [] }));
eq(dim(r, 'lessor_review_acceptance').live, 'PASS');
eq(dim(r, 'lessor_review_acceptance').detail, 'Receiving-party acceptance recorded');
r = await C.deriveLiveReadiness(readyBase({ caseData: { ...own, receivingAcceptance: { state: 'further_info_required', decidedAt: '2026-12-30' } }, leaseContracts: [] }));
eq(dim(r, 'lessor_review_acceptance').live, 'PENDING');
r = await C.deriveLiveReadiness(readyBase({ caseData: { ...base, handover: { state: 'completed', date: '2026-12-30', location: 'APRON', checklist: [{ item: 'Keys', status: 'missing', note: 'Not handed over' }] } } }));
eq(dim(r, 'physical_handover').live, 'WARNING');
r = await C.deriveLiveReadiness(readyBase({ caseData: { ...base, handover: { state: 'completed', date: '2026-12-30', location: 'APRON', checklist: [{ item: 'Keys', status: 'ok', note: '' }] } } }));
eq(dim(r, 'physical_handover').live, 'PASS');
r = await C.deriveLiveReadiness(readyBase({ caseData: dg }));
eq(dim(r, 'digital_data_handover').live, 'PASS');
ok(dim(r, 'digital_data_handover').sourceRefs.some((x) => String(x).startsWith('digitalHandoverHistory@')));
checks++;

// 11. Handover validation: checklist missing/accepted-exception needs a note; inventory and condition stored
let hdata = { ...base, stage: 'handover_preparation', dimensions: allPassDims(), lessorAcceptance: { state: 'accepted', conditions: [] } };
throws(() => act({ ...hdata }, { action: 'handover', date: '2026-12-30', location: 'APRON', hours: 1000, cycles: 500, lessorRep: 'L', lesseeRep: 'T', checklist: [{ item: 'Keys', status: 'missing', note: '' }], evidenceVersionIds: ['v1'] }, { live: livePass() }), /يتطلب ملاحظة/, 'missing checklist item requires a note');
const hd = act({ ...hdata }, { action: 'handover', date: '2026-12-30', time: '14:30', location: 'APRON', hours: 1000, cycles: 500, lessorRep: 'L', lesseeRep: 'T', configuration: 'Two engines installed', condition: 'Serviceable', keysDocuments: 'Keys and technical library', checklist: [{ item: 'Technical library', status: 'accepted_exception', note: 'Digital library delivered' }], inventory: [{ item: 'Halon extinguisher', quantity: '1', note: 'Cockpit' }], evidenceVersionIds: ['v1'] }, { live: livePass() });
eq(hd.handover.time, '14:30');
eq(hd.handover.checklist[0].status, 'accepted_exception');
eq(hd.handover.inventory[0].item, 'Halon extinguisher');
eq(hd.handover.configuration, 'Two engines installed');
checks++;

console.log(`${checks} transition-case phase3 checks passed.`);
