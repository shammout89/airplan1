import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime/import-tests', { recursive: true });
await build({
  entryPoints: ['lib/importing.ts'],
  outdir: '.sites-runtime/import-tests',
  bundle: true,
  platform: 'node',
  format: 'esm',
  outExtension: { '.js': '.mjs' },
});
const { prepareImport } = await import('../.sites-runtime/import-tests/importing.mjs');

let checks = 0;
const eq = (a, b, label) => {
  assert.deepEqual(a, b, label);
  checks++;
};
const ok = (v, label) => {
  assert.ok(v, label);
  checks++;
};

// A planning-ready aircraft: the task rules refuse anything else by design.
const verified = {
  name: 'A6-ABC',
  msn: '1234',
  manufacturer: 'Airbus',
  model: 'A320-214',
  registrationCountry: 'AE',
  counterSource: 'Tech log',
  hours: 21500,
  cycles: 9800,
  counterAsOf: '2026-11-01T00:00:00.000Z',
  counterSnapshot: { hours: 21500, cycles: 9800, asOf: '2026-11-01T00:00:00.000Z', reference: 'Tech log' },
  profileVersion: 'aircraft-card-v1',
  profileStatus: 'verified',
  profileVerifiedBy: 'synthetic',
  profileVerifiedEmail: 'test@example.test',
  profileVerifiedAt: '2026-11-01T00:00:00.000Z',
  fleetStatus: 'in_service',
  operator: 'Old Air',
  type: 'A320',
};
const plane = { id: 'p1', kind: 'aircraft', data: verified };
const existing = [plane];
const planning = [{ id: 'c1', code: 'D23000000-1|MLG-8891', data: { partNumber: 'D23000000-1', serialNumber: 'MLG-8891' } }];
const directives = [{ id: 'd1', code: '2026-0123', data: { directiveNumber: '2026-0123' } }];

// 1. Aircraft unchanged → skipped, no writes.
let r = prepareImport('aircraft', [{ name: 'A6-ABC', msn: '1234', model: 'A320-214', operator: 'Old Air', fleetStatus: 'in_service' }], existing, [], undefined, {});
eq(r.valid, true, 'aircraft valid');
eq(r.summary, { create: 0, update: 0, skip: 1 }, 'unchanged aircraft skipped');
eq(r.prepared[0].reason.includes('لا تغييرات'), true, 'skip reason');

// 2. Aircraft descriptive change → update diff names the field.
r = prepareImport('aircraft', [{ name: 'A6-ABC', msn: '1234', model: 'A320-214', operator: 'New Air', fleetStatus: 'in_service' }], existing, [], undefined, {});
eq(r.summary, { create: 0, update: 1, skip: 0 }, 'aircraft update detected');
eq(r.prepared[0].id, 'p1', 'update targets the existing record');
eq(r.prepared[0].changes, [{ field: 'operator', from: 'Old Air', to: 'New Air' }], 'aircraft diff fields');

// 3. Duplicate identity inside one file is refused.
r = prepareImport('aircraft', [
  { name: 'A6-XYZ', msn: '5555', model: 'A320-214', fleetStatus: 'in_service' },
  { name: 'A6-XYZ', msn: '5555', model: 'A320-214', fleetStatus: 'in_service' },
], existing, [], undefined, {});
eq(r.valid, false, 'duplicate identity invalid');
eq(r.errors[0].row, 3, 'duplicate error row number');

// 4. Tasks keep the planning gate: an aircraft that is not verified refuses the row.
r = prepareImport('task', [{ name: 'A-check', aircraft: 'A6-ABC', reference: 'T-1', date: '2026-12-20' }], existing, [], undefined, {});
eq(r.valid, false, 'task refused for a non-planning-ready aircraft');
ok(r.errors[0].error.length > 5, 'task gate explains the block');

// 5. Component create, then duplicate becomes a skip (not an error).
r = prepareImport('component', [{ name: 'Main gear', partNumber: 'D2-1', serialNumber: 'SN-1', category: 'ROTABLE', condition: 'serviceable', reference: 'SV-1', totalHours: 10, totalCycles: 5 }], existing, [], undefined, { planning: [] });
eq(r.summary.create, 1, 'component created');
eq(r.prepared[0].code, 'D2-1|SN-1', 'component code');
r = prepareImport('component', [{ name: 'Main gear', partNumber: 'D23000000-1', serialNumber: 'MLG-8891', category: 'ROTABLE', condition: 'serviceable', reference: 'SV-1' }], existing, [], undefined, { planning });
eq(r.summary, { create: 0, update: 0, skip: 1 }, 'existing component skipped');
r = prepareImport('component', [{ name: 'Main gear', partNumber: 'D2-2', serialNumber: 'SN-2', category: 'BOGUS', condition: 'serviceable', reference: 'SV-1' }], existing, [], undefined, { planning: [] });
eq(r.valid, false, 'invalid component category refused');

// 6. Directive: comma list of models is normalized, existing number skipped, missing source refused.
r = prepareImport('directive', [{ directiveNumber: '2026-99', issueDate: '2026-05-01', subject: 'Nose gear inspection', complianceMethod: 'Inspect and record', sourceReference: 'EASA AD 2026-99', applicableModels: 'A320, B737-800' }], existing, [], undefined, { directives: [] });
eq(r.summary.create, 1, 'directive created');
eq(r.prepared[0].data.applicableModels, ['A320', 'B737-800'], 'directive models parsed');
eq(r.prepared[0].data.directiveType, 'ad', 'directive type default');
r = prepareImport('directive', [{ directiveNumber: '2026-0123', issueDate: '2026-05-01', subject: 'Nose gear inspection', complianceMethod: 'Inspect and record', sourceReference: 'EASA AD 2026-0123' }], existing, [], undefined, { directives });
eq(r.summary, { create: 0, update: 0, skip: 1 }, 'existing directive skipped');
r = prepareImport('directive', [{ directiveNumber: '2026-100', issueDate: '2026-05-01', subject: 'Gear inspection', complianceMethod: 'Inspect and record' }], existing, [], undefined, { directives: [] });
eq(r.valid, false, 'directive without source refused');

// 7. Shape of the report is stable for the screen.
r = prepareImport('stock', [{ code: 'STK-9', name: 'Brake', partNumber: 'P1', warehouse: 'MAIN' }], existing, [], undefined, {});
ok(Array.isArray(r.prepared) && Array.isArray(r.errors), 'report shape');
eq(r.prepared[0].op, 'create', 'stock op');
r = prepareImport('stock', [{ code: 'STK-9', name: 'Brake', partNumber: 'P1', warehouse: 'MAIN' }], existing, [{ code: 'STK-9' }], undefined, {});
eq(r.valid, false, 'duplicate stock code refused');

console.log(`import diff checks: ${checks}`);
