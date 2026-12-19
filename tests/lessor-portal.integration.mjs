import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { LocalDatabase } from '../selfhost/storage.mjs';
import { migrate } from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: { contents: `export {GET,POST} from './app/api/lessor-portal/route';`, resolveDir: process.cwd(), loader: 'ts' },
  outfile: '.sites-runtime/lessor-portal-route.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});
await build({
  stdin: { contents: `export {GET,POST} from './app/api/lessor-portal/tokens/route';`, resolveDir: process.cwd(), loader: 'ts' },
  outfile: '.sites-runtime/lessor-portal-tokens-route.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  plugins: [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }]
});

const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-lp-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  const ws = 'maintenance-department';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'admin', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('planner', ws, 'planner@example.test', 'planner', 'planner', 'active', at, at).run();

  const planeId = crypto.randomUUID();
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind(planeId, ws, 'aircraft', JSON.stringify({ name: 'SYN-A', model: 'A320', msn: '1234', hours: 1000, cycles: 500 }), at).run();

  globalThis.__env = { DB: db };
  const portalRoute = await import('../.sites-runtime/lessor-portal-route.mjs');
  const tokensRoute = await import('../.sites-runtime/lessor-portal-tokens-route.mjs');

  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test' });

  let checks = 0;
  async function createToken(body, status = 200) {
    const res = await tokensRoute.POST(new Request('https://test.local/api/lessor-portal/tokens', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'create token: ' + JSON.stringify(j));
    return j;
  }
  async function portal(token, status = 200, format) {
    const url = 'https://test.local/api/lessor-portal?token=' + encodeURIComponent(token) + (format ? '&format=' + format : '');
    const res = await portalRoute.GET(new Request(url, { headers: { origin: 'https://test.local' } }));
    const text = await res.text();
    let j = null;
    try { j = JSON.parse(text); } catch {}
    assert.equal(res.status, status, 'portal: ' + text);
    return {res, j, text};
  }

  // 1. non-admin cannot create token
  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'planner', 'oai-authenticated-user-email': 'planner@example.test' });
  await createToken({label: 'L', aircraftId: planeId}, 403);
  checks++;

  // 2. admin creates token
  globalThis.__headers = new Headers({ 'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test' });
  const c = await createToken({label: 'Lessor A', aircraftId: planeId, expiresInDays: 30});
  assert.equal(c.ok, true);
  assert.ok(c.token.startsWith('lp_'));
  checks++;

  // 3. portal returns package
  const p = await portal(c.token);
  assert.equal(p.j.ok, true);
  assert.equal(p.j.package.aircraftId, planeId);
  checks++;

  // 4. CSV format
  const csv = await portal(c.token, 200, 'csv');
  assert.ok(csv.text.includes('section,state,summary'));
  checks++;

  // 5. invalid token rejected
  await portal('lp_invalidtoken', 400);
  checks++;

  // 6. revoke then rejected
  await tokensRoute.POST(new Request('https://test.local/api/lessor-portal/tokens', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify({action: 'revoke', id: c.id}) }));
  await portal(c.token, 400);
  checks++;

  // 7. expired token rejected
  const c2 = await createToken({label: 'Expired', aircraftId: planeId, expiresInDays: 0});
  // force expiry by updating row
  await db.prepare("UPDATE extension_items SET data=json_set(data,'$.expiresAt','2020-01-01T00:00:00.000Z') WHERE id=?").bind(c2.id).run();
  await portal(c2.token, 400);
  checks++;

  console.log(`${checks} lessor-portal integration checks passed.`);
} finally {
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries:5, retryDelay:100});
}
