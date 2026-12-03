import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/airworthiness-bundle.ts'],
  outfile: '.sites-runtime/ab.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
});

const M = await import('../.sites-runtime/ab.mjs');
let checks = 0;
const eq = (a, b) => { assert.deepEqual(a, b); checks++; };

const plane = { id: 'P1', kind: 'aircraft', state: 'active', data: { name: 'DEMO-001', manufacturer: 'Boeing', model: '737', hours: 121.5, cycles: 46 } };
const tasks = [
  { id: 't1', kind: 'task', state: 'open', data: { aircraftId: 'P1', name: 'CHK-A', date: '2026-03-01', hours: 200, cycles: 80 } },
  { id: 't2', kind: 'task', state: 'open', data: { aircraftId: 'P2', name: 'OTHER', date: '2026-03-01', hours: 200, cycles: 80 } },
];
const certs = [
  { id: 'c1', kind: 'aircraft_certificate', state: 'active', data: { aircraftId: 'P1', certificateType: 'CofA', certificateNumber: '123', expiryDate: '2027-01-01', issuingAuthority: 'GACA' } },
];
const directives = [
  { id: 'd1', kind: 'ad_directive', code: 'AD-2024-01', state: 'active', data: { title: 'Wing inspection' } },
];
const compliance = [
  { id: 'x1', kind: 'ad_compliance', state: 'completed', data: { aircraftId: 'P1', directiveId: 'd1', status: 'compliant', completedAt: '2026-02-01' } },
];

const b = await M.buildAirworthinessBundle({ aircraft: plane, tasks, certificates: certs, directives, compliance, generatedAt: '2026-02-10T00:00:00.000Z' });
assert.equal(b.aircraftId, 'P1');
assert.equal(b.counts.tasks, 1); // only P1 task
assert.equal(b.counts.certificates, 1);
assert.equal(b.counts.compliance, 1);
assert.equal(b.sections.find(s => s.kind === 'task').count, 1);
assert.ok(typeof b.digest === 'string' && b.digest.length === 64);
checks++;

// verify passes
const v = await M.verifyAirworthinessBundle(b);
assert.equal(v.valid, true);
assert.deepEqual(v.problems, []);
checks++;

// tamper -> invalid
const tampered = { ...b, counts: { ...b.counts, tasks: 999 } };
const v2 = await M.verifyAirworthinessBundle(tampered);
assert.equal(v2.valid, false);
assert.ok(v2.problems.length > 0);
checks++;

// empty aircraft still builds
const b2 = await M.buildAirworthinessBundle({ aircraft: plane, generatedAt: '2026-02-10T00:00:00.000Z' });
assert.equal(b2.counts.tasks, 0);
assert.equal(b2.counts.certificates, 0);
checks++;

console.log(`${checks} airworthiness-bundle checks passed.`);
