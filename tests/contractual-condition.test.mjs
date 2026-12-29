import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/contractual-condition.ts'],
  outfile: '.sites-runtime/contractual-condition.mjs',
  bundle: true, platform: 'node', format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const M = await import('../.sites-runtime/contractual-condition.mjs');
let checks = 0;

const aircraft = { id: 'ac1', kind: 'aircraft', data: { name: 'SYN-A', profileStatus: 'verified', msn: '1234' } };
const contract = { id: 'lc1', kind: 'lease_contract', state: 'approved', etag: 'etag-lc1', code: 'LC1', data: { aircraftId: 'ac1', reference: 'LEASE-2026-0001', lessor: 'Test Lessor', accrualStart: '2026-01-01', redeliveryDate: '2027-01-01' } };
const draftContract = { id: 'lc2', kind: 'lease_contract', state: 'draft', etag: 'etag-lc2', code: 'LC2', data: { aircraftId: 'ac1', reference: 'LEASE-DRAFT', lessor: 'Test Lessor', accrualStart: '2026-01-01', redeliveryDate: '2027-01-01' } };
const ctx = { records: [aircraft], items: [contract, draftContract] };

const raw = {
  contractId: 'lc1',
  code: 'C-01',
  clause: '9.2',
  title: 'C-Check completion',
  description: 'C-Check valid at redelivery',
  category: 'technical',
  comparator: 'lte',
  threshold: 0,
  unit: 'count',
  evidenceRequired: true,
  waived: false,
  waiverReason: '',
};

const created = M.normalizeContractualCondition(raw, null, ctx);
assert.equal(created.data.contractId, 'lc1');
assert.equal(created.data.aircraftId, 'ac1');
assert.equal(created.data.code, 'C-01');
assert.equal(created.data.comparator, 'lte');
assert.equal(created.data.unit, 'count');
assert.ok(created.checks.some((c) => c.id === 'lc1' && c.table === 'extension_items'));
assert.ok(created.checks.some((c) => c.id === 'ac1' && c.table === 'records'));
checks++;

assert.throws(() => M.normalizeContractualCondition({ ...raw, contractId: 'lc2' }, null, ctx), /معتمد/);
assert.throws(() => M.normalizeContractualCondition({ ...raw, contractId: 'missing' }, null, ctx), /مرجع غير موجود/);
assert.throws(() => M.normalizeContractualCondition({ ...raw, code: 'C-01' }, null, { records: [aircraft], items: [contract, { id: 'cond-old', kind: 'contractual_condition', state: 'approved', etag: 'e', data: { contractId: 'lc1', code: 'C-01' } }] }), /مسجل بالفعل/);
checks++;

// waived requires reason and published evidence
assert.throws(() => M.normalizeContractualCondition({ ...raw, code: 'C-02', waived: true, waiverReason: '', evidenceVersionIds: ['v1'] }, null, ctx), /سبب الإعفاء/);
assert.throws(() => M.normalizeContractualCondition({ ...raw, code: 'C-03', waived: true, waiverReason: 'accepted risk', evidenceVersionIds: [] }, null, ctx), /الإعفاء يتطلب/);
const waived = M.normalizeContractualCondition({ ...raw, code: 'C-04', waived: true, waiverReason: 'Accepted risk with lessor consent', evidenceVersionIds: ['v1'] }, null, ctx);
assert.equal(waived.data.waived, true);
checks++;

// supersedes must reference an existing condition of the same contract
assert.throws(() => M.normalizeContractualCondition({ ...raw, code: 'C-05', supersedesId: 'missing' }, null, ctx), /غير موجود/);
checks++;

// matrix summary
const matrix = M.contractualConditionsMatrix([
  { id: 'c1', kind: 'contractual_condition', state: 'approved', code: 'CC1', data: { code: 'CC1', clause: '1', waived: false } },
  { id: 'c2', kind: 'contractual_condition', state: 'approved', code: 'CC2', data: { code: 'CC2', clause: '2', waived: true, waiverReason: 'risk' } },
  { id: 'c3', kind: 'contractual_condition', state: 'draft', code: 'CC3', data: { code: 'CC3', clause: '3', waived: false } },
  { id: 'c4', kind: 'contractual_condition', state: 'rejected', code: 'CC4', data: { code: 'CC4', clause: '4', waived: false } },
]);
assert.equal(matrix.summary.total, 4);
assert.equal(matrix.summary.compliant, 1);
assert.equal(matrix.summary.waived, 1);
assert.equal(matrix.summary.failed, 1);
checks++;

// validation
M.validateContractualConditionData(created.data);
assert.throws(() => M.validateContractualConditionData({ ...created.data, category: 'nope' }), /فئة شرط/);
assert.throws(() => M.validateContractualConditionData({ ...created.data, comparator: 'nope' }), /مقارنة شرط/);
assert.throws(() => M.validateContractualConditionData({ ...created.data, unit: 'nope' }), /وحدة شرط/);
checks++;

// range validation
const rangeRaw = { ...raw, code: 'C-06', comparator: 'range', threshold: 10, thresholdMax: 5, unit: 'count' };
assert.throws(() => M.normalizeContractualCondition(rangeRaw, null, ctx), /الحد الأعلى/);
checks++;

console.log(checks + ' contractual-condition checks passed.');
