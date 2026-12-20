// End-to-end AD sources: real HTTPS JSON + CSV feeds, scheduled pull, backup/restore.
process.env.AEROPLAN_OWNER_EMAIL = 'owner@example.test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm, mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomBytes } from 'node:crypto';
import { LocalDatabase } from '../selfhost/storage.mjs';
import { migrate } from '../selfhost/migrate.mjs';
import { captureFullBackup, restoreFullBackup } from '../selfhost/full-backup.mjs';

const jsonUrl = 'https://raw.githubusercontent.com/shammout89/airplan1/main/docs/proof/ad-publication-sample/ad-feed.json';
const csvUrl = 'https://raw.githubusercontent.com/shammout89/airplan1/main/docs/proof/ad-publication-sample/ad-feed.csv';

await mkdir('.sites-runtime', { recursive: true });
const plugin = [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }];
await build({ stdin: { contents: `export {GET,POST} from './app/api/ad-feed-providers/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-e2e-providers-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });
await build({ entryPoints: ['lib/ad-publication-sync.ts'], outfile: '.sites-runtime/ad-e2e-sync.mjs', bundle: true, platform: 'node', format: 'esm' });

const directory = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-ade2e-'));
const dataDir = path.join(directory, 'data');
await mkdir(dataDir, { recursive: true });
const db = new LocalDatabase(path.join(dataDir, 'aeroplan.sqlite'));
const ws = 'maintenance-department';
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('p1', ws, 'aircraft', JSON.stringify({ name: 'SYN-A320-1', model: 'A320', msn: '1500', hours: 0, cycles: 0 }), at).run();
  // approved authority for EASA
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .bind('auth-easa', ws, 'directive_authority', 'EASA', 'active', JSON.stringify({ name: 'EASA' }), 'etag-easa', 'admin', at, at).run();

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-e2e-providers-route.mjs');
  const sync = await import('../.sites-runtime/ad-e2e-sync.mjs');

  function as(user) { globalThis.__headers = new Headers({ 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test' }); }
  async function post(body, status = 200) {
    const res = await route.POST(new Request('https://test.local/api/ad-feed-providers', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'providers POST: ' + JSON.stringify(j));
    return j;
  }
  const directiveRows = async (scope = ws) => Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_directive'").bind(scope).first()).n);
  const directiveNumbers = async (scope = ws) => (await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='ad_directive'").bind(scope).all()).results.map(r => JSON.parse(String(r.data)).directiveNumber).sort();
  let checks = 0;

  // 1. Save two real HTTPS sources (JSON + CSV).
  as('admin');
  const first = await post({ action: 'save', provider: { name: 'EASA JSON real', authority: 'EASA', url: jsonUrl, intervalHours: 1, enabled: true, format: 'json' } });
  const jsonId = first.providers[0].id;
  assert.ok(jsonId);
  const second = await post({ action: 'save', provider: { name: 'EASA CSV real', authority: 'EASA', url: csvUrl, intervalHours: 1, enabled: true, format: 'csv' }, previousId: first.id });
  const csvId = second.providers.find(p => p.name === 'EASA CSV real').id;
  assert.ok(csvId && csvId !== jsonId);
  assert.equal(second.providers.length, 2);
  checks++;

  // 2. Run the scheduler against the real feeds (no mocked fetcher).
  const T0 = new Date('2026-12-10T00:00:00.000Z');
  const run = await sync.runAdFeedSchedules(db, { now: T0 });
  assert.equal(run.ran, 2, 'both sources should run');
  assert.equal(run.imported, 6, 'three directives per feed');
  assert.equal(await directiveRows(), 6);
  assert.deepEqual(await directiveNumbers(), ['EASA-AD-2026-0014', 'EASA-AD-2026-0015', 'EASA-AD-2026-0016', 'EASA-AD-2026-0017', 'EASA-AD-2026-0018', 'EASA-AD-2026-0019']);
  // Provenance: each imported directive records which source feed produced it.
  const provRows = (await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='ad_directive'").bind(ws).all()).results.map(r => JSON.parse(String(r.data)));
  const byNumber = Object.fromEntries(provRows.map(r => [r.directiveNumber, r]));
  assert.equal(byNumber['EASA-AD-2026-0014'].sourceProviderId, jsonId);
  assert.equal(byNumber['EASA-AD-2026-0014'].sourceProviderName, 'EASA JSON real');
  assert.equal(byNumber['EASA-AD-2026-0016'].sourceProviderId, jsonId);
  assert.equal(byNumber['EASA-AD-2026-0016'].sourceProviderName, 'EASA JSON real');
  assert.equal(byNumber['EASA-AD-2026-0017'].sourceProviderId, jsonId);
  assert.equal(byNumber['EASA-AD-2026-0017'].sourceProviderName, 'EASA JSON real');
  assert.equal(byNumber['EASA-AD-2026-0015'].sourceProviderId, csvId);
  assert.equal(byNumber['EASA-AD-2026-0015'].sourceProviderName, 'EASA CSV real');
  assert.equal(byNumber['EASA-AD-2026-0018'].sourceProviderId, csvId);
  assert.equal(byNumber['EASA-AD-2026-0018'].sourceProviderName, 'EASA CSV real');
  assert.equal(byNumber['EASA-AD-2026-0019'].sourceProviderId, csvId);
  assert.equal(byNumber['EASA-AD-2026-0019'].sourceProviderName, 'EASA CSV real');
  const providerStatus = await sync.adFeedProviderStatus(db, ws);
  const jsonState = providerStatus.providers.find(p => p.id === jsonId).state;
  const csvState = providerStatus.providers.find(p => p.id === csvId).state;
  assert.equal(jsonState.status, 'ok');
  assert.equal(jsonState.total, 3);
  assert.equal(csvState.status, 'ok');
  assert.equal(csvState.total, 3);
  checks++;

  // 3. A second scheduled run within the interval reads nothing.
  const early = await sync.runAdFeedSchedules(db, { now: new Date(T0.getTime() + 30 * 60000) });
  assert.equal(early.ran, 0);
  assert.equal(await directiveRows(), 6);
  checks++;

  // 4. Backup the database.
  const keyFile = path.join(directory, 'backup.key');
  await writeFile(keyFile, randomBytes(32).toString('base64'), { mode: 0o600 });
  const backup = await captureFullBackup({ db, dataDirectory: dataDir, destination: path.join(directory, 'backups'), keyFile });
  assert.ok(backup.name);
  checks++;

  // 5. Restore into a fresh directory and verify AD data survives.
  const restoredDir = path.join(directory, 'restored');
  await restoreFullBackup(path.join(directory, 'backups', backup.name), keyFile, restoredDir);
  const restoredDb = new LocalDatabase(path.join(restoredDir, 'aeroplan.sqlite'));
  try {
    const restoredDirectives = await restoredDb.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_directive'").bind(ws).first();
    assert.equal(Number(restoredDirectives.n), 6);
    const restoredRows = (await restoredDb.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='ad_directive'").bind(ws).all()).results.map(r => JSON.parse(String(r.data)));
    const restoredNumbers = restoredRows.map(r => r.directiveNumber).sort();
    assert.deepEqual(restoredNumbers, ['EASA-AD-2026-0014', 'EASA-AD-2026-0015', 'EASA-AD-2026-0016', 'EASA-AD-2026-0017', 'EASA-AD-2026-0018', 'EASA-AD-2026-0019']);
    assert.ok(restoredRows.every(r => r.sourceProviderId && r.sourceProviderName));
    const restoredProviders = await restoredDb.prepare("SELECT data FROM settings_versions WHERE workspace_id=? AND kind='ad_feed' AND code='providers' ORDER BY rowid DESC LIMIT 1").bind(ws).first();
    assert.ok(restoredProviders);
    const parsed = JSON.parse(String(restoredProviders.data));
    assert.equal(parsed.providers.length, 2);
    checks++;
    console.log(`${checks} AD sources end-to-end checks passed: real HTTPS JSON/CSV feeds, scheduled pull, interval gating, backup/restore.`);
  } finally {
    restoredDb.close();
  }
} finally {
  globalThis.__env = null;
  db.close();
  await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
