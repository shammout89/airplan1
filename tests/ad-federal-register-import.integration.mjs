// End-to-end coverage for importing a Federal Register feed with more than 50 items:
// pull-preview (auto-detects Federal Register) + batched pull-import (50 per request).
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
await build({ stdin: { contents: `export {POST} from './app/api/airworthiness-directives/publications/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/ad-fr-import-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-adfrimport-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const ws = 'maintenance-department';
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('p1', ws, 'aircraft', JSON.stringify({ name: 'SYN-A320-1', model: 'A320', msn: '1500', hours: 0, cycles: 0 }), at).run();

  globalThis.__env = { DB: db };
  const route = await import('../.sites-runtime/ad-fr-import-route.mjs');
  function asAdmin() { globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test' }); }
  async function post(body, status = 200) {
    const res = await route.POST(new Request('https://test.local/api/airworthiness-directives/publications', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'HTTP ' + res.status + ': ' + JSON.stringify(j));
    return j;
  }

  const baseItem = {
    document_number: '2026-00000',
    title: 'Airworthiness Directives; Example Airplane Model',
    publication_date: '2026-11-20',
    abstract: 'Inspect the wing spar for cracks.',
    html_url: 'https://www.federalregister.gov/documents/2026/11/20/2026-00000/example',
    agencies: [{ name: 'Federal Aviation Administration' }],
    effective_on: '2026-12-01',
  };
  const recorded = { results: Array.from({ length: 51 }, (_, i) => ({ ...baseItem, document_number: '2026-' + (10000 + i), html_url: 'https://www.federalregister.gov/documents/2026/11/20/2026-' + (10000 + i) + '/example' })) };

  asAdmin();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify(recorded), { status: 200, headers: { 'Content-Type': 'application/json' } });

  const feedUrl = 'https://www.federalregister.gov/api/v1/documents.json?conditions[term]=airworthiness+directive';
  const preview = await post({ action: 'pull-preview', feedUrl });
  assert.equal(preview.counts.total, 51);
  assert.equal(preview.counts.new, 51);
  const publications = (preview.items || []).filter(i => i.ok && !i.duplicate).map(i => i.directive).filter(Boolean);
  assert.equal(publications.length, 51);

  // Batched import, 50 per request (matches the UI).
  const imported = []; const skipped = []; const failed = [];
  const batchSize = 50;
  for (let i = 0; i < publications.length; i += batchSize) {
    const batch = publications.slice(i, i + batchSize);
    const res = await post({ action: 'pull-import', publications: batch });
    imported.push(...(res.imported || []));
    skipped.push(...(res.skipped || []));
    failed.push(...(res.failed || []));
  }
  assert.equal(imported.length, 51, 'imported count');
  assert.equal(skipped.length, 0, 'skipped count');
  assert.equal(failed.length, 0, 'failed count');

  // Duplicate run is fully skipped.
  const dupImported = []; const dupSkipped = [];
  for (let i = 0; i < publications.length; i += batchSize) {
    const batch = publications.slice(i, i + batchSize);
    const res = await post({ action: 'pull-import', publications: batch });
    dupImported.push(...(res.imported || []));
    dupSkipped.push(...(res.skipped || []));
  }
  assert.equal(dupImported.length, 0);
  assert.equal(dupSkipped.length, 51);

  globalThis.fetch = originalFetch;

  console.log('Federal Register >50-item end-to-end import checks passed (51 imported, 51 skipped on rerun).');
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
