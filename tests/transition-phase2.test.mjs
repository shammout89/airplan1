import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: {
    contents: `export {normalizeRedeliveryCase,applyRedeliveryCaseAction,validateRedeliveryCaseData,validateTransitionCaseReferences,dimensionApplicability,recordsAuditRequirements,redeliveryDimensions,redeliveryDimensionStates} from './lib/redelivery-case';export {deriveLiveReadiness} from './lib/redelivery-readiness';`,
    resolveDir: process.cwd(), loader: 'ts',
  },
  outfile: '.sites-runtime/transition-phase2.mjs', bundle: true, platform: 'node', format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const C = await import('../.sites-runtime/transition-phase2.mjs');
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

const at = '2026-12-30T08:00:00.000Z';
const today = '2026-12-30';
const now = Date.parse(at);
const iso = at;
const aircraft = { id: 'ac1', kind: 'aircraft', state: 'approved', data: { name: 'SYN-A', model: 'A320', msn: '1234', profileStatus: 'verified', hours: 1000, cycles: 500, counterConfirmed: true, counterAsOf: '2026-12-01T00:00:00.000Z', owner: 'Owner A', operator: 'Operator A' } };
const contract = { id: 'lc1', kind: 'lease_contract', state: 'approved', etag: 'etag-lc1', data: { aircraftId: 'ac1', reference: 'LEASE-2', lessor: 'Test Lessor', accrualStart: '2026-12-01', redeliveryDate: '2027-01-01', plannedUtilization: { hoursPerDay: 2, cyclesPerDay: 1 }, reserves: [{ code: 'MR1', basis: 'flight_hour', rate: 10, cap: 0, openingBalance: 0 }], returnLimits: { hours: 5000, cycles: 3000 }, settlementCycle: 'monthly', returnNoticeDays: 90 } };
const directives = [{ id: 'd1', kind: 'ad_directive', state: 'active', code: 'AD-1', data: { applicableModels: ['A320'] } }];
const compliance = [{ id: 'c1', kind: 'ad_compliance', data: { directiveId: 'd1', aircraftId: 'ac1', status: 'compliant', complianceDate: '2026-06-01', complianceReference: 'REF-1' } }];
const pump = { id: 'p1', kind: 'component', data: { name: 'Pump', partNumber: 'PN1', serialNumber: 'SN1', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 50, totalCycles: 10, limitHours: 500, limitCycles: null, installation: { aircraftId: 'ac1', position: 'WING' } } };
const task = { id: 't1', kind: 'task', state: 'approved', data: { aircraftId: 'ac1', name: 'Check', date: '2027-03-01' } };
const workCard = { id: 'wc1', kind: 'work_card', state: 'approved', data: { taskId: 't1' } };
const documents = [{ id: 'doc1', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'aircraft', id: 'ac1' }] } }];
const versions = [{ id: 'v1', document_id: 'doc1', published: '2026-11-01T00:00:00.000Z', file_name: 'proof.pdf', revision: 'A', digest: 'ab'.repeat(32) }];
const caseData = (extra = {}) => ({
  aircraftId: 'ac1', contractId: 'lc1', contractEtag: 'etag-lc1', transitionType: 'lease_redelivery', effectiveRedeliveryDate: '2027-01-01',
  dimensions: {}, lessorAcceptance: { state: 'not_submitted', conditions: [] }, handover: { state: 'pending' }, custody: { state: 'with_lessee' },
  financial: { state: 'pending', outstanding: null }, exceptions: [], inspections: [], findings: [], recordsAudit: [], readinessSnapshots: [], ...extra,
});
const readyBase = (extra = {}) => ({
  aircraft, caseData: caseData(), directives, compliance, components: [pump], componentReserves: [], leaseContracts: [contract], settlements: [],
  documents, versions, tasks: [task], completions: [], workCards: [workCard], assemblies: [], packages: [], defects: [], flights: [], now, today, ...extra,
});
const dim = (r, key) => r.dimensions.find((d) => d.key === key);
const ev = (id = 'v1') => [{ versionId: id, documentId: 'doc1', revision: 'A', fileName: 'proof.pdf', digest: 'ab'.repeat(32), size: 10 }];
const act = (data, body, extra = {}) => C.applyRedeliveryCaseAction(data, body, { actor: 'planner', role: 'planner', at, ...extra });
const asApprover = { actor: 'approver', role: 'approver' };
const rawLease = { transitionType: 'lease_redelivery', aircraftId: 'ac1', contractId: 'lc1', caseType: 'end_of_lease', effectiveRedeliveryDate: '2027-01-01', lessee: 'Operator A' };
const caseCtx = { records: [aircraft], items: [contract] };
const baseData = C.normalizeRedeliveryCase(rawLease, null, caseCtx).data;

