import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/contract-amendment.ts'],
  outfile: '.sites-runtime/contract-amendment.mjs',
  bundle: true, platform: 'node', format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const M = await import('../.sites-runtime/contract-amendment.mjs');
let checks = 0;

const aircraft = { id: 'ac1', kind: 'aircraft', data: { name: 'SYN-A', profileStatus: 'verified', msn: '1234' } };
const contract = { id: 'lc1', kind: 'lease_contract', state: 'approved', etag: 'etag-lc1', code: 'LC1', data: { aircraftId: 'ac1', reference: 'LEASE-2026-0001', lessor: 'Test Lessor', accrualStart: '2026-01-01', redeliveryDate: '2027-01-01' } };
const draftContract = { id: 'lc2', kind: 'lease_contract', state: 'draft', etag: 'etag-lc2', code: 'LC2', data: { aircraftId: 'ac1', reference: 'LEASE-DRAFT', lessor: 'Test Lessor', accrualStart: '2026-01-01', redeliveryDate: '2027-01-01' } };
const ctx = { records: [aircraft], items: [contract, draftContract] };

const raw = {
  contractId: 'lc1',
  reference: 'AMD-001',
  amendmentType: 'amendment',
  effectiveDate: '2026-06-01',
  signedDate: '2026-05-15',
  title: 'Clause 8.2 update',
  summary: 'Update return condition wording',
  clauses: [{ clause: '8.2', version: 'v2', text: 'New clause text', previousText: 'Old clause text' }],
  notes: 'Approved by lessor',
};

const created = M.normalizeContractAmendment(raw, null, ctx);
assert.equal(created.data.contractId, 'lc1');
assert.equal(created.data.aircraftId, 'ac1');
assert.equal(created.data.contractReference, 'LEASE-2026-0001');
assert.equal(created.data.version, 1);
assert.equal(created.data.previousAmendmentId, null);
assert.equal(created.data.baseContractEtag, 'etag-lc1');
assert.equal(created.data.clauses.length, 1);
assert.equal(created.data.clauses[0].clause, '8.2');
assert.ok(created.checks.some((c) => c.id === 'lc1' && c.table === 'extension_items'));
assert.ok(created.checks.some((c) => c.id === 'ac1' && c.table === 'records'));
checks++;

assert.throws(() => M.normalizeContractAmendment({ ...raw, contractId: 'lc2' }, null, ctx), /معتمد/);
assert.throws(() => M.normalizeContractAmendment({ ...raw, contractId: 'missing' }, null, ctx), /مرجع غير موجود/);
assert.throws(() => M.normalizeContractAmendment({ ...raw, amendmentType: 'unknown' }, null, ctx), /نوع تعديل/);
assert.throws(() => M.normalizeContractAmendment({ ...raw, clauses: [] }, null, ctx), /بنود التعديل/);
checks++;

// duplicate reference is refused
const existing = { id: 'amd-old', kind: 'contract_amendment', state: 'approved', etag: 'etag-amd', data: { ...created.data, version: 1, reference: 'AMD-001' } };
const ctx2 = { records: [aircraft], items: [contract, existing] };
assert.throws(() => M.normalizeContractAmendment({ ...raw, reference: 'AMD-001' }, null, ctx2), /مسجل بالفعل/);
checks++;

// version increments and chain links the latest approved amendment
const amd2Raw = { ...raw, reference: 'AMD-002', effectiveDate: '2026-07-01', title: 'Second amendment' };
const created2 = M.normalizeContractAmendment(amd2Raw, null, ctx2);
assert.equal(created2.data.version, 2);
assert.equal(created2.data.previousAmendmentId, 'amd-old');
checks++;

// frozen contract/version after creation
assert.throws(() => M.normalizeContractAmendment({ ...raw, reference: 'AMD-X' }, { id: 'amd1', data: { ...created.data, contractId: 'other' } }, ctx), /ثابتان/);
checks++;

// timeline and current version
const timeline = M.contractAmendmentTimeline([existing, { id: 'amd2', kind: 'contract_amendment', state: 'approved', etag: 'e2', data: { ...created2.data, version: 2, effectiveDate: '2026-07-01' } }], '2026-06-15');
assert.equal(timeline.currentVersion, 1);
assert.equal(timeline.future.length, 1);
assert.equal(timeline.amendments.length, 2);
checks++;

// validation
M.validateContractAmendmentData(created.data);
assert.throws(() => M.validateContractAmendmentData({ ...created.data, version: 0 }), /نسخة تعديل/);
assert.throws(() => M.validateContractAmendmentData({ ...created.data, clauses: [] }), /بنود التعديل/);
checks++;

console.log(checks + ' contract-amendment checks passed.');
