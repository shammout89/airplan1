// 0.71.0 — the AD feed runs on the server schedule: the stored URL is read by the
// scheduler, duplicates are skipped, and failures are recorded without writing.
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
await build({ stdin: { contents: `export {POST} from './app/api/airworthiness-directives/publications/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-feed-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });
await build({ entryPoints: ['lib/ad-publication-sync.ts'], outfile: '.sites-runtime/ad-feed-sync.mjs', bundle: true, platform: 'node', format: 'esm' });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-adfeed-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const ws = 'maintenance-department';
const foreign = 'foreign-workspace';
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('reviewer', ws, 'reviewer@example.test', 'reviewer', 'reviewer', 'active', at, at).run();
  for (const [id, name, model, msn] of [['p1', 'SYN-A320-1', 'A320', '1500'], ['p2', 'SYN-A321-1', 'A321', '2500']]) {
    await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind(id, ws, 'aircraft', JSON.stringify({ name, model, msn, hours: 0, cycles: 0 }), at).run();
    await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind(id + '-f', foreign, 'aircraft', JSON.stringify({ name, model, msn, hours: 0, cycles: 0 }), at).run();
  }
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(foreign, 'SYN FOREIGN', 'foreign-owner', at).run();

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-feed-route.mjs');
  const sync = await import('../.sites-runtime/ad-feed-sync.mjs');

  function as(user) {
    globalThis.__headers = new Headers({ 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test' });
  }
  async function post(body, status = 200) {
    const res = await route.POST(new Request('https://test.local/api/airworthiness-directives/publications', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'publications POST: ' + JSON.stringify(j));
    return j;
  }
  const publication = (directiveNumber, extra = {}) => ({
    authority: 'EASA', sourceReference: 'EASA ' + directiveNumber, publishedAt: '2026-11-21',
    directiveNumber, directiveType: 'ad', issueDate: '2026-11-20',
    subject: 'Wing spar inspection for the A320 family', applicableModels: ['A320'],
    msnFrom: 1000, msnTo: 2000, revision: 'R1',
    complianceMethod: 'Detailed visual inspection of the wing spar according to the published procedure',
    ...extra,
  });
  let feed = [publication('AD-2026-100'), publication('AD-2026-101'), publication('AD-2026-102', { applicableModels: [] })];
  let feedCalls = 0;
  const fetcher = async (url, init) => {
    feedCalls++;
    assert.equal(String(url).startsWith('https://authority.example/'), true);
    assert.equal(init.redirect, 'error');
    return new Response(JSON.stringify({ publications: feed }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const T0 = new Date('2026-12-10T00:00:00.000Z');
  const later = (h) => new Date(T0.getTime() + h * 3600000);
  const directiveRows = async (scope = ws) => Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_directive'").bind(scope).first()).n);
  let checks = 0;

  // 1. the stored config accepts only an HTTPS JSON feed on a public host, with a
  // bounded interval; the default interval is one day.
  assert.deepEqual(sync.normalizeAdFeedConfig({ url: 'https://authority.example/ad-feed.json' }), { url: 'https://authority.example/ad-feed.json', enabled: true, intervalHours: 24 });
  for (const bad of ['http://authority.example/ad-feed.json', 'https://user:pass@authority.example/ad-feed.json', 'https://127.0.0.1/ad-feed.json', 'https://192.168.1.10/ad-feed.json']) {
    let threw = false; try { sync.normalizeAdFeedConfig({ url: bad }); } catch { threw = true; }
    assert.ok(threw, 'refused feed URL: ' + bad);
  }
  for (const hours of [0, 169, 2.5]) {
    let threw = false; try { sync.normalizeAdFeedConfig({ url: 'https://authority.example/ad-feed.json', intervalHours: hours }); } catch { threw = true; }
    assert.ok(threw, 'refused interval: ' + hours);
  }
  checks++;

  // 2. saving the schedule needs manage_technical, and a refused URL never writes.
  as('reviewer');
  await post({ action: 'feed-save', feed: { url: 'https://authority.example/ad-feed.json' } }, 403);
  as('admin');
  await post({ action: 'feed-save', feed: { url: 'http://authority.example/ad-feed.json' } }, 400);
  await post({ action: 'feed-save', feed: { url: 'https://authority.example/ad-feed.json', intervalHours: 0 } }, 400);
  const empty = await post({ action: 'feed-config' });
  assert.equal(empty.config, null);
  assert.equal(empty.state, null);
  checks++;

  // 3. a valid save stores the URL and its interval, and the screen can read it back.
  const saved = await post({ action: 'feed-save', feed: { url: 'https://authority.example/ad-feed.json', intervalHours: 2, enabled: true } });
  assert.ok(saved.id);
  assert.deepEqual(saved.config, { url: 'https://authority.example/ad-feed.json', enabled: true, intervalHours: 2 });
  const config = await post({ action: 'feed-config' });
  assert.equal(config.id, saved.id);
  assert.equal(config.state, null);
  const storedProviders = await db.prepare("SELECT data FROM settings_versions WHERE workspace_id=? AND kind='ad_feed' AND code='providers' ORDER BY rowid DESC LIMIT 1").bind(ws).first();
  assert.ok(storedProviders);
  assert.equal(JSON.parse(String(storedProviders.data)).providers.length, 1);
  assert.equal(JSON.parse(String(storedProviders.data)).providers[0].id, 'legacy-feed');
  checks++;

  // 4. a stale previous id is refused instead of overwriting a newer change.
  await post({ action: 'feed-save', feed: { url: 'https://authority.example/ad-feed.json' }, previousId: 'stale' }, 409);
  checks++;

  // 5. the scheduler imports new publications and skips a number that is already stored.
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .bind('pre-100', ws, 'ad_directive', 'AD-2026-100', 'active', JSON.stringify(publication('AD-2026-100')), 'pre-etag', 'admin', at, at).run();
  const first = await sync.runAdFeedSchedules(db, { fetcher, now: T0 });
  assert.equal(first.ran, 1);
  assert.equal(first.imported, 2);
  assert.deepEqual(first.results[0], { scope: ws, providerId: 'legacy-feed', name: 'المصدر الحالي', imported: 2, skipped: 1, failed: 0 });
  assert.equal(await directiveRows(), 3);
  const p101 = await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='ad_directive' AND code='AD-2026-101'").bind(ws).first();
  assert.equal(JSON.parse(String(p101.data)).applicableModels[0], 'A320');
  const state = await post({ action: 'feed-config' });
  assert.deepEqual(state.state, { at: T0.toISOString(), url: 'https://authority.example/ad-feed.json', status: 'ok', total: 3, imported: 2, skipped: 1, failed: 0 });
  checks++;

  // 6. inside the interval the pass is not due, so the feed is not read again.
  const callsAfterFirst = feedCalls;
  const early = await sync.runAdFeedSchedules(db, { fetcher, now: later(1) });
  assert.equal(early.ran, 0);
  assert.equal(feedCalls, callsAfterFirst);
  checks++;

  // 7. due again later: every stored number is skipped, so no duplicate row exists.
  const second = await sync.runAdFeedSchedules(db, { fetcher, now: later(3) });
  assert.equal(second.ran, 1);
  assert.equal(second.imported, 0);
  assert.equal(second.results[0].skipped, 3);
  assert.equal(await directiveRows(), 3);
  checks++;

  // 8. invalid rows are counted in the state and never written.
  feed = [publication('AD-2026-103'), { directiveNumber: '' }];
  const invalid = await sync.runAdFeedSchedules(db, { fetcher, now: later(6) });
  assert.equal(invalid.imported, 1);
  const invalidState = (await sync.adFeedStatus(db, ws)).state;
  assert.equal(invalidState.status, 'partial');
  assert.equal(invalidState.total, 2);
  assert.equal(invalidState.failed, 1);
  assert.equal(await directiveRows(), 4);
  checks++;

  // 9. a failed fetch is recorded with its error and writes nothing.
  const failing = async () => new Response('down', { status: 503 });
  const failed = await sync.runAdFeedSchedules(db, { fetcher: failing, now: later(9) });
  assert.equal(failed.ran, 1);
  const failedState = (await sync.adFeedStatus(db, ws)).state;
  assert.equal(failedState.status, 'failed');
  assert.match(failedState.error, /HTTP 503/);
  assert.equal(await directiveRows(), 4);
  checks++;

  // 10. a second workspace with its own stored feed receives only its own rows.
  feed = [publication('AD-2026-104')];
  assert.equal(await directiveRows(foreign), 0);
  await db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), foreign, 'ad_feed', 'publications', JSON.stringify({ url: 'https://authority.example/ad-feed.json', enabled: true, intervalHours: 24 }), null, 'foreign-owner', at).run();
  const both = await sync.runAdFeedSchedules(db, { fetcher, now: later(15) });
  assert.equal(both.ran, 2);
  assert.equal(await directiveRows(), 5);
  assert.equal(await directiveRows(foreign), 1);
  const migrated = await db.prepare("SELECT data FROM settings_versions WHERE workspace_id=? AND kind='ad_feed' AND code='providers'").bind(foreign).first();
  assert.ok(migrated);
  assert.equal(JSON.parse(String(migrated.data)).providers[0].id, 'legacy-feed');
  checks++;

  // 11. a disabled schedule is skipped without reading the feed.
  await post({ action: 'feed-save', feed: { url: 'https://authority.example/ad-feed.json', intervalHours: 2, enabled: false }, previousId: (await post({ action: 'feed-config' })).id });
  const callsBeforeDisable = feedCalls;
  const disabled = await sync.runAdFeedSchedules(db, { fetcher, now: later(18) });
  assert.equal(disabled.ran, 0);
  assert.equal(feedCalls, callsBeforeDisable);
  assert.equal(await directiveRows(), 5);
  checks++;

  console.log(`${checks} AD feed schedule integration checks passed.`);
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