// 1. Applicability guidance: non-lease transitions do not auto-mark dimensions N/A
const ownershipApplicability = C.dimensionApplicability({ transitionType: 'ownership_transfer', contractId: '' });
eq(ownershipApplicability.reserve_reconciliation.applicable, false);
eq(ownershipApplicability.lessor_review_acceptance.applicable, true);
eq(ownershipApplicability.aircraft_technical_condition.applicable, true);
const leaseApplicability = C.dimensionApplicability({ transitionType: 'lease_redelivery', contractId: 'lc1' });
eq(leaseApplicability.reserve_reconciliation.applicable, true);
eq(leaseApplicability.lessor_review_acceptance.applicable, true);
checks++;

// 2. NOT_APPLICABLE requires approver confirmation and a reason; previous dimension evidence stays in history
assert.throws(() => act(baseData, { action: 'dimension', key: 'reserve_reconciliation', state: 'NOT_APPLICABLE', note: 'No reserve basis' }), /معتمد/);
assert.throws(() => act(baseData, { action: 'dimension', key: 'reserve_reconciliation', state: 'NOT_APPLICABLE', note: '' }, asApprover), /مبرر/);
const naData = act(baseData, { action: 'dimension', key: 'reserve_reconciliation', state: 'NOT_APPLICABLE', note: 'No reserve basis', evidenceVersionIds: ['v1'] }, { ...asApprover, evidence: ev() });
eq(naData.dimensions.reserve_reconciliation.state, 'NOT_APPLICABLE');
eq(naData.dimensions.reserve_reconciliation.confirmedBy, 'approver');
eq(naData.dimensions.reserve_reconciliation.confirmedAt, at);
let failDim = act(baseData, { action: 'dimension', key: 'aircraft_technical_condition', state: 'FAIL', note: 'Dent' });
failDim = act(failDim, { action: 'dimension', key: 'aircraft_technical_condition', state: 'PASS', note: 'Repaired', evidenceVersionIds: ['v1'] }, { evidence: ev() });
const dimHistory = failDim.history[failDim.history.length - 1];
eq(dimHistory.details.previous.state, 'FAIL');
eq(dimHistory.details.previous.note, 'Dent');
checks++;

// 3. Inspection workflow: completed requires date + published evidence; updates keep prior state
assert.throws(() => act(baseData, { action: 'inspection_save', scope: 'Walkaround', status: 'completed' }), /تاريخ/);
assert.throws(() => act(baseData, { action: 'inspection_save', scope: 'Walkaround', status: 'completed', performedDate: '2026-12-29' }), /شاهد/);
let withIns = act(baseData, { action: 'inspection_save', scope: 'Walkaround', status: 'planned', plannedDate: '2026-12-29' });
eq(withIns.inspections.length, 1);
eq(withIns.inspections[0].status, 'planned');
const insId = withIns.inspections[0].id;
withIns = act(withIns, { action: 'inspection_save', id: insId, scope: 'Walkaround', status: 'completed', performedDate: '2026-12-30', inspector: 'QA', organization: 'CAMO', reference: 'INS-1', evidenceVersionIds: ['v1'] }, { evidence: ev() });
eq(withIns.inspections[0].status, 'completed');
eq(withIns.history[withIns.history.length - 1].details.previous.status, 'planned');
assert.throws(() => act(baseData, { action: 'inspection_save', scope: 'x', status: 'made_up' }), /حالة الفحص/);
checks++;

