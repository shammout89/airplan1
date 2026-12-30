import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/redelivery-case.ts'],
  outfile: '.sites-runtime/transition-case-phase1.mjs',
  bundle: true, platform: 'node', format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const M = await import('../.sites-runtime/transition-case-phase1.mjs');
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

const aircraft = { id: 'ac1', kind: 'aircraft', data: { name: 'SYN-A', profileStatus: 'verified', msn: '1234', model: 'SYN', owner: 'Owner A', operator: 'Operator A', authority: 'CAA', registrationCountry: 'X' } };
const aircraftNoParties = { id: 'ac2', kind: 'aircraft', data: { name: 'SYN-B', profileStatus: 'verified', msn: '9999', model: 'SYN' } };
const contract = { id: 'lc1', kind: 'lease_contract', state: 'approved', etag: 'etag-lc1', data: { aircraftId: 'ac1', reference: 'LEASE-1', lessor: 'Test Lessor', accrualStart: '2026-01-01', redeliveryDate: '2027-01-01' } };
const draftContract = { id: 'lc2', kind: 'lease_contract', state: 'draft', etag: 'etag-lc2', data: { ...contract.data, reference: 'LEASE-DRAFT' } };
const baseCtx = { records: [aircraft, aircraftNoParties], items: [contract, draftContract] };
const at = '2026-12-30T08:00:00.000Z';
const base = { aircraftId: 'ac1', effectiveRedeliveryDate: '2027-01-01', caseManager: 'Omar' };

// 1. Lease redelivery keeps the approved lease contract prerequisite and maps to lease_redelivery
const lease = M.normalizeRedeliveryCase({ ...base, contractId: 'lc1', caseType: 'end_of_lease', lessee: 'Operator A' }, null, baseCtx).data;
eq(lease.transitionType, 'lease_redelivery');
eq(lease.caseType, 'end_of_lease');
eq(lease.contractId, 'lc1');
eq(lease.schemaVersion, 2);
eq(lease.aircraftSnapshot.registration, 'SYN-A');
eq(lease.aircraftSnapshot.owner, 'Owner A');
ok(lease.parties.some(p => p.role === 'lessor' && p.organization === 'Test Lessor'));
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'lease_redelivery', caseType: 'end_of_lease' }, null, baseCtx), /يتطلب عقد إيجار/);
assert.throws(() => M.normalizeRedeliveryCase({ ...base, contractId: 'lc2', caseType: 'end_of_lease' }, null, baseCtx), /معتمد/);
checks++;

// 2. Ownership transfer does not require a lease contract
const ownership = M.normalizeRedeliveryCase({
  ...base, transitionType: 'ownership_transfer',
  parties: [{ role: 'receiving_owner', organization: 'New Owner' }],
}, null, baseCtx).data;
eq(ownership.transitionType, 'ownership_transfer');
eq(ownership.caseType, 'aircraft_transfer');
eq(ownership.contractId, '');
ok(ownership.parties.some(p => p.role === 'owner' && p.organization === 'Owner A'));
ok(ownership.parties.some(p => p.role === 'receiving_owner' && p.organization === 'New Owner'));
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'ownership_transfer', parties: [] }, null, baseCtx), /المالك المستلم/);
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'ownership_transfer', caseType: 'end_of_lease', parties: [{ role: 'receiving_owner', organization: 'New Owner' }] }, null, baseCtx), /لا يطابق/);
checks++;

// ownership transfer with no owner on the aircraft card requires an explicit current owner party
assert.throws(() => M.normalizeRedeliveryCase({ ...base, aircraftId: 'ac2', transitionType: 'ownership_transfer', parties: [{ role: 'receiving_owner', organization: 'New Owner' }] }, null, baseCtx), /المالك الحالي/);
const ownershipAc2 = M.normalizeRedeliveryCase({ ...base, aircraftId: 'ac2', transitionType: 'ownership_transfer', parties: [{ role: 'owner', organization: 'Owner B' }, { role: 'receiving_owner', organization: 'New Owner B' }] }, null, baseCtx).data;
eq(ownershipAc2.transitionType, 'ownership_transfer');
checks++;

// 3. Operator transition does not require a lease; requires current and receiving operator
const operator = M.normalizeRedeliveryCase({
  ...base, transitionType: 'operator_transition',
  parties: [{ role: 'receiving_operator', organization: 'New Operator' }],
}, null, baseCtx).data;
eq(operator.transitionType, 'operator_transition');
eq(operator.caseType, 'lessee_change');
eq(operator.contractId, '');
ok(operator.parties.some(p => p.role === 'operator' && p.organization === 'Operator A'));
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'operator_transition', parties: [] }, null, baseCtx), /المشغّل المستلم/);
checks++;

// 4. Lessor/lessee transition validates the leasing arrangement and lessee party
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'lessor_lessee_transition', lessee: 'New Lessee' }, null, baseCtx), /يتطلب عقد إيجار/);
const lessorLessee = M.normalizeRedeliveryCase({ ...base, transitionType: 'lessor_lessee_transition', contractId: 'lc1', caseType: 'lessor_change', lessee: 'New Lessee' }, null, baseCtx).data;
eq(lessorLessee.transitionType, 'lessor_lessee_transition');
eq(lessorLessee.caseType, 'lessor_change');
eq(lessorLessee.contractId, 'lc1');
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'lessor_lessee_transition', contractId: 'lc1' }, null, baseCtx), /المستأجر/);
checks++;

