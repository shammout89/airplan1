import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/redelivery-readiness.ts'],
  outfile: '.sites-runtime/redelivery-readiness.mjs',
  bundle: true, platform: 'node', format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const M = await import('../.sites-runtime/redelivery-readiness.mjs');
let checks = 0;

const aircraft = { id: 'ac1', kind: 'aircraft', state: 'approved', data: { name: 'SYN-A', model: 'A320', msn: '1234', hours: 1000, cycles: 500 } };
const contract = {
  id: 'lc1', kind: 'lease_contract', state: 'approved', etag: 'etag-lc1', data: {
    aircraftId: 'ac1', reference: 'LEASE-1', lessor: 'Test Lessor', accrualStart: '2026-12-01', redeliveryDate: '2027-01-01',
    plannedUtilization: { hoursPerDay: 2, cyclesPerDay: 1 },
    reserves: [{ code: 'MR1', basis: 'flight_hour', rate: 10, cap: 0, openingBalance: 0 }],
    returnLimits: { hours: 5000, cycles: 3000 }, settlementCycle: 'monthly', returnNoticeDays: 90,
  },
};
const directives = [{ id: 'd1', kind: 'ad_directive', state: 'active', code: 'AD-1', data: { applicableModels: ['A320'] } }];
const compliance = [{ id: 'c1', kind: 'ad_compliance', data: { directiveId: 'd1', aircraftId: 'ac1', status: 'compliant', complianceDate: '2026-06-01', complianceReference: 'REF-1' } }];
const pump = { id: 'p1', kind: 'component', data: { name: 'Pump', partNumber: 'PN1', serialNumber: 'SN1', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 50, totalCycles: 10, limitHours: 500, limitCycles: null, installation: { aircraftId: 'ac1', position: 'WING' } } };
const engine = { id: 'e1', kind: 'component', data: { name: 'Engine', partNumber: 'PN2', serialNumber: 'SN2', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 50, totalCycles: 10, limitHours: 5000, limitCycles: null, installation: { aircraftId: 'ac1', position: 'ENG-1' } } };
const llp = { id: 'l1', kind: 'component', data: { name: 'Disk', partNumber: 'PN3', serialNumber: 'SN3', category: 'LLP', condition: 'serviceable', counterMode: 'independent', totalHours: 50, totalCycles: 5, limitHours: null, limitCycles: 100, installation: { aircraftId: 'ac1', position: 'ENG-1' } } };
const reserveEngine = { id: 'cr1', kind: 'component_reserve', state: 'approved', data: { aircraftId: 'ac1', componentId: 'e1', componentType: 'engine' } };
const documents = [{ id: 'doc1', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'aircraft', id: 'ac1' }] } }];
const versions = [{ id: 'v1', document_id: 'doc1', published: '2026-11-01T00:00:00.000Z', file_name: 'proof.pdf', revision: 'A', digest: 'ab'.repeat(32) }];
const flights = [];
const task = { id: 't1', kind: 'task', state: 'approved', data: { aircraftId: 'ac1', name: 'Check', date: '2027-03-01' } };
const today = '2026-12-29';
const now = Date.parse('2026-12-29T08:00:00.000Z');

const caseData = (extra = {}) => ({
  aircraftId: 'ac1', contractId: 'lc1', contractEtag: 'etag-lc1', effectiveRedeliveryDate: '2027-01-01',
  dimensions: {}, lessorAcceptance: { state: 'not_submitted', conditions: [] }, handover: { state: 'pending' },
  custody: { state: 'with_lessee' }, financial: { state: 'pending', outstanding: null }, exceptions: [],
  ...extra,
});
const base = (extra = {}) => ({
  aircraft, caseData: caseData(), directives, compliance, components: [pump], componentReserves: [], leaseContracts: [contract],
  settlements: [], documents, versions, tasks: [task], completions: [], assemblies: [], packages: [], workCards: [], defects: [], flights,
  now, today, ...extra,
});
const dim = (res, key) => res.dimensions.find((d) => d.key === key);