// 4. Findings: defect findings must link an existing defect; rectification/verification/closure rules and reinspection
assert.throws(() => act(withIns, { action: 'finding_add', classification: 'defect', severity: 'major', description: 'Crack' }), /بلاغ العطل/);
assert.throws(() => act(withIns, { action: 'finding_add', classification: 'bad', severity: 'minor', description: 'x' }), /تصنيف/);
let withFinding = act(withIns, { action: 'finding_add', inspectionId: insId, classification: 'defect', severity: 'major', description: 'Crack in fairing', linkedDefectId: 'def-1', linkedWorkCardId: 'wc-1', linkedTaskId: 't1' });
const findingId = withFinding.findings[0].id;
eq(withFinding.findings[0].state, 'open');
assert.throws(() => act(withFinding, { action: 'finding_update', id: findingId, state: 'rectified' }), /إجراء/);
assert.throws(() => act(withFinding, { action: 'finding_update', id: findingId, state: 'rectified', correctiveAction: 'Blend repair' }), /شاهد/);
withFinding = act(withFinding, { action: 'finding_update', id: findingId, state: 'rectified', correctiveAction: 'Blend repair', responsible: 'AMO', evidenceVersionIds: ['v1'] }, { evidence: ev() });
eq(withFinding.findings[0].state, 'rectified');
assert.throws(() => act(withFinding, { action: 'finding_verify', id: findingId, state: 'verified', evidenceVersionIds: ['v1'] }, { evidence: ev() }), /معتمد/);
assert.throws(() => act(withFinding, { action: 'finding_verify', id: findingId, state: 'closed', evidenceVersionIds: ['v1'] }, { ...asApprover, evidence: ev() }), /التحقق/);
const verifiedFinding = act(withFinding, { action: 'finding_verify', id: findingId, state: 'verified', reinspectionDate: '2026-12-30', reinspectionBy: 'QA', reinspectionResult: 'Satisfactory', evidenceVersionIds: ['v1'] }, { ...asApprover, evidence: ev() });
eq(verifiedFinding.findings[0].state, 'verified');
eq(verifiedFinding.findings[0].reinspection.result, 'Satisfactory');
const closedFinding = act(verifiedFinding, { action: 'finding_verify', id: findingId, state: 'closed', note: 'Closed after reinspection', evidenceVersionIds: ['v1'] }, { ...asApprover, evidence: ev() });
eq(closedFinding.findings[0].state, 'closed');
checks++;

// 5. Existing-record reference integrity for findings
const fakeCtx = {
  items: [{ id: 'def-1', kind: 'defect', state: 'open', data: { aircraftId: 'ac1' } }, { id: 'def-2', kind: 'defect', state: 'open', data: { aircraftId: 'ac2' } }, { id: 'wc-1', kind: 'work_card', state: 'approved', data: { taskId: 't1' } }],
  records: [{ id: 't1', kind: 'task', data: { aircraftId: 'ac1' } }],
};
assert.doesNotThrow(() => C.validateTransitionCaseReferences(verifiedFinding, fakeCtx));
assert.throws(() => C.validateTransitionCaseReferences(closedFinding, fakeCtx), /قبل إغلاق بلاغ العطل/);
assert.doesNotThrow(() => C.validateTransitionCaseReferences(closedFinding, { ...fakeCtx, items: fakeCtx.items.map((x) => x.id === 'def-1' ? { ...x, state: 'closed' } : x) }));
const wrongAircraft = structuredClone(withFinding); wrongAircraft.findings[0].linkedDefectId = 'def-2';
assert.throws(() => C.validateTransitionCaseReferences(wrongAircraft, fakeCtx), /لا يخص/);
wrongAircraft.findings[0].linkedDefectId = 'missing';
assert.throws(() => C.validateTransitionCaseReferences(wrongAircraft, fakeCtx), /غير موجود/);
wrongAircraft.findings[0].linkedDefectId = 'def-1'; wrongAircraft.findings[0].linkedWorkCardId = 'missing-wc';
assert.throws(() => C.validateTransitionCaseReferences(wrongAircraft, fakeCtx), /بطاقة العمل/);
wrongAircraft.findings[0].linkedWorkCardId = 'wc-1'; wrongAircraft.findings[0].linkedTaskId = 'missing-task';
assert.throws(() => C.validateTransitionCaseReferences(wrongAircraft, fakeCtx), /المهمة المرتبطة/);
checks++;

