// Directive-update due-date recompute: when a directive's interval changes,
// auto-planned compliance dates update, user-set dates stay, and a due-change
// history row is appended per recomputed record.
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
await build({ stdin: { contents: `export {POST} from './app/api/airworthiness-directives/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-directive-recompute-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-recompute-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const scope = 'maintenance-department';
try {
  await migrate(db);
  const at = new Date().toISOString();
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', scope, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('plane-1', scope, 'aircraft', JSON.stringify({ name: 'P1', model: 'A320', hours: 1000, cycles: 500 }), at).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('comp-1', scope, 'component', JSON.stringify({ name: 'Bolt', componentType: 'bolt', manufacturer: 'ACME', partNumber: 'PN-9', serialNumber: 'SN-9' }), at).run();
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('ad-1', scope, 'ad_directive', 'AD-1', 'active', JSON.stringify({ directiveNumber: 'AD-1', directiveType: 'ad', issueDate: '2026-01-01', subject: 'اختبار التوجيه', complianceMethod: 'فحص تفصيلي', sourceReference: 'SRC', initialComplianceDays: 30, effectiveDate: '2026-01-01' }), 'e1', 'admin', at, at).run();
  // auto-planned aircraft compliance
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('c-auto', scope, 'ad_compliance', 'AD-1|plane-1', 'draft', JSON.stringify({ directiveId: 'ad-1', aircraftId: 'plane-1', status: 'pending', plannedDate: '2026-01-31', dueDate: '2026-01-31', autoPlanned: true }), 'ea', 'admin', at, at).run();
  // user-set aircraft compliance
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('c-user', scope, 'ad_compliance', 'AD-1|plane-2', 'draft', JSON.stringify({ directiveId: 'ad-1', aircraftId: 'plane-1', status: 'pending', plannedDate: '2026-02-15', dueDate: '2026-02-15' }), 'eu', 'admin', at, at).run();
  // unset aircraft compliance (no plannedDate/dueDate)
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('c-unset', scope, 'ad_compliance', 'AD-1|plane-3', 'draft', JSON.stringify({ directiveId: 'ad-1', aircraftId: 'plane-1', status: 'pending' }), 'en', 'admin', at, at).run();
  // component compliance auto-planned
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('cc-auto', scope, 'component_compliance', 'AD-1|comp-1', 'draft', JSON.stringify({ directiveId: 'ad-1', componentId: 'comp-1', status: 'pending', plannedDate: '2026-01-31', dueDate: '2026-01-31', autoPlanned: true }), 'ec', 'admin', at, at).run();

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-directive-recompute-route.mjs');
  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test' });
  const res = await route.POST(new Request('https://test.local/api/airworthiness-directives', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'ad-1', etag: 'e1', state: 'active', data: { directiveNumber: 'AD-1', directiveType: 'ad', issueDate: '2026-01-01', subject: 'اختبار التوجيه', complianceMethod: 'فحص تفصيلي', sourceReference: 'SRC', initialComplianceDays: 60, effectiveDate: '2026-01-01' } }) }));
  const j = await res.json();
  assert.equal(res.status, 200, JSON.stringify(j));

  const auto = JSON.parse((await db.prepare("SELECT data FROM extension_items WHERE id='c-auto'").first()).data);
  assert.equal(auto.plannedDate, '2026-03-02', 'auto-planned date recomputed');
  assert.equal(auto.dueDate, '2026-03-02', 'auto-planned due recomputed');

  const user = JSON.parse((await db.prepare("SELECT data FROM extension_items WHERE id='c-user'").first()).data);
  assert.equal(user.plannedDate, '2026-02-15', 'user-set plannedDate preserved');
  assert.equal(user.dueDate, '2026-02-15', 'user-set dueDate preserved');
  const unset = JSON.parse((await db.prepare("SELECT data FROM extension_items WHERE id='c-unset'").first()).data);
  assert.equal(unset.plannedDate, '2026-03-02', 'unset record gets recomputed plannedDate');
  assert.equal(unset.dueDate, '2026-03-02', 'unset record gets recomputed dueDate');

  const comp = JSON.parse((await db.prepare("SELECT data FROM extension_items WHERE id='cc-auto'").first()).data);
  assert.equal(comp.plannedDate, '2026-03-02', 'component auto-planned recomputed');

  const histCount = Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_compliance_history'").bind(scope).first()).n);
  assert.ok(histCount >= 1, 'aircraft due-change history appended');
  const histRow = await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='ad_compliance_history' ORDER BY created DESC").bind(scope).first();
  const histData = JSON.parse(histRow.data);
  assert.ok(String(histData.changeReason||'').startsWith('directive_change:'), 'history changeReason is directive_change');

  const compHistCount = Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='component_compliance_history'").bind(scope).first()).n);
  assert.ok(compHistCount >= 1, 'component due-change history appended');

  console.log('AD directive recompute integration: OK');
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
