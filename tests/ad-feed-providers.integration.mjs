// Managed AD publication sources: model validation, permissions, CRUD,
// legacy migration, per-source scheduling (JSON and CSV) and per-source state.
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
await build({ stdin: { contents: `export {GET,POST} from './app/api/ad-feed-providers/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-feed-providers-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });
await build({ entryPoints: ['lib/ad-publication-sync.ts'], outfile: '.sites-runtime/ad-feed-provider-sync.mjs', bundle: true, platform: 'node', format: 'esm' });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-adproviders-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const ws = 'maintenance-department';
const legacyWs = 'legacy-workspace';
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(legacyWs, 'LEGACY', 'legacy-owner', at).run();
  for (const [id, user, role] of [['admin', 'admin', 'admin'], ['planner', 'planner', 'planner'], ['reviewer', 'reviewer', 'reviewer']]) {
    await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id, ws, user + '@example.test', user, role, 'active', at, at).run();
  }
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('legacy-admin', legacyWs, 'legacy-admin@example.test', 'legacy-admin', 'admin', 'active', at, at).run();
  for (const [i, name] of ['EASA', 'FAA'].entries()) {
    await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind('auth-' + i, ws, 'directive_authority', name, 'active', JSON.stringify({ name }), 'etag-' + i, 'admin', at, at).run();
  }

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-feed-providers-route.mjs');
  const sync = await import('../.sites-runtime/ad-feed-provider-sync.mjs');

  function as(user) {
    globalThis.__headers = new Headers({ 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test' });
  }
  async function get(status = 200) {
    const res = await route.GET(new Request('https://test.local/api/ad-feed-providers'));
    const j = await res.json();
    assert.equal(res.status, status, 'providers GET: ' + JSON.stringify(j));
    return j;
  }
  async function post(body, status = 200, origin = 'https://test.local') {
    const res = await route.POST(new Request('https://test.local/api/ad-feed-providers', { method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'providers POST: ' + JSON.stringify(j));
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
  const csvOf = (...rows) => {
    const header = 'authority,directiveNumber,directiveType,issueDate,subject,applicableModels,msnFrom,msnTo,complianceMethod,sourceReference,revision,publishedAt';
    const line = (p) => [p.authority, p.directiveNumber, 'AD', p.issueDate, p.subject, (p.applicableModels || []).join(';'), p.msnFrom ?? '', p.msnTo ?? '', p.complianceMethod, p.sourceReference, p.revision, p.publishedAt].join(',');
    return [header, ...rows.map(line)].join('\n');
  };
  const directiveRows = async (scope = ws) => Number((await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_directive'").bind(scope).first()).n);
  let checks = 0;

  // 1. source normalization: defaults, CSV format, and refusals.
  assert.deepEqual(sync.normalizeAdFeedProvider({ id: 'src-1', name: 'EASA main', url: 'https://easa.example/feed.json' }), {
    id: 'src-1', name: 'EASA main', authority: '', url: 'https://easa.example/feed.json', enabled: true, intervalHours: 24, format: 'json',
  });
  assert.equal(sync.normalizeAdFeedProvider({ id: 'src-2', name: 'FAA CSV', url: 'https://faa.example/feed.csv', format: 'CSV', authority: 'FAA', intervalHours: 12, enabled: false }).format, 'csv');
  const badSources = [
    { id: 'src', name: 'A', url: 'https://easa.example/feed.json' },
    { id: 'src', name: 'Valid name', url: 'http://easa.example/feed.json' },
    { id: 'src', name: 'Valid name', url: 'https://127.0.0.1/feed.json' },
    { id: 'src', name: 'Valid name', url: 'https://easa.example/feed.json', intervalHours: 0 },
    { id: 'src', name: 'Valid name', url: 'https://easa.example/feed.json', intervalHours: 169 },
    { id: 'src', name: 'Valid name', url: 'https://easa.example/feed.json', format: 'xml' },
    { id: 'bad id!', name: 'Valid name', url: 'https://easa.example/feed.json' },
  ];
  for (const bad of badSources) {
    let threw = false; try { sync.normalizeAdFeedProvider(bad); } catch { threw = true; }
    assert.ok(threw, 'refused source: ' + JSON.stringify(bad));
  }
  let duplicateNames = false;
  try { sync.normalizeAdFeedProviderList({ providers: [{ id: 'a', name: 'EASA AD', url: 'https://easa.example/feed.json' }, { id: 'b', name: 'easa ad', url: 'https://faa.example/feed.json' }] }); } catch { duplicateNames = true; }
  assert.ok(duplicateNames, 'refused duplicate source names');
  checks++;

  // 2. permissions: GET needs manage_technical, mutations need configure, origin is checked.
  as('reviewer'); await get(403);
  as('planner'); const plannerRead = await get(200); assert.deepEqual(plannerRead.providers, []);
  await post({ action: 'save', provider: { name: 'EASA AD', url: 'https://easa.example/feed.json' } }, 403);
  as('admin'); const empty = await get(200); assert.deepEqual(empty.providers, []);
  await post({ action: 'save', provider: { name: 'EASA AD', url: 'https://easa.example/feed.json' } }, 403, 'https://evil.example');
  checks++;

  // 3. create a JSON source and a CSV source; both get stable ids and no state yet.
  const first = await post({ action: 'save', provider: { name: 'EASA AD', authority: 'EASA', url: 'https://easa.example/feed.json', intervalHours: 6, enabled: true, format: 'json' } });
  const jsonId = first.providers[0].id;
  assert.ok(jsonId);
  assert.deepEqual({ ...first.providers[0], state: null }, { id: jsonId, name: 'EASA AD', authority: 'EASA', url: 'https://easa.example/feed.json', enabled: true, intervalHours: 6, format: 'json', state: null });
  const second = await post({ action: 'save', provider: { name: 'FAA CSV', authority: 'FAA', url: 'https://faa.example/feed.csv', intervalHours: 12, enabled: true, format: 'csv' }, previousId: first.id });
  const csvId = second.providers.find(p => p.name === 'FAA CSV').id;
  assert.ok(csvId && csvId !== jsonId);
  assert.equal(second.providers.length, 2);
  checks++;

  // 4. validation: unique name, approved authority, stale edit, unknown update/delete.
  await post({ action: 'save', provider: { name: 'easa ad', authority: 'EASA', url: 'https://other.example/feed.json' }, previousId: second.id }, 400);
  await post({ action: 'save', provider: { name: 'Unknown authority', authority: 'NOPE', url: 'https://other.example/feed.json' }, previousId: second.id }, 400);
  await post({ action: 'save', provider: { id: jsonId, name: 'EASA AD', authority: 'EASA', url: 'https://easa.example/feed.json' }, previousId: 'stale' }, 409);
  await post({ action: 'save', provider: { id: 'missing-id', name: 'Missing', url: 'https://other.example/feed.json' }, previousId: second.id }, 404);
  await post({ action: 'delete', id: 'missing-id', previousId: second.id }, 404);
  checks++;

  // 5. update keeps the id, leaves the other source intact and versions the settings row.
  const updated = await post({ action: 'save', provider: { id: jsonId, name: 'EASA AD', authority: 'EASA', url: 'https://easa.example/feed.json', intervalHours: 6, enabled: true, format: 'json' }, previousId: second.id });
  assert.equal(updated.providers.length, 2);
  assert.equal(updated.providers.find(p => p.id === jsonId).id, jsonId);
  const versions = await db.prepare("SELECT COUNT(*) AS n FROM settings_versions WHERE workspace_id=? AND kind='ad_feed' AND code='providers'").bind(ws).first();
  assert.equal(Number(versions.n), 3);
  checks++;

  // 6. legacy migration: the old single feed becomes one source; the old last-run
  // state is visible and a second read does not create another settings version.
  const legacyAt = '2026-12-09T14:00:00.000Z';
  await db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), legacyWs, 'ad_feed', 'publications', JSON.stringify({ url: 'https://legacy.example/feed.json', enabled: true, intervalHours: 5 }), null, 'legacy-admin', at).run();
  const oldState = { at: legacyAt, url: 'https://legacy.example/feed.json', status: 'ok', total: 1, imported: 1, skipped: 0, failed: 0 };
  await db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), legacyWs, 'ad_feed_state', 'last', JSON.stringify(oldState), null, 'ad-feed-scheduler@system.invalid', legacyAt).run();
  const migrated = await sync.adFeedProviderStatus(db, legacyWs);
  assert.equal(migrated.providers.length, 1);
  assert.equal(migrated.providers[0].id, 'legacy-feed');
  assert.equal(migrated.providers[0].name, 'المصدر الحالي');
  assert.equal(migrated.providers[0].url, 'https://legacy.example/feed.json');
  assert.equal(migrated.providers[0].format, 'json');
  assert.deepEqual(migrated.providers[0].state, oldState);
  const migratedAgain = await sync.adFeedProviderStatus(db, legacyWs);
  assert.equal(migratedAgain.providers.length, 1);
  const migratedVersions = await db.prepare("SELECT COUNT(*) AS n FROM settings_versions WHERE workspace_id=? AND kind='ad_feed' AND code='providers'").bind(legacyWs).first();
  assert.equal(Number(migratedVersions.n), 1);
  checks++;

  // 7. scheduler: two sources run independently with one fetch each. JSON imports two;
  // CSV skips the duplicate number and imports its new row. States are per source.
  const jsonUrl = 'https://easa.example/feed.json', csvUrl = 'https://faa.example/feed.csv';
  const calls = { json: 0, csv: 0, legacy: 0 };
  let csvDown = false;
  const fetchStub = async (url, init) => {
    assert.equal(init.redirect, 'error');
    if (String(url) === jsonUrl) { calls.json++; return new Response(JSON.stringify({ publications: [publication('AD-P-001'), publication('AD-P-002')] }), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
    if (String(url) === csvUrl) {
      calls.csv++;
      if (csvDown) return new Response('down', { status: 503 });
      return new Response(csvOf(publication('AD-P-002'), publication('AD-CSV-003', { authority: 'FAA' })), { status: 200, headers: { 'Content-Type': 'text/csv' } });
    }
    if (String(url) === 'https://legacy.example/feed.json') { calls.legacy++; return new Response(JSON.stringify({ publications: [publication('AD-LEG-001')] }), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
    throw Error('unexpected fetch: ' + url);
  };
  const T0 = new Date('2026-12-10T00:00:00.000Z');
  const later = (h) => new Date(T0.getTime() + h * 3600000);
  const runAt = (h) => sync.runAdFeedSchedules(db, { fetcher: fetchStub, now: later(h) });

  // Disable the migrated legacy source before the multi-source scheduler checks so
  // only the sources of the main workspace run below.
  const legacyDisabled = await sync.saveLegacyAdFeed(db, { scope: legacyWs, email: 'legacy-admin@example.test' }, { url: 'https://legacy.example/feed.json', enabled: false, intervalHours: 5 }, (await sync.adFeedProviderStatus(db, legacyWs)).id);
  assert.equal(legacyDisabled.config.enabled, false);

  const firstRun = await runAt(1);
  assert.equal(firstRun.ran, 2);
  assert.deepEqual(firstRun.results.map(r => ({ providerId: r.providerId, imported: r.imported, skipped: r.skipped, failed: r.failed })).sort((a, b) => a.providerId.localeCompare(b.providerId)), [
    { providerId: csvId, imported: 1, skipped: 1, failed: 0 },
    { providerId: jsonId, imported: 2, skipped: 0, failed: 0 },
  ].sort((a, b) => a.providerId.localeCompare(b.providerId)));
  assert.equal(await directiveRows(), 3);
  assert.equal(await directiveRows(legacyWs), 0);
  const statusAfterRun = await get(200);
  const jsonState = statusAfterRun.providers.find(p => p.id === jsonId).state;
  const csvState = statusAfterRun.providers.find(p => p.id === csvId).state;
  assert.deepEqual(jsonState, { at: later(1).toISOString(), url: jsonUrl, status: 'ok', total: 2, imported: 2, skipped: 0, failed: 0 });
  assert.deepEqual(csvState, { at: later(1).toISOString(), url: csvUrl, status: 'ok', total: 2, imported: 1, skipped: 1, failed: 0 });
  const stateRows = await db.prepare("SELECT code FROM settings_versions WHERE workspace_id=? AND kind='ad_feed_state'").bind(ws).all();
  assert.deepEqual((stateRows.results || []).map(r => String(r.code)).sort(), [jsonId, csvId].sort());
  checks++;

  // 8. inside every interval no source is read again.
  const idle = await runAt(2);
  assert.equal(idle.ran, 0);
  assert.equal(calls.legacy, 0);
  checks++;

  // 9. after 6h only the JSON source is due; the CSV source keeps its old state.
  const jsonOnly = await runAt(8);
  assert.equal(jsonOnly.ran, 1);
  assert.equal(jsonOnly.results[0].providerId, jsonId);
  assert.equal(jsonOnly.imported, 0);
  assert.equal(jsonOnly.results[0].skipped, 2);
  const callsBefore = { ...calls };
  const statusAfterJsonOnly = await get(200);
  assert.equal(statusAfterJsonOnly.providers.find(p => p.id === csvId).state.at, later(1).toISOString());
  assert.equal(statusAfterJsonOnly.providers.find(p => p.id === jsonId).state.at, later(8).toISOString());
  assert.equal(calls.csv, callsBefore.csv);
  checks++;

  // 10. failure of one source does not stop the other; its error is stored on it only.
  csvDown = true;
  const partial = await runAt(14);
  assert.equal(partial.ran, 2);
  const failedCsv = partial.results.find(r => r.providerId === csvId);
  assert.match(failedCsv.error, /HTTP 503/);
  assert.ok(!partial.results.find(r => r.providerId === jsonId).error);
  const statusAfterFailure = await get(200);
  assert.equal(statusAfterFailure.providers.find(p => p.id === csvId).state.status, 'failed');
  assert.match(statusAfterFailure.providers.find(p => p.id === csvId).state.error, /HTTP 503/);
  assert.equal(statusAfterFailure.providers.find(p => p.id === jsonId).state.status, 'ok');
  assert.equal(await directiveRows(), 3);
  csvDown = false;
  checks++;

  // 11. a disabled source is not fetched at all, and delete removes only that source.
  const latest = await get(200);
  const disabledJson = await post({ action: 'save', provider: { id: jsonId, name: 'EASA AD', authority: 'EASA', url: jsonUrl, intervalHours: 6, enabled: false, format: 'json' }, previousId: latest.id });
  assert.equal(disabledJson.providers.find(p => p.id === jsonId).enabled, false);
  const jsonCallsBefore = calls.json;
  const disabledRun = await runAt(30);
  assert.equal(disabledRun.ran, 1);
  assert.equal(disabledRun.results[0].providerId, csvId);
  assert.equal(calls.json, jsonCallsBefore);
  const afterDisable = await get(200);
  const removed = await post({ action: 'delete', id: csvId, previousId: afterDisable.id });
  assert.deepEqual(removed.providers.map(p => p.id), [jsonId]);
  assert.equal(removed.providers[0].state.at, later(14).toISOString());
  checks++;

  // 12. malformed stored source list never crashes reads or the scheduler.
  await db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), ws, 'ad_feed', 'providers', JSON.stringify({ providers: [{ id: 'bad', name: 'x', url: 'http://bad' }] }), null, 'admin', at).run();
  const corruptRun = await sync.runAdFeedSchedules(db, { fetcher: fetchStub, now: later(100) });
  assert.ok(corruptRun.ran >= 0);
  const corruptRead = await get(200);
  assert.deepEqual(corruptRead.providers, []);
  checks++;

  // 13. a corrupt list is recoverable, and saving an approved authority works even
  // when the workspace never opened the authority screen (lazy default seed).
  await db.prepare("DELETE FROM extension_items WHERE workspace_id=? AND kind='directive_authority'").bind(ws).run();
  const recovered = await post({ action: 'save', provider: { name: 'Recovered AD', authority: 'EASA', url: jsonUrl, intervalHours: 6, enabled: false, format: 'json' }, previousId: corruptRead.id });
  assert.equal(recovered.providers.length, 1);
  assert.equal(recovered.providers[0].authority, 'EASA');
  const seededAuthorities = await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='directive_authority'").bind(ws).first();
  assert.ok(Number(seededAuthorities.n) >= 18);
  checks++;

  // 14. a migrated legacy source keeps using its old last-run state for due checks
  // and writes its first provider-specific state without deleting the old row.
  await sync.saveLegacyAdFeed(db, { scope: legacyWs, email: 'legacy-admin@example.test' }, { url: 'https://legacy.example/feed.json', enabled: true, intervalHours: 5 }, (await sync.adFeedProviderStatus(db, legacyWs)).id);
  const legacyDue = await runAt(100);
  assert.equal(legacyDue.ran, 1);
  assert.equal(legacyDue.results[0].scope, legacyWs);
  assert.equal(legacyDue.results[0].providerId, 'legacy-feed');
  assert.equal(legacyDue.imported, 1);
  assert.equal(calls.legacy, 1);
  assert.equal(await directiveRows(legacyWs), 1);
  const legacyStatus = await sync.adFeedProviderStatus(db, legacyWs);
  assert.equal(legacyStatus.providers[0].state.at, later(100).toISOString());
  const legacyStates = await db.prepare("SELECT code FROM settings_versions WHERE workspace_id=? AND kind='ad_feed_state'").bind(legacyWs).all();
  assert.deepEqual((legacyStates.results || []).map(row => String(row.code)).sort(), ['last', 'legacy-feed']);
  checks++;

  console.log(`${checks} AD feed source integration checks passed.`);
} finally {
  globalThis.__env = null;
  db.close();
  for (let i = 0; i < 10; i++) {
    try { await rm(dir, { recursive: true, force: true, maxRetries: 2, retryDelay: 50 }); break; }
    catch (e) { if (i === 9) throw e; globalThis.Bun?.gc?.(true); await new Promise((resolve) => setTimeout(resolve, 250)); }
  }
}