// 6. Records audit: complete needs evidence; not-required needs approver + reason; same category upserts
assert.throws(() => act(baseData, { action: 'records_audit_save', category: 'bad', applicability: 'required', state: 'pending' }), /فئة السجل/);
assert.throws(() => act(baseData, { action: 'records_audit_save', category: 'maintenance_records', applicability: 'required', state: 'complete' }), /شاهد/);
assert.throws(() => act(baseData, { action: 'records_audit_save', category: 'llp_records', applicability: 'not_required', state: 'pending', note: 'No LLP installed' }), /معتمد/);
assert.throws(() => act(baseData, { action: 'records_audit_save', category: 'llp_records', applicability: 'not_required', state: 'pending', note: '' }, asApprover), /مبرر/);
let audit = act(baseData, { action: 'records_audit_save', category: 'maintenance_records', applicability: 'required', state: 'complete', reference: 'Lease clause 8', evidenceVersionIds: ['v1'] }, { evidence: ev() });
eq(audit.recordsAudit.length, 1);
eq(audit.recordsAudit[0].verifiedBy, 'planner');
audit = act(audit, { action: 'records_audit_save', category: 'maintenance_records', applicability: 'required', state: 'gap', findings: 'Work card 12 missing' });
eq(audit.recordsAudit.length, 1);
eq(audit.recordsAudit[0].state, 'gap');
assert.throws(() => act(baseData, { action: 'records_audit_save', category: 'engine_apu_records', applicability: 'required', state: 'gap' }), /فجوة/);
const notReq = act(baseData, { action: 'records_audit_save', category: 'llp_records', applicability: 'not_required', state: 'pending', note: 'No LLP installed in this configuration' }, asApprover);
eq(notReq.recordsAudit[0].confirmedBy, 'approver');
checks++;

// 7. Regulatory transition assessment: approver, source references, evidence, stored confirmation
const regBody = { fromAuthority: 'CAA-A', fromCountry: 'X', toAuthority: 'CAA-B', toCountry: 'Y', summary: 'Export certificate and deregistration steps per cited publications', sourceReferences: ['CAA-B Advisory 12 Rev 2'], evidenceVersionIds: ['v1'] };
assert.throws(() => act(baseData, { action: 'regulatory_assessment', ...regBody }, { evidence: ev() }), /معتمد/);
assert.throws(() => act(baseData, { action: 'regulatory_assessment', ...regBody, sourceReferences: [] }, { ...asApprover, evidence: ev() }), /مرجعًا/);
assert.throws(() => act(baseData, { action: 'regulatory_assessment', ...regBody }, asApprover), /شاهد/);
const regData = act(baseData, { action: 'regulatory_assessment', ...regBody }, { ...asApprover, evidence: ev() });
eq(regData.regulatoryTransitionAssessment.confirmedBy, 'approver');
eq(regData.regulatoryTransitionAssessment.sourceReferences[0], 'CAA-B Advisory 12 Rev 2');
checks++;

// 8. Digital handover receipt: needs a package, matching digest, receipt and evidence; failure is recorded
assert.throws(() => act(baseData, { action: 'digital_receipt', recipient: 'Lessor', deliveredAt: iso, verification: 'pending' }), /حزمة/);
const withPkg = { ...baseData, package: { digest: 'ab'.repeat(32), generatedAt: at, signed: false } };
assert.throws(() => act(withPkg, { action: 'digital_receipt', recipient: 'Lessor', deliveredAt: iso, receiptAt: iso, verification: 'verified', evidenceVersionIds: ['v1'] }), /شاهد/);
assert.throws(() => act(withPkg, { action: 'digital_receipt', recipient: 'Lessor', deliveredAt: iso, verification: 'failed', note: 'x' }, { evidence: ev() }), /سبب/);
const digital = act(withPkg, { action: 'digital_receipt', recipient: 'Lessor', recipientType: 'Lessor', deliveredAt: iso, receiptAt: iso, verification: 'verified', note: 'Receipt confirmed', evidenceVersionIds: ['v1'] }, { evidence: ev() });
eq(digital.digitalHandover.packageDigest, withPkg.package.digest);
eq(digital.digitalHandover.verification, 'verified');
checks++;

