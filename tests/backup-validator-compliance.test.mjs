import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: {
    contents: `export {backupTables,sealSnapshot,validateSnapshot} from './lib/backup-format';export {normalizeDirective,normalizeCompliance} from './lib/fleet-compliance';`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  outfile: '.sites-runtime/backup-validator-test.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
});
const { backupTables, sealSnapshot, validateSnapshot, normalizeDirective, normalizeCompliance } = await import(
  '../.sites-runtime/backup-validator-test.mjs'
);

let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };

const scope = 'synthetic-scope';
const now = '2026-01-01T00:00:00.000Z';
const emptyTables = () => Object.fromEntries(Object.keys(backupTables).map((k) => [k, []]));
const extensionRow = (id, kind, code, state, data) => ({
  id, workspace_id: scope, kind, code, state, data: JSON.stringify(data),
  etag: 'e-' + id, modified_by: 'admin', submitted_by: null, reviewed_by: null, approved_by: null,
  created: now, updated: now,
});
const tables = emptyTables();
tables.records = [{
  id: 'plane-1', owner: scope, kind: 'aircraft',
  data: JSON.stringify({ name: 'SYN-A', model: 'A320', hours: 1000, cycles: 500 }),
  updated: now,
}];
tables.planning_items = [{
  id: 'comp-1', workspace_id: scope, kind: 'component', code: 'COMP-1', state: 'approved',
  data: JSON.stringify({
    name: 'SYN COMP', partNumber: 'PN-1', serialNumber: 'SN-1', category: 'ROTABLE', condition: 'serviceable',
    totalHours: 100, totalCycles: 50,
    installation: { aircraftId: 'plane-1', position: 'ENG', aircraftHours: 1000, aircraftCycles: 500, at: now },
  }),
  etag: 'e-comp', modified_by: 'admin', submitted_by: null, reviewed_by: null, approved_by: null,
  created: now, updated: now,
}];

const directive = normalizeDirective({
  directiveNumber: 'AD-1', directiveType: 'ad', issueDate: '2026-01-01',
  subject: 'SYNTHETIC directive', complianceMethod: 'Inspection method', sourceReference: 'SRC-1',
}, { state: 'active' });
// Stored autoPlanned marker survives normalization when autoPlan is not requested.
const autoCompliance = normalizeCompliance(
  { status: 'pending', plannedDate: '2026-01-31', dueDate: '2026-01-31', autoPlanned: true },
  { state: 'draft' },
  { id: 'ad-1' },
  { id: 'plane-1' },
);
eq(autoCompliance.autoPlanned, true, 'normalizeCompliance keeps a stored autoPlanned marker');

tables.extension_items = [
  extensionRow('ad-1', 'ad_directive', 'AD-1', 'active', directive),
  extensionRow('ac-1', 'ad_compliance', 'ad-1|plane-1', 'draft', autoCompliance),
  extensionRow('cc-1', 'component_compliance', 'ad-1|comp-1', 'draft', {
    directiveId: 'ad-1', componentId: 'comp-1', status: 'pending',
    plannedDate: '2026-01-31', dueDate: '2026-01-31', autoPlanned: true,
  }),
  extensionRow('lpt-1', 'lessor_portal_token', 'lpt-1', 'active', {
    aircraftId: 'plane-1', tokenHash: 'a'.repeat(64), label: 'SYN portal',
    expiresAt: null, createdBy: 'admin', created: now,
  }),
  extensionRow('adh-1', 'ad_compliance_history', 'adh-1', 'active', {
    complianceId: 'ac-1', directiveId: 'ad-1', aircraftId: 'plane-1', changeReason: 'manual',
  }),
  extensionRow('cch-1', 'component_compliance_history', 'cch-1', 'active', {
    complianceId: 'cc-1', directiveId: 'ad-1', componentId: 'comp-1', changeReason: 'manual',
  }),
];

const sealed = await sealSnapshot(scope, tables, now, []);
const result = await validateSnapshot(sealed, scope);
eq(result.valid, true, 'new extension kinds and autoPlanned compliance pass validation');

const resealWith = async (mutate) => {
  const copy = structuredClone(tables);
  mutate(copy.extension_items);
  return sealSnapshot(scope, copy, now, []);
};
const rejects = async (mutate, pattern, label) => {
  const snap = await resealWith(mutate);
  await assert.rejects(() => validateSnapshot(snap, scope), pattern, label);
  checks++;
};

await rejects(
  (items) => {
    const row = items.find((x) => x.kind === 'lessor_portal_token');
    const data = JSON.parse(row.data);
    data.tokenHash = 'not-a-hash';
    row.data = JSON.stringify(data);
  },
  /رمز بوابة المؤجر غير صالح/,
  'invalid lessor portal token hash rejected',
);
await rejects(
  (items) => {
    const row = items.find((x) => x.kind === 'component_compliance');
    const data = JSON.parse(row.data);
    delete data.directiveId;
    row.data = JSON.stringify(data);
  },
  /مرجع مفقود/,
  'component compliance with missing directive rejected',
);
await rejects(
  (items) => {
    const row = items.find((x) => x.kind === 'ad_compliance_history');
    const data = JSON.parse(row.data);
    delete data.complianceId;
    row.data = JSON.stringify(data);
  },
  /سجل تاريخ امتثال غير صالح/,
  'compliance history without complianceId rejected',
);
await rejects(
  (items) => {
    const row = items.find((x) => x.kind === 'component_compliance_history');
    const data = JSON.parse(row.data);
    data.componentId = 'missing-component';
    row.data = JSON.stringify(data);
  },
  /مرجع مفقود/,
  'component compliance history with missing component rejected',
);
await rejects(
  (items) => {
    const row = items.find((x) => x.kind === 'ad_compliance');
    const data = JSON.parse(row.data);
    data.autoPlanned = false;
    row.data = JSON.stringify(data);
  },
  /بيانات امتثال توجيه غير صحيحة/,
  'tampered autoPlanned marker rejected',
);

console.log(`${checks} backup validator compliance checks passed (component_compliance, lessor_portal_token, compliance history kinds, autoPlanned preservation).`);
