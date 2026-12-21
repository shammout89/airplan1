// Automatic aircraft-level AD classification: when an active directive is saved, a draft
// ad_compliance record is created for every verified aircraft with the preliminary
// adEffectivity verdict: applicable (pending obligation with plan dates), not_applicable
// (with its reason) or unverified (missing MSN, with its reason). Each row carries
// preliminary:true until an engineer confirms it. Draft aircraft are skipped. Re-saving
// and backfill are idempotent, and every stored shape is canonical under normalizeCompliance.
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
  eq(list.length, 3, 'classification rows created for every verified aircraft: applicable, unverified, not applicable');
  const byCode = (c) => list.find(r => r.code === c);
  const rowOk = byCode(created.id + '|plane-ok');
  const rowUnv = byCode(created.id + '|plane-unverified');
  const rowOut = byCode(created.id + '|plane-out');
  assert.ok(rowOk && rowUnv && rowOut, 'one row per verified aircraft');
  checks++;
  assert.ok(!byCode(created.id + '|plane-draft'), 'no row for the draft aircraft');
  checks++;

  const data = JSON.parse(rowOk.data);
  eq(rowOk.state, 'draft', 'auto obligation starts as a draft');
  eq(data.aircraftId, 'plane-ok', 'obligation targets the applicable verified aircraft');
  eq(data.applicability, 'applicable', 'obligation applicability is applicable');
  eq(data.status, 'pending', 'obligation compliance status starts pending');
  eq(data.preliminary, true, 'auto row carries the preliminary marker');
  eq(data.plannedDate, '2026-01-31', 'planned date derives from the directive initial limit');
  eq(data.dueDate, '2026-01-31', 'due date derives from the directive initial limit');
  eq(data.autoPlanned, true, 'auto-planned marker is set');

  const dUnv = JSON.parse(rowUnv.data);
  eq(rowUnv.state, 'draft', 'unverified row starts as a draft');
  eq(dUnv.applicability, 'unverified', 'missing MSN aircraft is classified unverified');
  eq(dUnv.status, 'pending', 'unverified status is pending review');
  eq(dUnv.preliminary, true, 'unverified row is preliminary');
  assert.ok(String(dUnv.applicabilityReason).includes('MSN'), 'unverified reason mentions the missing MSN');
  checks++;

  const dOut = JSON.parse(rowOut.data);
  eq(rowOut.state, 'draft', 'not-applicable row starts as a draft');
  eq(dOut.applicability, 'not_applicable', 'out-of-range aircraft is classified not applicable');
  eq(dOut.status, 'not_applicable', 'not-applicable status follows applicability');
  eq(dOut.preliminary, true, 'not-applicable row is preliminary');
  assert.ok(String(dOut.applicabilityReason).includes('999'), 'not-applicable reason includes the out-of-range MSN');
  checks++;

  // Canonical shape (backup validator contract) for every preliminary row.
  const dirRow = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(created.id).first();
  const dir = { id: created.id, data: JSON.parse(dirRow.data) };
  for (const [row, planeId] of [[rowOk, 'plane-ok'], [rowUnv, 'plane-unverified'], [rowOut, 'plane-out']]) {
    const planeRow = await db.prepare('SELECT * FROM records WHERE id=?').bind(planeId).first();
    const norm = normalizeCompliance(JSON.parse(row.data), { state: row.state }, dir, { id: planeRow.id, data: JSON.parse(planeRow.data) });
    eq(norm, JSON.parse(row.data), `stored ${planeId} classification is canonical under normalizeCompliance`);
  }

  // Re-saving the same directive is idempotent (no duplicate rows).
  const resave = await call({ id: created.id, etag: dirRow.etag, state: 'active', data: { ...JSON.parse(dirRow.data), subject: 'توجيه تجريبي لإنشاء الالتزامات (محدث)' } });
  assert.ok(resave.id);
  list = await rows();
  eq(list.length, 3, 're-saving the directive does not duplicate the classification rows');

  // Idempotent backfill for pre-existing active directives (inserted directly: no rows).
  const legacyId = 'ad-legacy';
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(legacyId, scope, 'ad_directive', 'AD-LEGACY-001', 'active', JSON.stringify({ directiveNumber: 'AD-LEGACY-001', directiveType: 'ad', issueDate: '2026-01-01', effectiveDate: '2026-01-01', deadline: '2026-03-01', subject: 'توجيه ساري قديم للتعبئة الرجعية', authority: 'FAA', applicableModels: ['A320'], msnFrom: 100, msnTo: 200, complianceMethod: 'فحص غير إتلافي', sourceReference: 'FAA AD 2026-09', initialComplianceDays: 20 }), 'el', 'admin', at, at).run();
  const first = await backfillAircraftCompliance(db, scope, 'admin', at);
  eq(first.inserted, 3, 'backfill classifies every verified aircraft for the legacy directive');
  eq(first.directives, 1, 'backfill reports one directive that received new rows');
  eq(first.aircraft, 4, 'backfill evaluates all aircraft records');
  list = await rows();
  eq(list.length, 6, 'backfill adds only the missing rows');
  const legacyOk = list.find(r => r.code === legacyId + '|plane-ok');
  const legacyUnv = list.find(r => r.code === legacyId + '|plane-unverified');
  const legacyOut = list.find(r => r.code === legacyId + '|plane-out');
  assert.ok(legacyOk && legacyUnv && legacyOut, 'legacy directive classification rows created');
  checks++;
  const ld = JSON.parse(legacyOk.data);
  eq(legacyOk.state, 'draft', 'backfilled obligation is draft');
  eq(ld.applicability, 'applicable', 'backfilled applicability is applicable');
  eq(ld.status, 'pending', 'backfilled compliance status is pending');
  eq(ld.preliminary, true, 'backfilled row is preliminary');
  eq(ld.plannedDate, '2026-01-21', 'backfilled planned date derives from the directive limit');
  eq(JSON.parse(legacyUnv.data).applicability, 'unverified', 'backfilled unverified row is unverified');
  eq(JSON.parse(legacyOut.data).applicability, 'not_applicable', 'backfilled out-of-scope row is not applicable');
  assert.ok(!list.some(r => r.code.startsWith(legacyId + '|plane-draft')), 'no row for the draft aircraft');
  checks++;
  const ldirRow = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(legacyId).first();
  for (const [row, planeId] of [[legacyOk, 'plane-ok'], [legacyUnv, 'plane-unverified'], [legacyOut, 'plane-out']]) {
    const planeRow = await db.prepare('SELECT * FROM records WHERE id=?').bind(planeId).first();
    const lnorm = normalizeCompliance(JSON.parse(row.data), { state: row.state }, { id: legacyId, data: JSON.parse(ldirRow.data) }, { id: planeRow.id, data: JSON.parse(planeRow.data) });
    eq(lnorm, JSON.parse(row.data), `backfilled ${planeId} row is canonical under normalizeCompliance`);
  }
  const second = await backfillAircraftCompliance(db, scope, 'admin', at);
  eq(second.inserted, 0, 'second backfill run inserts nothing');
  eq(second.directives, 0, 'second backfill run touches no directive');
  eq((await rows()).length, 6, 'second backfill run leaves rows unchanged');

  console.log(`${checks} AD aircraft auto-classification checks passed.`);
} finally {
  db.close();
  try { await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows may hold the temp dir briefly */ }
}
