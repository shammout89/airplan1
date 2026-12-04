import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/return-package.ts'],
  outfile: '.sites-runtime/return-package.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
const M = await import('../.sites-runtime/return-package.mjs');
let checks = 0;

const aircraft = { id: 'ac1', kind: 'aircraft', data: { name: 'SYN-A', model: 'A320', msn: '1234', hours: 1000, cycles: 500 } };
const directives = [
  { id: 'd1', kind: 'ad_directive', state: 'active', code: 'AD-1', data: { applicableModels: ['A320'], deadline: '2026-01-01' } },
  { id: 'd2', kind: 'ad_directive', state: 'active', code: 'AD-2', data: { applicableModels: ['A320'] } },
  { id: 'd3', kind: 'ad_directive', state: 'active', code: 'AD-3', data: { applicableModels: ['B737'] } },
];
const compliance = [
  { id: 'c1', kind: 'ad_compliance', data: { directiveId: 'd1', aircraftId: 'ac1', status: 'in_progress', dueDate: '2026-01-01' } },
  { id: 'c2', kind: 'ad_compliance', data: { directiveId: 'd2', aircraftId: 'ac1', status: 'compliant', complianceDate: '2026-06-01' } },
];
const components = [
  { id: 'p1', kind: 'component', data: { name: 'Pump', partNumber: 'PN1', serialNumber: 'SN1', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 150, totalCycles: 10, limitHours: 100, limitCycles: null, installation: { aircraftId: 'ac1', position: 'ENG-1' } } },
  { id: 'p2', kind: 'component', data: { name: 'Valve', partNumber: 'PN2', serialNumber: 'SN2', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 150, totalCycles: 10, limitHours: 500, limitCycles: null, installation: { aircraftId: 'ac1', position: 'WING' } } },
  { id: 'p3', kind: 'component', data: { name: 'Other', partNumber: 'PN3', serialNumber: 'SN3', category: 'ROTABLE', condition: 'serviceable', counterMode: 'independent', totalHours: 150, totalCycles: 10, limitHours: 50, limitCycles: null, installation: { aircraftId: 'ac2', position: 'ENG' } } },
];
const leaseContracts = [{
  id: 'lc1', kind: 'lease_contract', state: 'approved', data: {
    aircraftId: 'ac1', accrualStart: '2026-01-01', redeliveryDate: '2027-01-01',
    plannedUtilization: { hoursPerDay: 2, cyclesPerDay: 1 },
    reserves: [{ code: 'MR1', basis: 'flight_hour', rate: 10, cap: 0, openingBalance: 0 }],
    returnLimits: { hours: '', cycles: '' }, settlementCycle: 'monthly', returnNoticeDays: 90,
  },
}];
const documents = [
  { id: 'doc1', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'aircraft', id: 'ac1' }] } },
  { id: 'doc2', kind: 'document', state: 'approved', data: { activeLinks: [{ type: 'aircraft', id: 'ac2' }] } },
];
const versions = [
  { id: 'v1', document_id: 'doc1', published: '2026-11-01T00:00:00.000Z', file_name: 'a.pdf', revision: 'A', digest: 'ab'.repeat(32) },
  { id: 'v2', document_id: 'doc1', published: null, file_name: 'b.pdf', revision: 'B', digest: 'cd'.repeat(32) },
  { id: 'v3', document_id: 'doc2', published: '2026-11-01T00:00:00.000Z', file_name: 'c.pdf', revision: 'A', digest: 'ef'.repeat(32) },
];
const flights = [{ aircraft_id: 'ac1', data: { departure: '2026-06-01T10:00:00.000Z', durationMinutes: 120, cycles: 1 } }];

const generatedAt = '2026-12-04T00:00:00.000Z';
const pkg = await M.buildReturnPackage({ aircraft, directives, compliance, components, leaseContracts, documents, versions, flights, generatedAt });

// 1. package identity and digest
assert.equal(pkg.format, 'AeroPlan-return-package-v1');
assert.equal(pkg.aircraftId, 'ac1');
assert.equal(pkg.generatedAt, generatedAt);
assert.match(pkg.digest, /^[0-9a-f]{64}$/);
checks++;

// 2. AD totals: only applicable directives, overdue through due date
assert.equal(pkg.totals.adApplicable, 2);
assert.equal(pkg.totals.adCompliant, 1);
assert.equal(pkg.totals.adOverdue, 1);
checks++;

// 3. components: only installed on this aircraft, expired flagged
assert.equal(pkg.totals.components, 2);
assert.equal(pkg.totals.componentsExpired, 1);
checks++;

// 4. reserve accrual from recorded flight hours
assert.equal(pkg.leaseContractId, 'lc1');
assert.equal(pkg.totals.reserveAccrued, 20);
checks++;

// 5. only published evidence linked to this aircraft
assert.equal(pkg.totals.evidencePublished, 1);
assert.equal(pkg.sections.find(s => s.kind === 'evidence').items[0].id, 'v1');
checks++;

// 6. sections present with assumptions
assert.deepEqual(pkg.sections.map(s => s.kind), ['ad_compliance', 'components', 'maintenance_reserve', 'evidence']);
assert.ok(pkg.assumptions.length >= 3);
checks++;

// 7. verify unsigned package against its digest
const ok = await M.verifyReturnPackage(pkg);
assert.equal(ok.valid, true, JSON.stringify(ok.problems));
checks++;

// 8. tampered package fails digest verification
const tampered = { ...pkg, totals: { ...pkg.totals, adOverdue: 0 } };
const bad = await M.verifyReturnPackage(tampered);
assert.equal(bad.valid, false);
checks++;

// 9. sign and verify with the audit key
const key = new Uint8Array(32).fill(7);
const signedPkg = await M.signReturnPackage(pkg, 'approver', key);
assert.equal(signedPkg.signature.signer, 'approver');
assert.ok(signedPkg.signature.keyId);
const sv = await M.verifyReturnPackage(signedPkg, key);
assert.equal(sv.valid, true, JSON.stringify(sv.problems));
checks++;

// 10. wrong key fails
const wrong = new Uint8Array(32).fill(1);
const wv = await M.verifyReturnPackage(signedPkg, wrong);
assert.equal(wv.valid, false);
checks++;

// 11. unsigned package rejected when a key is supplied
const uv = await M.verifyReturnPackage(pkg, key);
assert.equal(uv.valid, false);
checks++;

// 12. invalid key length rejected at signing
let threw = false;
try { await M.signReturnPackage(pkg, 'approver', new Uint8Array(16)); } catch { threw = true; }
assert.ok(threw);
checks++;

// 13. missing aircraft rejected
let missing = false;
try { await M.buildReturnPackage({ aircraft: { data: { name: 'x' } }, generatedAt }); } catch { missing = true; }
assert.ok(missing);
checks++;

console.log(`${checks} return-package checks passed.`);