// 5. Other contractual transition requires a documented scope and never a lease
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'other_contractual_transition' }, null, baseCtx), /نطاقًا تعاقديًا/);
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'other_contractual_transition', contractScope: [{ kind: 'invalid', reference: 'AGR-1' }] }, null, baseCtx), /نطاق العقد/);
const other = M.normalizeRedeliveryCase({
  ...base, transitionType: 'other_contractual_transition',
  contractScope: [{ kind: 'transition_agreement', reference: 'AGR-1', description: 'Management transfer' }],
  parties: [{ role: 'other', organization: 'Counterparty A' }],
}, null, baseCtx).data;
eq(other.transitionType, 'other_contractual_transition');
eq(other.caseType, 'other');
eq(other.contractId, '');
eq(other.contractScope[0].reference, 'AGR-1');
checks++;

// 6. Legacy aircraft_transfer needs explicit confirmation at first edit; other legacy values map deterministically
assert.throws(() => M.normalizeRedeliveryCase({ ...base, caseType: 'aircraft_transfer' }, null, baseCtx), /حدد نوع الانتقال/);
const legacyRow = { id: 'legacy-1', kind: 'redelivery_case', state: 'draft', data: { aircraftId: 'ac1', contractId: '', caseType: 'aircraft_transfer', effectiveRedeliveryDate: '2027-01-01', stage: 'case_initiated' } };
assert.throws(() => M.normalizeRedeliveryCase({ ...base, caseType: 'aircraft_transfer' }, legacyRow, baseCtx), /لحالة النقل الجوي القديمة/);
const confirmedLegacy = M.normalizeRedeliveryCase({
  ...base, caseType: 'aircraft_transfer', transitionType: 'ownership_transfer',
  parties: [{ role: 'receiving_owner', organization: 'New Owner' }],
}, legacyRow, baseCtx).data;
eq(confirmedLegacy.transitionType, 'ownership_transfer');
eq(confirmedLegacy.caseType, 'aircraft_transfer');
const legacyEdit = M.normalizeRedeliveryCase({ ...base, contractId: 'lc1', caseType: 'end_of_lease' }, { id: 'case1', kind: 'redelivery_case', state: 'draft', data: lease }, baseCtx).data;
eq(legacyEdit.transitionType, 'lease_redelivery');
checks++;

// 7. Active transition conflict: another active case for the same aircraft is refused unless related with justification
const activeOwnership = { id: 'case-active', kind: 'redelivery_case', state: 'approved', data: { ...ownership, stage: 'redelivery_planning' } };
const conflictCtx = { ...baseCtx, items: [...baseCtx.items, activeOwnership] };
assert.throws(() => M.normalizeRedeliveryCase({ ...base, transitionType: 'operator_transition', parties: [{ role: 'receiving_operator', organization: 'New Operator' }] }, null, conflictCtx), /حالة انتقال نشطة أخرى/);
const linked = M.normalizeRedeliveryCase({
  ...base, transitionType: 'operator_transition', parties: [{ role: 'receiving_operator', organization: 'New Operator' }],
  relatedCaseId: 'case-active', concurrentJustification: 'Parallel sale and operator transition',
}, null, conflictCtx).data;
eq(linked.relatedCaseIds, ['case-active']);
eq(linked.concurrentJustification, 'Parallel sale and operator transition');
const closedCtx = { ...baseCtx, items: [...baseCtx.items, { id: 'case-closed', kind: 'redelivery_case', state: 'approved', data: { ...ownership, stage: 'closed' } }] };
const afterClosed = M.normalizeRedeliveryCase({ ...base, transitionType: 'operator_transition', parties: [{ role: 'receiving_operator', organization: 'New Operator' }] }, null, closedCtx).data;
eq(afterClosed.relatedCaseIds, []);
checks++;

// 8. Aircraft remains frozen after creation
assert.throws(() => M.normalizeRedeliveryCase({ ...base, aircraftId: 'ac2', transitionType: 'ownership_transfer', parties: [{ role: 'owner', organization: 'Owner B' }, { role: 'receiving_owner', organization: 'New Owner' }] }, { id: 'case-1', kind: 'redelivery_case', state: 'draft', data: ownership }, baseCtx), /ثابتتان/);
checks++;

// 9. Stored data validation for new shape and legacy shape
assert.doesNotThrow(() => M.validateRedeliveryCaseData(ownership));
assert.doesNotThrow(() => M.validateRedeliveryCaseData(lease));
assert.doesNotThrow(() => M.validateRedeliveryCaseData({ ...ownership, transitionType: undefined }));
assert.throws(() => M.validateRedeliveryCaseData({ ...ownership, transitionType: 'made_up' }), /نوع انتقال/);
assert.throws(() => M.validateRedeliveryCaseData({ ...ownership, parties: [{ role: 'made_up', organization: 'X' }] }), /دور طرف/);
assert.throws(() => M.validateRedeliveryCaseData({ ...ownership, contractScope: [{ kind: 'made_up', reference: 'X' }] }), /نطاق العقد/);
assert.throws(() => M.validateRedeliveryCaseData({ ...lease, contractId: '' }), /عقد الإيجار/);
checks++;

// 10. Summary exposes the transition type and flags legacy aircraft transfer
const ownedSummary = M.redeliveryCaseSummary({ id: 'c1', code: 'redelivery_case-c1', state: 'draft', etag: 'e', data: ownership });
eq(ownedSummary.transitionType, 'ownership_transfer');
eq(ownedSummary.legacyTransitionUnconfirmed, false);
ok(ownedSummary.parties.some(p => p.role === 'receiving_owner'));
const legacySummary = M.redeliveryCaseSummary({ id: 'c2', code: 'redelivery_case-c2', state: 'approved', etag: 'e', data: legacyRow.data });
eq(legacySummary.transitionType, 'legacy_unconfirmed');
eq(legacySummary.legacyTransitionUnconfirmed, true);
checks++;

console.log(`${checks} transition-case phase1 checks passed.`);
