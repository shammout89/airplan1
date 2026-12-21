// Focused integration test: AD publication import paths (pull-import and the
// single publication import) must create preliminary ad_compliance and
// component_compliance rows like the directive save path, and must not duplicate
// them on a repeated import.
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
await build({ stdin: { contents: `export {POST} from './app/api/airworthiness-directives/publications/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-pub-obligations-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-adpubobl-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const ws = 'maintenance-department';
const at = '2026-12-04T00:00:00.000Z';
try {
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  // verified aircraft within the directive MSN window
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('ac1', ws, 'aircraft', JSON.stringify({ name: 'SYN-A320-1', model: 'A320', msn: '1500', profileStatus: 'verified', hours: 0, cycles: 0 }), at).run();
  // approved component (state approved) so component_compliance rows are created
  await db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('comp1', ws, 'component', 'PN-1|SN-1', 'approved', JSON.stringify({ name: 'SYN PUMP', partNumber: 'PN-1', serialNumber: 'SN-1', unitType: 'component', totalHours: 0, totalCycles: 0 }), 'etag-comp1', 'admin', at, at).run();

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-pub-obligations-route.mjs');
  function asAdmin() { globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test' }); }
  async function post(body) {
    const res = await route.POST(new Request('https://test.local/api/airworthiness-directives/publications', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json().catch(() => ({}));
    return { status: res.status, body: j };
  }
  const publication = (n, scope = 'component') => ({
    authority: 'EASA',
    sourceReference: 'EASA ' + n,
    publishedAt: '2026-11-21',
    directiveNumber: n,
    directiveType: 'ad',
    issueDate: '2026-11-20',
    subject: 'Wing spar inspection for the A320 family',
    applicableModels: ['A320'],
    applicableComponentTypes: ['component'],
    applicabilityScope: scope,
    msnFrom: 1000,
    msnTo: 2000,
    revision: 'R1',
    complianceMethod: 'Detailed visual inspection of the wing spar according to the published procedure',
  });

  const acCount = async () => Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_compliance'").bind(ws).first()).n);
  const ccCount = async () => Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='component_compliance'").bind(ws).first()).n);
  const prelimCount = async () => {
    const rows = (await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='ad_compliance'").bind(ws).all()).results || [];
    return rows.filter(r => { try { return JSON.parse(String(r.data)).preliminary === true; } catch { return false; } }).length;
  };

  let checks = 0;

  // 1. pull-import (importAdPublications) creates preliminary ad_compliance + component_compliance
  asAdmin();
  const r1 = await post({ action: 'pull-import', publications: [publication('AD-PUB-1')] });
  assert.equal(r1.status, 200, JSON.stringify(r1.body));
  assert.equal(r1.body.imported.length, 1);
  assert.equal(await acCount(), 1, 'one ad_compliance row created');
  assert.equal(await ccCount(), 1, 'one component_compliance row created');
  assert.equal(await prelimCount(), 1, 'ad_compliance row is preliminary');
  checks++;

  // 2. repeated pull-import is skipped and does not duplicate obligations
  const r2 = await post({ action: 'pull-import', publications: [publication('AD-PUB-1')] });
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
  assert.equal(r2.body.imported.length, 0);
  assert.equal(r2.body.skipped.length, 1);
  assert.equal(await acCount(), 1, 'no duplicate ad_compliance on re-import');
  assert.equal(await ccCount(), 1, 'no duplicate component_compliance on re-import');
  checks++;

  // 3. single publication import path creates obligations too
  const r3 = await post({ action: 'import', publication: publication('AD-PUB-2') });
  assert.equal(r3.status, 200, JSON.stringify(r3.body));
  assert.ok(r3.body.id, 'single import returns an id');
  assert.equal(await acCount(), 2, 'second ad_compliance row created');
  assert.equal(await ccCount(), 2, 'second component_compliance row created');
  assert.equal(await prelimCount(), 2, 'second ad_compliance row is preliminary');
  checks++;

  // 4. component_compliance rows are drafts
  const ccRows = (await db.prepare("SELECT state FROM extension_items WHERE workspace_id=? AND kind='component_compliance'").bind(ws).all()).results || [];
  assert.ok(ccRows.every(r => r.state === 'draft'), 'component_compliance rows are drafts');
  checks++;

  console.log(`${checks} AD publication obligation checks passed.`);
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