// 9. Readiness snapshots: append-only, immutable, 18 dimensions; later recorded changes do not rewrite old snapshots
assert.throws(() => act(baseData, { action: 'readiness_snapshot', reason: '' }), /سبب/);
const livePending = { overall: 'PENDING', dimensions: C.redeliveryDimensions.map((key) => ({ key, state: 'PENDING', recorded: 'PENDING', live: 'PENDING', derived: true, basis: key === 'physical_inspection' ? 'case_recorded' : 'source_derived', applicable: true, applicabilityReason: '', detail: 'pending', source: [] })) };
const snap1 = act(baseData, { action: 'readiness_snapshot', reason: 'Baseline before inspection' }, { live: livePending });
eq(snap1.readinessSnapshots.length, 1);
eq(snap1.readinessSnapshots[0].dimensions.length, 18);
eq(snap1.readinessSnapshots[0].overall, 'PENDING');
const livePassInspection = { overall: 'PENDING', dimensions: livePending.dimensions.map((d) => d.key === 'physical_inspection' ? { ...d, state: 'PASS', live: 'PASS', detail: '1 physical inspection completed' } : d) };
const snap2 = act(snap1, { action: 'dimension', key: 'physical_inspection', state: 'PASS', note: 'Inspected', evidenceVersionIds: ['v1'] }, { evidence: ev() });
eq(snap2.readinessSnapshots.length, 1);
const snap3 = act(snap2, { action: 'readiness_snapshot', reason: 'After inspection' }, { live: livePassInspection });
eq(snap3.readinessSnapshots.length, 2);
eq(snap3.readinessSnapshots[0].dimensions.find((d) => d.key === 'physical_inspection').state, 'PENDING');
eq(snap3.readinessSnapshots[1].dimensions.find((d) => d.key === 'physical_inspection').state, 'PASS');
eq(snap3.readinessSnapshots[0].reason, 'Baseline before inspection');
assert.doesNotThrow(() => C.validateRedeliveryCaseData(snap3));
const tampered = structuredClone(snap3);
tampered.readinessSnapshots[0].dimensions[0].key = 'not_a_dimension';
assert.throws(() => C.validateRedeliveryCaseData(tampered), /لقطة/);
const tamperedState = structuredClone(snap3);
tamperedState.readinessSnapshots[0].dimensions[1].state = 'TAMPERED';
assert.throws(() => C.validateRedeliveryCaseData(tamperedState), /لقطة/);
checks++;

