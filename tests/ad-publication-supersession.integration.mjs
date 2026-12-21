// Focused integration test: single publication import (action 'import') must
// auto-supersede an existing directive with the same number when a new revision
// is imported, creating preliminary obligations for the new revision and marking
// the previous one as superseded. Re-importing the same revision is rejected.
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
await build({ stdin: { contents: `export {POST} from './app/api/airworthiness-directives/publications/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-pub-supersede-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-adpubsup-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const ws = 'maintenance-department';
const at = '2026-12-04T00:00:00.000Z';
try {
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('ac1', ws, 'aircraft', JSON.stringify({ name: 'SYN-A320-1', model: 'A320', msn: '1500', profileStatus: 'verified', hours: 0, cycles: 0 }), at).run();
  await db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('comp1', ws, 'component', 'PN-1|SN-1', 'approved', JSON.stringify({ name: 'SYN PUMP', partNumber: 'PN-1', serialNumber: 'SN-1', unitType: 'component', totalHours: 0, totalCycles: 0 }), 'etag-comp1', 'admin', at, at).run();

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-pub-supersede-route.mjs');
  function asAdmin() { globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test' }); }
  async function post(body) {
    const res = await route.POST(new Request('https://test.local/api/airworthiness-directives/publications', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json().catch(() => ({}));
    return { status: res.status, body: j };
  }
  const publication = (rev) => ({
    authority: 'EASA',
    sourceReference: 'EASA AD-SUP-1',
    publishedAt: '2026-11-21',
    directiveNumber: 'AD-SUP-1',
    directiveType: 'ad',
    issueDate: '2026-11-20',
    subject: 'Wing spar inspection for the A320 family',
    applicableModels: ['A320'],
    applicableComponentTypes: ['component'],
    applicabilityScope: 'component',
    msnFrom: 1000,
    msnTo: 2000,
    revision: rev,
    complianceMethod: 'Detailed visual inspection of the wing spar according to the published procedure',
  });

  const acCount = async () => Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_compliance'").bind(ws).first()).n);
  const ccCount = async () => Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='component_compliance'").bind(ws).first()).n);

  let checks = 0;
  asAdmin();

  // 1. first import creates a directive with obligations
  const r1 = await post({ action: 'import', publication: publication('R1') });
  assert.equal(r1.status, 200, JSON.stringify(r1.body));
  assert.ok(r1.body.id, 'first import returns an id');
  const oldId = r1.body.id;
  assert.equal(await acCount(), 1, 'one ad_compliance row after first import');
  assert.equal(await ccCount(), 1, 'one component_compliance row after first import');
  checks++;

  // 2. second import with a new revision auto-supersedes and creates new obligations
  const r2 = await post({ action: 'import', publication: publication('R2') });
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
  assert.ok(r2.body.superseded, 'superseded id returned');
  assert.equal(r2.body.superseded, oldId, 'previous directive superseded');
  const oldRow = await db.prepare('SELECT state FROM extension_items WHERE id=?').bind(oldId).first();
  assert.equal(oldRow.state, 'superseded', 'previous directive marked superseded');
  assert.equal(await acCount(), 2, 'second ad_compliance row created');
  assert.equal(await ccCount(), 2, 'second component_compliance row created');
  checks++;

  // 3. re-importing the same revision is rejected (no duplicate)
  const r3 = await post({ action: 'import', publication: publication('R2') });
  assert.equal(r3.status, 409, JSON.stringify(r3.body));
  assert.equal(await acCount(), 2, 'no extra ad_compliance on duplicate revision');
  assert.equal(await ccCount(), 2, 'no extra component_compliance on duplicate revision');
  checks++;

  console.log(`${checks} single-import auto-supersession checks passed.`);
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