// 1. clean derivation: live PASS for authoritative dimensions, PENDING for missing data and unassessed dimensions
let r = await M.deriveLiveReadiness(base());
for (const key of ['regulatory_compliance', 'contractual_compliance', 'aircraft_technical_condition', 'component_status', 'evidence_verification', 'reserve_reconciliation', 'maintenance_forecast']) {
  assert.equal(dim(r, key).live, 'PASS', key);
  assert.equal(dim(r, key).state, 'PASS', key);
}
assert.equal(dim(r, 'engine_apu_condition').live, 'PENDING');
assert.equal(dim(r, 'landing_gear_llp').live, 'PENDING');
assert.equal(dim(r, 'lessor_review_acceptance').state, 'PENDING');
assert.equal(dim(r, 'custody_transfer').state, 'PENDING');
assert.equal(dim(r, 'physical_handover').state, 'PENDING');
assert.equal(dim(r, 'financial_settlement').state, 'PENDING');
assert.equal(dim(r, 'records_completeness').state, 'PENDING');
assert.equal(dim(r, 'records_completeness').derived, true);
assert.equal(dim(r, 'records_completeness').live, 'PENDING');
assert.equal(r.dimensions.length, 18);
assert.equal(r.overall, 'PENDING');
checks++;

// 2. missing or unlinked evidence is PENDING, never PASS
r = await M.deriveLiveReadiness(base({ versions: [] }));
assert.equal(dim(r, 'evidence_verification').state, 'PENDING');
r = await M.deriveLiveReadiness(base({ documents: [{ ...documents[0], state: 'draft' }] }));
assert.equal(dim(r, 'evidence_verification').state, 'PENDING');
r = await M.deriveLiveReadiness(base({ documents: [{ ...documents[0], data: { activeLinks: [{ type: 'aircraft', id: 'other' }] } }] }));
assert.equal(dim(r, 'evidence_verification').state, 'PENDING');
r = await M.deriveLiveReadiness(base({ documents: [{ ...documents[0], data: { links: [{ type: 'aircraft', id: 'ac1' }] } }] }));
assert.equal(dim(r, 'evidence_verification').state, 'PENDING');
r = await M.deriveLiveReadiness(base({ versions: [{ ...versions[0], published: null }] }));
assert.equal(dim(r, 'evidence_verification').state, 'PENDING');
r = await M.deriveLiveReadiness(base({ documents: [{ ...documents[0], state: 'active' }] }));
assert.equal(dim(r, 'evidence_verification').live, 'PASS');
checks++;

// 3. pending AD is PENDING; overdue AD is a live FAIL that a recorded PASS cannot hide
r = await M.deriveLiveReadiness(base({ compliance: [{ id: 'c1', kind: 'ad_compliance', data: { directiveId: 'd1', aircraftId: 'ac1', status: 'in_progress', dueDate: '2027-06-01' } }] }));
assert.equal(dim(r, 'regulatory_compliance').state, 'PENDING');
r = await M.deriveLiveReadiness(base({
  compliance: [{ id: 'c1', kind: 'ad_compliance', data: { directiveId: 'd1', aircraftId: 'ac1', status: 'in_progress', dueDate: '2026-06-01' } }],
  caseData: caseData({ dimensions: { regulatory_compliance: { state: 'PASS' } } }),
}));
assert.equal(dim(r, 'regulatory_compliance').state, 'FAIL');
assert.equal(dim(r, 'regulatory_compliance').recorded, 'PASS');
assert.ok(r.blockers.includes('regulatory_compliance'));
checks++;

// 4. recorded waiver stays visible together with the live failure
r = await M.deriveLiveReadiness(base({
  compliance: [{ id: 'c1', kind: 'ad_compliance', data: { directiveId: 'd1', aircraftId: 'ac1', status: 'in_progress', dueDate: '2026-06-01' } }],
  caseData: caseData({ dimensions: { regulatory_compliance: { state: 'WAIVED' } } }),
}));
assert.equal(dim(r, 'regulatory_compliance').state, 'WAIVED');
assert.equal(dim(r, 'regulatory_compliance').live, 'FAIL');
checks++;

// 5. expired airframe component fails aircraft condition and overall component status
const badPump = { ...pump, data: { ...pump.data, totalHours: 600 } };
r = await M.deriveLiveReadiness(base({ components: [badPump] }));
assert.equal(dim(r, 'aircraft_technical_condition').state, 'FAIL');
assert.equal(dim(r, 'component_status').state, 'FAIL');
checks++;

// 6. engine linked through component_reserve and LLP component each derive separately
const badEngine = { ...engine, data: { ...engine.data, totalHours: 9000 } };
r = await M.deriveLiveReadiness(base({ components: [pump, badEngine, llp], componentReserves: [reserveEngine] }));
assert.equal(dim(r, 'engine_apu_condition').state, 'FAIL');
assert.equal(dim(r, 'engine_apu_condition').live, 'FAIL');
assert.equal(dim(r, 'landing_gear_llp').live, 'PASS');
assert.equal(dim(r, 'aircraft_technical_condition').live, 'PASS');
const badLlp = { ...llp, data: { ...llp.data, totalCycles: 200 } };
r = await M.deriveLiveReadiness(base({ components: [pump, badLlp] }));
assert.equal(dim(r, 'landing_gear_llp').state, 'FAIL');
assert.equal(dim(r, 'component_status').state, 'FAIL');
checks++;