// 10. Live readiness: records completeness needs structural source records plus a complete audit
let r = await C.deriveLiveReadiness(readyBase());
eq(dim(r, 'records_completeness').live, 'PENDING');
ok(dim(r, 'records_completeness').detail.includes('audit not recorded'));
eq(dim(r, 'regulatory_compliance').live, 'PASS');
eq(dim(r, 'regulatory_compliance').basis, 'source_derived');
eq(dim(r, 'physical_inspection').basis, 'case_recorded');
eq(dim(r, 'records_completeness').liveBasis, 'source_and_recorded_audit');
r = await C.deriveLiveReadiness(readyBase({ aircraft: { ...aircraft, data: { ...aircraft.data, profileStatus: 'draft' } } }));
ok(dim(r, 'records_completeness').detail.includes('unverified aircraft card'));
const requiredCats = C.recordsAuditRequirements('lease_redelivery');
const completeAudit = requiredCats.map((cat) => ({ category: cat, applicability: 'required', state: 'complete', verifiedBy: 'approver', verifiedAt: iso, evidenceVersionIds: ['v1'], evidenceSnapshot: [] }));
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ recordsAudit: completeAudit }) }));
eq(dim(r, 'records_completeness').live, 'PASS');
const oneMissing = completeAudit.slice(1);
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ recordsAudit: oneMissing }) }));
eq(dim(r, 'records_completeness').live, 'PENDING');
ok(dim(r, 'records_completeness').detail.includes('incomplete'));
const withGap = completeAudit.map((a) => a.category === 'ad_sb_records' ? { ...a, state: 'gap', findings: 'Missing AD record' } : a);
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ recordsAudit: withGap, dimensions: { records_completeness: { state: 'PASS' } } }) }));
eq(dim(r, 'records_completeness').live, 'FAIL');
eq(dim(r, 'records_completeness').state, 'FAIL');
const notReqUnconfirmed = completeAudit.map((a) => a.category === 'llp_records' ? { ...a, applicability: 'not_required', note: 'No LLP in configuration' } : a);
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ recordsAudit: notReqUnconfirmed }) }));
eq(dim(r, 'records_completeness').live, 'PENDING');
ok(dim(r, 'records_completeness').detail.includes('not-required confirmation missing'));
const notReqConfirmed = notReqUnconfirmed.map((a) => a.category === 'llp_records' ? { ...a, confirmedBy: 'approver', confirmedAt: iso } : a);
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ recordsAudit: notReqConfirmed }) }));
eq(dim(r, 'records_completeness').live, 'PASS');
const conditionalIgnored = [...completeAudit, { category: 'other', applicability: 'conditional', state: 'pending', requirementSource: '', reference: '' }];
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ recordsAudit: conditionalIgnored }) }));
eq(dim(r, 'records_completeness').live, 'PASS');
const conditionalRequired = [...completeAudit, { category: 'other', applicability: 'conditional', state: 'pending', requirementSource: 'Contract clause 12', reference: 'Clause 12' }];
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ recordsAudit: conditionalRequired }) }));
eq(dim(r, 'records_completeness').live, 'PENDING');
checks++;

// 11. Live readiness: physical inspection, findings and exceptions
r = await C.deriveLiveReadiness(readyBase());
eq(dim(r, 'physical_inspection').live, 'PENDING');
ok(dim(r, 'physical_inspection').detail.includes('No physical inspection'));
const plannedIns = [{ id: 'i1', status: 'planned', scope: 'Walkaround', performedDate: '', evidenceVersionIds: [] }];
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ inspections: plannedIns }) }));
eq(dim(r, 'physical_inspection').live, 'PENDING');
ok(dim(r, 'physical_inspection').detail.includes('planned or in progress'));
const incompleteIns = [{ id: 'i1', status: 'completed', scope: 'Walkaround', performedDate: '2026-12-30', evidenceVersionIds: [] }];
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ inspections: incompleteIns }) }));
eq(dim(r, 'physical_inspection').live, 'PENDING');
ok(dim(r, 'physical_inspection').detail.includes('missing performance date or evidence'));
const doneIns = [{ id: 'i1', status: 'completed', scope: 'Walkaround', performedDate: '2026-12-30', evidenceVersionIds: ['v1'], evidenceSnapshot: [{ versionId: 'v1' }] }];
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ inspections: doneIns }) }));
eq(dim(r, 'physical_inspection').live, 'PASS');
const openMinor = [{ id: 'f1', description: 'Paint chip', classification: 'observation', severity: 'minor', state: 'open' }];
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ findings: openMinor }) }));
eq(dim(r, 'open_findings_exceptions').live, 'WARNING');
const grounding = [{ id: 'f2', description: 'Crack', classification: 'defect', severity: 'grounding', state: 'open', linkedDefectId: 'def-1' }];
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ findings: grounding, dimensions: { open_findings_exceptions: { state: 'PASS' } } }) }));
eq(dim(r, 'open_findings_exceptions').live, 'FAIL');
eq(dim(r, 'open_findings_exceptions').state, 'FAIL');
const closedF = [{ id: 'f1', description: 'Paint chip', classification: 'observation', severity: 'minor', state: 'closed' }];
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ findings: closedF }) }));
eq(dim(r, 'open_findings_exceptions').live, 'PASS');
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ findings: [{ ...openMinor[0], state: 'rectified' }], dimensions: { open_findings_exceptions: { state: 'PASS' } } }) }));
eq(dim(r, 'open_findings_exceptions').state, 'WARNING');
checks++;

