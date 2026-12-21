// Automatic aircraft-level AD obligations: when an active directive is saved, a draft
// ad_compliance record is created for every verified aircraft where adEffectivity says
// applicable (not unverified, not out of scope, not a draft aircraft). Re-saving is
// idempotent, and the stored shape is canonical under normalizeCompliance.
process.env.AEROPLAN_OWNER_EMAIL = 'owner@example.test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { LocalDatabase } from '../selfhost/storage.mjs';
import { migrate } from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', { recursive: true });
const plugin = [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }];
await build({ stdin: { contents: `export {POST,GET} from './app/api/airworthiness-directives/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-aircraft-obligations-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });
await build({ stdin: { contents: `export {normalizeCompliance} from './lib/fleet-compliance';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-aircraft-obligations-norm.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });
await build({ stdin: { contents: `export {backfillAircraftCompliance} from './lib/component-obligations';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-aircraft-obligations-backfill.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-ad-obl-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const scope = 'maintenance-department';
let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
try {
  await migrate(db);
  const at = new Date().toISOString();
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', scope, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  const aircraft = [
    ['plane-ok', { name: 'OK', model: 'A320', msn: '150', hours: 1000, cycles: 500, profileStatus: 'verified' }],
    ['plane-unverified', { name: 'UNV', model: 'A320', hours: 1000, cycles: 500, profileStatus: 'verified' }],
    ['plane-out', { name: 'OUT', model: 'A320', msn: '999', hours: 1000, cycles: 500, profileStatus: 'verified' }],
    ['plane-draft', { name: 'DRAFT', model: 'A320', msn: '150', hours: 1000, cycles: 500, profileStatus: 'draft' }],
  ];
  for (const [id, data] of aircraft) await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind(id, scope, 'aircraft', JSON.stringify(data), at).run();

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-aircraft-obligations-route.mjs');
  const { normalizeCompliance } = await import('../.sites-runtime/ad-aircraft-obligations-norm.mjs');
  const { backfillAircraftCompliance } = await import('../.sites-runtime/ad-aircraft-obligations-backfill.mjs');
  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test' });
  const base = { directiveNumber: 'AD-OBL-001', directiveType: 'ad', issueDate: '2026-01-01', effectiveDate: '2026-01-01', deadline: '2026-02-15', subject: 'توجيه تجريبي لإنشاء الالتزامات', authority: 'FAA', applicableModels: ['A320'], msnFrom: 100, msnTo: 200, complianceMethod: 'فحص غير إتلافي', sourceReference: 'FAA AD 2026-01', initialComplianceDays: 30 };
  const call = async (body) => {
    const res = await route.POST(new Request('https://test.local/api/airworthiness-directives', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, 200, JSON.stringify(j));
    checks++;
    return j;
  };
  const created = await call({ state: 'active', data: base });
  const rows = () => db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_compliance' ORDER BY code").bind(scope).all().then(r => r.results || []);
  let list = await rows();
  eq(list.length, 1, 'one obligation created: only the verified, in-scope, non-unverified aircraft');
  const row = list[0];
  const data = JSON.parse(row.data);
  eq(row.code, created.id + '|plane-ok', 'obligation code is directive|aircraft');
  eq(row.state, 'draft', 'auto obligation starts as a draft');
  eq(data.aircraftId, 'plane-ok', 'obligation targets the applicable verified aircraft');
  eq(data.applicability, 'applicable', 'obligation applicability is applicable');
  eq(data.status, 'pending', 'obligation compliance status starts pending');
  eq(data.plannedDate, '2026-01-31', 'planned date derives from the directive initial limit');
  eq(data.dueDate, '2026-01-31', 'due date derives from the directive initial limit');
  eq(data.autoPlanned, true, 'auto-planned marker is set');

  // Canonical shape (backup validator contract): normalizeCompliance(stored) === stored.
  const dirRow = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(created.id).first();
  const planeRow = await db.prepare("SELECT * FROM records WHERE id='plane-ok'").first();
  const norm = normalizeCompliance(data, { state: row.state }, { id: created.id, data: JSON.parse(dirRow.data) }, { id: planeRow.id, data: JSON.parse(planeRow.data) });
  eq(norm, data, 'stored obligation is canonical under normalizeCompliance');

  // Re-saving the same directive is idempotent (no duplicate obligation).
  const resave = await call({ id: created.id, etag: dirRow.etag, state: 'active', data: { ...JSON.parse(dirRow.data), subject: 'توجيه تجريبي لإنشاء الالتزامات (محدث)' } });
  assert.ok(resave.id);
  list = await rows();
  eq(list.length, 1, 're-saving the directive does not duplicate the obligation');

  // Idempotent backfill for pre-existing active directives (inserted directly: no obligations).
  const legacyId = 'ad-legacy';
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(legacyId, scope, 'ad_directive', 'AD-LEGACY-001', 'active', JSON.stringify({ directiveNumber: 'AD-LEGACY-001', directiveType: 'ad', issueDate: '2026-01-01', effectiveDate: '2026-01-01', deadline: '2026-03-01', subject: 'توجيه ساري قديم للتعبئة الرجعية', authority: 'FAA', applicableModels: ['A320'], msnFrom: 100, msnTo: 200, complianceMethod: 'فحص غير إتلافي', sourceReference: 'FAA AD 2026-09', initialComplianceDays: 20 }), 'el', 'admin', at, at).run();
  const first = await backfillAircraftCompliance(db, scope, 'admin', at);
  eq(first.inserted, 1, 'backfill creates the missing obligation for the applicable verified aircraft');
  eq(first.directives, 1, 'backfill reports one directive that received new obligations');
  eq(first.aircraft, 4, 'backfill evaluates all aircraft records');
  list = await rows();
  eq(list.length, 2, 'backfill adds only the missing obligation');
  const legacyRow = list.find(r => r.code === legacyId + '|plane-ok');
  assert.ok(legacyRow, 'legacy directive obligation created');
  const ld = JSON.parse(legacyRow.data);
  eq(legacyRow.state, 'draft', 'backfilled obligation is draft');
  eq(ld.applicability, 'applicable', 'backfilled applicability is applicable');
  eq(ld.status, 'pending', 'backfilled compliance status is pending');
  eq(ld.plannedDate, '2026-01-21', 'backfilled planned date derives from the directive limit');
  assert.ok(!list.some(r => r.code.startsWith(legacyId + '|plane-unverified')), 'no obligation for the unverified aircraft');
  assert.ok(!list.some(r => r.code.startsWith(legacyId + '|plane-out')), 'no obligation for the out-of-scope aircraft');
  assert.ok(!list.some(r => r.code.startsWith(legacyId + '|plane-draft')), 'no obligation for the draft aircraft');
  const ldirRow = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(legacyId).first();
  const lnorm = normalizeCompliance(ld, { state: legacyRow.state }, { id: legacyId, data: JSON.parse(ldirRow.data) }, { id: 'plane-ok', data: JSON.parse(planeRow.data) });
  eq(lnorm, ld, 'backfilled obligation is canonical under normalizeCompliance');
  const second = await backfillAircraftCompliance(db, scope, 'admin', at);
  eq(second.inserted, 0, 'second backfill run inserts nothing');
  eq(second.directives, 0, 'second backfill run touches no directive');
  eq((await rows()).length, 2, 'second backfill run leaves rows unchanged');

  console.log(`${checks} AD aircraft auto-obligation checks passed.`);
} finally {
  db.close();
  try { await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows may hold the temp dir briefly */ }
}
