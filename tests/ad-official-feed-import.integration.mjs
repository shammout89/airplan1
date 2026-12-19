// Focused API-level coverage for the client flow behind importFromOfficialFeed():
// missing stored feed URL, empty feed, successful import, and partial failure.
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
await build({ stdin: { contents: `export {POST} from './app/api/airworthiness-directives/publications/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-official-feed-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-adofficial-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const ws = 'maintenance-department';
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('p1', ws, 'aircraft', JSON.stringify({ name: 'SYN-A320-1', model: 'A320', msn: '1500', hours: 0, cycles: 0 }), at).run();

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-official-feed-route.mjs');
  function asAdmin() { globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test' }); }
  async function post(body, status = 200) {
    const res = await route.POST(new Request('https://test.local/api/airworthiness-directives/publications', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'HTTP ' + res.status + ': ' + JSON.stringify(j));
    return j;
  }
  const publication = (n) => ({ authority: 'EASA', sourceReference: 'EASA ' + n, publishedAt: '2026-11-21', directiveNumber: n, directiveType: 'ad', issueDate: '2026-11-20', subject: 'Wing spar inspection', applicableModels: ['A320'], msnFrom: 1000, msnTo: 2000, revision: 'R1', complianceMethod: 'Detailed visual inspection of the wing spar according to the published procedure' });

  let checks = 0;

  // 1. Missing stored feed URL: feed-config returns null config.
  asAdmin();
  const emptyCfg = await post({ action: 'feed-config' });
  assert.equal(emptyCfg.config, null);
  assert.equal(emptyCfg.state, null);
  checks++;

  // 2. Empty feed: pull-preview with a mocked empty feed returns 0 items/new.
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ publications: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const emptyPreview = await post({ action: 'pull-preview', feedUrl: 'https://authority.example/empty.json' });
  assert.equal(emptyPreview.counts.total, 0);
  assert.equal(emptyPreview.counts.new, 0);
  globalThis.fetch = originalFetch;
  checks++;

  // 3. Successful import via pull-import.
  const pub = publication('AD-2026-200');
  const importRes = await post({ action: 'pull-import', publications: [pub] });
  assert.ok(Array.isArray(importRes.imported));
  assert.equal(importRes.imported.length, 1);
  assert.equal(importRes.imported[0].directiveNumber, 'AD-2026-200');
  checks++;

  // 4. Duplicate is skipped on second import.
  const dupRes = await post({ action: 'pull-import', publications: [pub] });
  assert.equal(dupRes.imported.length, 0);
  assert.equal(dupRes.skipped.length, 1);
  checks++;

  // 5. Partial failure: invalid publication is counted in failed.
  const badPub = { authority: 'EASA', directiveNumber: '' };
  const partial = await post({ action: 'pull-import', publications: [badPub] });
  assert.ok(Array.isArray(partial.failed));
  assert.equal(partial.failed.length, 1);
  checks++;

  console.log(`${checks} AD official-feed import integration checks passed.`);
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