// 12. Live readiness: regulatory transition and digital handover
r = await C.deriveLiveReadiness(readyBase());
eq(dim(r, 'regulatory_transition').live, 'PENDING');
const regComplete = { fromAuthority: 'CAA-A', fromCountry: 'X', toAuthority: 'CAA-B', toCountry: 'Y', summary: 'Export certificate steps', sourceReferences: ['Advisory 1'], evidenceVersionIds: ['v1'], confirmedBy: 'approver', confirmedAt: iso };
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ regulatoryTransitionAssessment: regComplete }) }));
eq(dim(r, 'regulatory_transition').live, 'PASS');
r = await C.deriveLiveReadiness(readyBase({ caseData: caseData({ regulatoryTransitionAssessment: { ...regComplete, sourceReferences: [] }, dimensions: { regulatory_transition: { state: 'PASS' } } }) }));
eq(dim(r, 'regulatory_transition').live, 'PENDING');
eq(dim(r, 'regulatory_transition').state, 'PASS');
eq(dim(r, 'regulatory_transition').basis, 'recorded_assessment');
const pkgCase = caseData({ package: { digest: 'ab'.repeat(32), generatedAt: at, signed: false } });
r = await C.deriveLiveReadiness(readyBase({ caseData: pkgCase }));
eq(dim(r, 'digital_data_handover').live, 'PENDING');
ok(dim(r, 'digital_data_handover').detail.includes('receipt not recorded'));
const dhPending = { recipient: 'Lessor', packageDigest: 'ab'.repeat(32), deliveredAt: iso, receiptAt: '', verification: 'pending', evidenceVersionIds: [] };
r = await C.deriveLiveReadiness(readyBase({ caseData: { ...pkgCase, digitalHandover: dhPending } }));
eq(dim(r, 'digital_data_handover').live, 'PENDING');
ok(dim(r, 'digital_data_handover').detail.includes('recipient receipt'));
const dhVerified = { recipient: 'Lessor', packageDigest: 'ab'.repeat(32), deliveredAt: iso, receiptAt: iso, verification: 'verified', evidenceVersionIds: ['v1'], evidenceSnapshot: [{ versionId: 'v1' }] };
r = await C.deriveLiveReadiness(readyBase({ caseData: { ...pkgCase, digitalHandover: dhVerified } }));
eq(dim(r, 'digital_data_handover').live, 'PASS');
r = await C.deriveLiveReadiness(readyBase({ caseData: { ...pkgCase, digitalHandover: { ...dhVerified, packageDigest: 'cd'.repeat(32) } } }));
eq(dim(r, 'digital_data_handover').live, 'PENDING');
ok(dim(r, 'digital_data_handover').detail.includes('different package version'));
r = await C.deriveLiveReadiness(readyBase({ caseData: { ...pkgCase, digitalHandover: { ...dhVerified, verification: 'failed', note: 'Hash mismatch' }, dimensions: { digital_data_handover: { state: 'PASS' } } } }));
eq(dim(r, 'digital_data_handover').live, 'FAIL');
eq(dim(r, 'digital_data_handover').state, 'FAIL');
checks++;

// 13. Live readiness: non-lease applicability and recorded N/A basis
const ownershipCase = caseData({ transitionType: 'ownership_transfer', contractId: '', caseType: 'aircraft_transfer', contractEtag: '', dimensions: { reserve_reconciliation: { state: 'NOT_APPLICABLE', note: 'No lease reserve', confirmedBy: 'approver', confirmedAt: iso }, lessor_review_acceptance: { state: 'NOT_APPLICABLE', note: 'No lessor', confirmedBy: 'approver', confirmedAt: iso } } });
r = await C.deriveLiveReadiness(readyBase({ caseData: ownershipCase }));
eq(dim(r, 'reserve_reconciliation').applicable, false);
eq(dim(r, 'lessor_review_acceptance').applicable, true);
eq(dim(r, 'aircraft_technical_condition').applicable, true);
eq(dim(r, 'reserve_reconciliation').state, 'NOT_APPLICABLE');
eq(dim(r, 'reserve_reconciliation').basis, 'recorded_approval');
eq(dim(r, 'contractual_compliance').live, 'PENDING');
eq(r.dimensions.length, 18);
checks++;

console.log(`${checks} transition-case phase2 checks passed.`);