// 7. unverified component life data is PENDING, not PASS; no recorded limits is WARNING
const brokenPump = { ...pump, data: { ...pump.data, totalHours: null } };
r = await M.deriveLiveReadiness(base({ components: [brokenPump] }));
assert.equal(dim(r, 'component_status').state, 'PENDING');
assert.notEqual(r.overall, 'PASS');
const noLimitsPump = { ...pump, data: { ...pump.data, limitHours: null, limitCycles: null } };
r = await M.deriveLiveReadiness(base({ components: [noLimitsPump] }));
assert.equal(dim(r, 'component_status').live, 'WARNING');
assert.equal(dim(r, 'component_status').state, 'WARNING');
assert.match(dim(r, 'component_status').detail, /without recorded life limits/);
checks++;

// 8. contractual return limit exceeded and contract version drift both fail contractual compliance
const exceeded = { ...contract, data: { ...contract.data, returnLimits: { hours: 1000, cycles: 3000 } } };
r = await M.deriveLiveReadiness(base({ leaseContracts: [exceeded] }));
assert.equal(dim(r, 'contractual_compliance').state, 'FAIL');
r = await M.deriveLiveReadiness(base({ leaseContracts: [] }));
assert.equal(dim(r, 'contractual_compliance').state, 'FAIL');
checks++;

// 8b. contractual return-limit 'due' state (within 10% of the limit) is a live WARNING and cannot be shown as PASS
const dueContract = base({ leaseContracts: [{ ...contract, data: { ...contract.data, returnLimits: { hours: 1010, cycles: 3000 } } }] });
for (const recorded of ['PASS', 'PENDING', 'UNDER_REVIEW']) {
  r = await M.deriveLiveReadiness({ ...dueContract, caseData: caseData({ dimensions: { contractual_compliance: { state: recorded } } }) });
  assert.equal(dim(r, 'contractual_compliance').live, 'WARNING', recorded);
  assert.equal(dim(r, 'contractual_compliance').state, 'WARNING', recorded);
}
assert.equal(dim(r, 'contractual_compliance').recorded, 'UNDER_REVIEW');
assert.match(dim(r, 'contractual_compliance').detail, /near/);
checks++;

// 8c. contract etag differs from the case-locked version: live FAIL even with recorded PASS
r = await M.deriveLiveReadiness(base({
  leaseContracts: [{ ...contract, etag: 'etag-changed' }],
  caseData: caseData({ dimensions: { contractual_compliance: { state: 'PASS' } } }),
}));
assert.equal(dim(r, 'contractual_compliance').live, 'FAIL');
assert.equal(dim(r, 'contractual_compliance').state, 'FAIL');
assert.match(dim(r, 'contractual_compliance').detail, /changed/);
assert.ok(r.blockers.includes('contractual_compliance'));
checks++;

// 9. maintenance forecast: due-now task fails; task forecast before redelivery warns; after redelivery passes
r = await M.deriveLiveReadiness(base({ tasks: [{ ...task, data: { ...task.data, date: '2026-12-20' } }] }));
assert.equal(dim(r, 'maintenance_forecast').state, 'FAIL');
r = await M.deriveLiveReadiness(base({ tasks: [{ ...task, data: { ...task.data, date: '2026-12-31' } }] }));
assert.equal(dim(r, 'maintenance_forecast').live, 'WARNING');
assert.equal(dim(r, 'maintenance_forecast').state, 'WARNING');
r = await M.deriveLiveReadiness(base({ tasks: [] }));
assert.equal(dim(r, 'maintenance_forecast').state, 'PENDING');
checks++;

// 10. lessor acceptance, custody, handover and financial states come from case records only when recorded
r = await M.deriveLiveReadiness(base({
  caseData: caseData({ lessorAcceptance: { state: 'accepted' }, custody: { state: 'transferred', transferredAt: '2027-01-02' }, handover: { state: 'completed', date: '2027-01-02' }, financial: { state: 'settled', outstanding: 0 }, exceptions: [{ state: 'closed' }] }),
}));
assert.equal(dim(r, 'lessor_review_acceptance').state, 'PASS');
assert.equal(dim(r, 'custody_transfer').state, 'PASS');
assert.equal(dim(r, 'physical_handover').state, 'PASS');
assert.equal(dim(r, 'financial_settlement').state, 'PASS');
assert.equal(dim(r, 'open_findings_exceptions').state, 'PASS');
assert.equal(r.overall, 'PENDING'); // unassessed manual dimensions keep overall PENDING

