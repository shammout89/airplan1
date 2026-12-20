import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { LocalDatabase } from '../selfhost/storage.mjs';
import { migrate } from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', { recursive: true });
const plugin = [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }];
await build({ stdin: { contents: `export {POST} from './app/api/airworthiness-directives/publications/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-publications-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-adpub-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  const ws = 'maintenance-department';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('reviewer', ws, 'reviewer@example.test', 'reviewer', 'reviewer', 'active', at, at).run();
  for (const [id, name, model, msn] of [['p1', 'SYN-A320-1', 'A320', '1500'], ['p2', 'SYN-A321-1', 'A321', '2500'], ['p3', 'SYN-A320-3', 'A320', '']]) {
    await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind(id, ws, 'aircraft', JSON.stringify({ name, model, msn, hours: 0, cycles: 0 }), at).run();
  }

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-publications-route.mjs');

  function as(user) {
    globalThis.__headers = new Headers({ 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test' });
  }
  async function post(body, status = 200) {
    const res = await route.POST(new Request('https://test.local/api/airworthiness-directives/publications', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'publications POST: ' + JSON.stringify(j));
    return j;
  }
  const publication = {
    authority: 'EASA', sourceReference: 'EASA AD 2026-014', publishedAt: '2026-11-21',
    directiveNumber: 'AD-2026-014', directiveType: 'ad', issueDate: '2026-11-20',
    subject: 'Wing spar inspection for the A320 family', applicableModels: ['A320'],
    msnFrom: 1000, msnTo: 2000, revision: 'R1',
    complianceMethod: 'Detailed visual inspection of the wing spar according to the published procedure',
  };
  as('admin');
  let checks = 0;

  // 1. preview matches the fleet without writing anything
  const preview = await post({ action: 'preview', publication });
  assert.deepEqual(preview.match.counts, { total: 3, applicable: 1, notApplicable: 1, unverified: 1 });
  assert.equal(preview.match.applicable[0].id, 'p1');
  assert.equal(preview.match.notApplicable[0].reason, 'ad.reason.modelMismatch');
  assert.equal(preview.match.unverified[0].id, 'p3');
  assert.equal(preview.duplicate, null);
  const rows = await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE kind='ad_directive'").first();
  assert.equal(Number(rows.n), 0);
  checks++;

  // 2. import persists the directive with its source scope
  const imported = await post({ action: 'import', publication });
  assert.ok(imported.id);
  assert.deepEqual(imported.match.counts, preview.match.counts);
  const stored = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(imported.id).first();
  const data = JSON.parse(String(stored.data));
  assert.equal(stored.kind, 'ad_directive');
  assert.equal(stored.state, 'active');
  assert.equal(data.directiveNumber, 'AD-2026-014');
  assert.equal(data.authority, 'EASA');
  assert.equal(data.msnFrom, 1000);
  assert.deepEqual(data.applicableModels, ['A320']);
  checks++;

  // 3. the imported publication is reported as a duplicate on the next preview
  const again = await post({ action: 'preview', publication });
  assert.equal(again.duplicate.id, imported.id);
  checks++;

  // 4. a second import of the same number is refused instead of overwriting
  await post({ action: 'import', publication }, 409);
  checks++;

  // 5. managing publications needs manage_technical
  as('reviewer');
  await post({ action: 'import', publication: { ...publication, directiveNumber: 'AD-2026-015' } }, 403);
  checks++;
  as('admin');

  // 6. a whole-fleet publication applies to every tail
  const whole = await post({ action: 'import', publication: { ...publication, directiveNumber: 'AD-2026-016', applicableModels: [], msnFrom: undefined, msnTo: undefined } });
  assert.deepEqual(whole.match.counts, { total: 3, applicable: 3, notApplicable: 0, unverified: 0 });
  checks++;

  // 7. an invalid publication is refused before any write
  await post({ action: 'import', publication: { ...publication, directiveNumber: 'AD-2026-017', authority: '' } }, 400);
  const count = await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE kind='ad_directive'").first();
  assert.equal(Number(count.n), 2);
  checks++;

  // 8. the same publication from another origin is refused
  const res = await route.POST(new Request('https://test.local/api/airworthiness-directives/publications', { method: 'POST', headers: { origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'preview', publication }) }));
  assert.notEqual(res.status, 200);
  checks++;

  // 9. a publication feed is pulled over HTTPS, previewed without writing and
  // matched per tail; invalid rows are reported, duplicates are never imported.
  const originalFetch = globalThis.fetch;
  let feedCalls = 0;
  globalThis.fetch = async (url, init) => {
    feedCalls++;
    assert.equal(String(url), 'https://authority.example/ad-feed.json');
    assert.equal(init.redirect, 'error');
    return new Response(JSON.stringify({ publications: [
      publication,
      { ...publication, directiveNumber: 'AD-2026-018', applicableModels: ['A321'] },
      { directiveNumber: '' },
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const feed = await post({ action: 'pull-preview', feedUrl: 'https://authority.example/ad-feed.json' });
  assert.equal(feed.counts.total, 3);
  assert.equal(feed.counts.valid, 2);
  assert.equal(feed.counts.invalid, 1);
  assert.equal(feed.counts.duplicates, 1);
  assert.equal(feed.counts.new, 1);
  assert.equal(feed.items.find((i) => i.ok).duplicate.id, imported.id);
  assert.match(feed.items.find((i) => !i.ok).error, /رقم التوجيه/);
  checks++;

  // 10. batch import commits only the new previewed publication
  const batch = await post({ action: 'pull-import', publications: feed.items.filter((i) => i.ok && !i.duplicate).map((i) => i.directive) });
  assert.equal(batch.imported.length, 1);
  assert.equal(batch.imported[0].directiveNumber, 'AD-2026-018');
  assert.equal(batch.failed.length, 0);
  const storedBatch = await db.prepare("SELECT data FROM extension_items WHERE kind='ad_directive' AND code='AD-2026-018'").first();
  assert.ok(storedBatch&&JSON.parse(String(storedBatch.data)).applicableModels.includes('A321'));
  checks++;

  // 10a. a CSV feed source uses the CSV reader and returns the same preview shape.
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://authority.example/ad-feed.csv');
    assert.match(String(init.headers.Accept), /text\/csv/);
    return new Response('authority,directiveNumber,directiveType,issueDate,subject,applicableModels,complianceMethod,sourceReference,revision\r\nFAA,AD-CSV-FEED-1,AD,2026-11-20,CSV feed publication,A320,Inspect per feed,AD-CSV-FEED-1,R1\r\n', { status: 200, headers: { 'Content-Type': 'text/csv' } });
  };
  const csvFeed = await post({ action: 'pull-preview', feedUrl: 'https://authority.example/ad-feed.csv', format: 'csv' });
  assert.equal(csvFeed.counts.total, 1);
  assert.equal(csvFeed.counts.valid, 1);
  assert.equal(csvFeed.counts.new, 1);
  assert.equal(csvFeed.items[0].directiveNumber, 'AD-CSV-FEED-1');
  assert.equal(csvFeed.items[0].publication.authority, 'FAA');
  checks++;

  // 10b. a single publication URL is fetched over HTTPS, previewed per tail and
  // refused for a non-HTTPS or internal target.
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://authority.example/ad-2026-019.json');
    assert.equal(init.redirect, 'error');
    return new Response(JSON.stringify({ publication: { ...publication, directiveNumber: 'AD-2026-019', applicableModels: ['A320'] } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const fetched = await post({ action: 'fetch-publication', publicationUrl: 'https://authority.example/ad-2026-019.json' });
  assert.equal(fetched.payload.publication.directiveNumber, 'AD-2026-019');
  assert.equal(fetched.directive.directiveNumber, 'AD-2026-019');
  assert.deepEqual(fetched.match.counts, { total: 3, applicable: 1, notApplicable: 1, unverified: 1 });
  assert.equal(fetched.duplicate, null);
  globalThis.fetch = async () => { throw Error('fetch must not run for a refused publication URL'); };
  await post({ action: 'fetch-publication', publicationUrl: 'http://authority.example/ad-2026-019.json' }, 400);
  await post({ action: 'fetch-publication', publicationUrl: 'https://127.0.0.1/ad-2026-019.json' }, 400);
  await post({ action: 'fetch-publication', publicationUrl: '' }, 400);
  checks++;

  // 11. feed URLs must be HTTPS and must not point at a private network
  globalThis.fetch = async () => { throw Error('fetch must not run for a refused feed URL'); };
  await post({ action: 'pull-preview', feedUrl: 'http://authority.example/ad-feed.json' }, 400);
  await post({ action: 'pull-preview', feedUrl: 'https://127.0.0.1/ad-feed.json' }, 400);
  await post({ action: 'pull-import', publications: [] }, 400);
  checks++;
  globalThis.fetch = originalFetch;
  assert.ok(feedCalls >= 1);

  // 12. tail applicability narrows the match and persists through import
  const tailPub = { ...publication, directiveNumber: 'AD-2026-020', applicableTails: ['SYN-A320-1'] };
  const tailImported = await post({ action: 'import', publication: tailPub });
  assert.ok(tailImported.id);
  assert.deepEqual(tailImported.match.counts, { total: 3, applicable: 1, notApplicable: 2, unverified: 0 });
  const tailStored = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(tailImported.id).first();
  const tailData = JSON.parse(String(tailStored.data));
  assert.deepEqual(tailData.applicableTails, ['SYN-A320-1']);
  checks++;

  // 13. configuration applicability persists through import
  const cfgPub = { ...publication, directiveNumber: 'AD-2026-021', applicableConfigurations: ['CFM', 'IAE'] };
  const cfgImported = await post({ action: 'import', publication: cfgPub });
  assert.ok(cfgImported.id);
  const cfgStored = await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(cfgImported.id).first();
  const cfgData = JSON.parse(String(cfgStored.data));
  assert.deepEqual(cfgData.applicableConfigurations, ['CFM', 'IAE']);
  checks++;

  console.log(`${checks} AD publication integration checks passed.`);
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries:5, retryDelay:100});
}