// 10b. complete recorded assessments plus clean live data produce overall PASS
const allPass = Object.fromEntries((await M.deriveLiveReadiness(base())).dimensions.map((d) => [d.key, { state: 'PASS' }]));
r = await M.deriveLiveReadiness(base({
  caseData: caseData({ dimensions: allPass, lessorAcceptance: { state: 'accepted' }, custody: { state: 'transferred' }, handover: { state: 'completed' }, financial: { state: 'settled', outstanding: 0 } }),
}));
assert.equal(r.overall, 'PASS');
r = await M.deriveLiveReadiness(base({
  compliance: [{ id: 'c1', kind: 'ad_compliance', data: { directiveId: 'd1', aircraftId: 'ac1', status: 'in_progress', dueDate: '2026-06-01' } }],
  caseData: caseData({ dimensions: allPass, lessorAcceptance: { state: 'accepted' }, custody: { state: 'transferred' }, handover: { state: 'completed' }, financial: { state: 'settled', outstanding: 0 } }),
}));
assert.equal(r.overall, 'FAIL'); // clean recorded PASS cannot hide an overdue AD
checks++;

// 11. conditional acceptance warns; rejected acceptance fails; disputed or outstanding money is not PASS
r = await M.deriveLiveReadiness(base({ caseData: caseData({ lessorAcceptance: { state: 'conditionally_accepted', conditions: [{ resolved: false }] } }) }));
assert.equal(dim(r, 'lessor_review_acceptance').live, 'WARNING');
assert.match(dim(r, 'lessor_review_acceptance').detail, /1 condition/);
r = await M.deriveLiveReadiness(base({ caseData: caseData({ lessorAcceptance: { state: 'rejected' } }) }));
assert.equal(dim(r, 'lessor_review_acceptance').state, 'FAIL');
r = await M.deriveLiveReadiness(base({ caseData: caseData({ financial: { state: 'disputed', outstanding: 500 } }) }));
assert.equal(dim(r, 'financial_settlement').live, 'WARNING');
r = await M.deriveLiveReadiness(base({ caseData: caseData({ financial: { state: 'reconciled', outstanding: 500 }, dimensions: { financial_settlement: { state: 'PASS' } } }) }));
assert.equal(dim(r, 'financial_settlement').state, 'WARNING');
checks++;

// 12. a recorded manual assessment can fill a live PENDING dimension but stays clearly recorded, not live PASS
r = await M.deriveLiveReadiness(base({ caseData: caseData({ dimensions: { records_completeness: { state: 'PASS' } } }) }));
assert.equal(dim(r, 'records_completeness').state, 'PASS');
assert.equal(dim(r, 'records_completeness').live, 'PENDING');
assert.equal(dim(r, 'records_completeness').derived, true);
assert.equal(dim(r, 'records_completeness').basis, 'recorded_assessment');
checks++;

// 13. open exceptions warn and block nothing into PASS
r = await M.deriveLiveReadiness(base({ caseData: caseData({ exceptions: [{ state: 'open' }] }) }));
assert.equal(dim(r, 'open_findings_exceptions').live, 'WARNING');
r = await M.deriveLiveReadiness(base({ caseData: caseData({ exceptions: [{ state: 'open' }], dimensions: { open_findings_exceptions: { state: 'PASS' } } }) }));
assert.equal(dim(r, 'open_findings_exceptions').state, 'WARNING'); // recorded PASS cannot hide an open exception
checks++;

// 14. all 18 dimensions present in every result
assert.deepEqual(r.dimensions.map((d) => d.key).sort(), [
  'aircraft_technical_condition', 'component_status', 'contractual_compliance', 'custody_transfer', 'digital_data_handover',
  'engine_apu_condition', 'evidence_verification', 'financial_settlement', 'landing_gear_llp', 'lessor_review_acceptance',
  'maintenance_forecast', 'open_findings_exceptions', 'physical_handover', 'physical_inspection', 'records_completeness',
  'regulatory_compliance', 'regulatory_transition', 'reserve_reconciliation',
]);
checks++;

console.log(`${checks} redelivery-readiness checks passed.`);
