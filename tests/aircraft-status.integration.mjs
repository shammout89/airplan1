// P2-5 integration test: aircraft status report endpoint returns fleet counts by status.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fixture} from './controlled-fixture.mjs';

const f = await fixture();
await build({stdin: {contents: `export {GET as aircraftStatus} from './app/api/aircraft-status/route';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/aircraft-status.mjs', bundle: true, platform: 'node', format: 'esm', plugins: [{name: 'bindings', setup(b) { b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'})); b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'})); }}]});
const api = await import('../.sites-runtime/aircraft-status.mjs');

let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };

async function call(query = '') {
  globalThis.__headers = new Headers({'oai-authenticated-user-id': 'admin', 'oai-authenticated-user-email': 'admin@example.test'});
  const res = await api.aircraftStatus(new Request('https://test.local/api/aircraft-status' + query, {method: 'GET'}));
  const text = await res.text();
  assert.equal(res.status, 200, 'GET: ' + text.slice(0, 200));
  checks++;
  return JSON.parse(text);
}

try {
  const empty = await call();
  ok(Array.isArray(empty.aircraft), 'aircraft array');
  ok(empty.summary && typeof empty.summary.total === 'number', 'summary present');
  ok(empty.summary.byFleetStatus, 'byFleetStatus present');
  ok(empty.aircraft.length >= 1, 'at least one aircraft');

  const r0 = empty.aircraft[0];
  ok('fleetStatus' in r0, 'fleetStatus field');
  ok('planningReady' in r0, 'planningReady field');
  ok('airworthinessStatus' in r0, 'airworthinessStatus field');

  // Filter by status
  const filtered = await call('?status=in_service');
  ok(filtered.aircraft.every((r) => r.fleetStatus === 'in_service'), 'status filter applied');
  eq(filtered.aircraft.length, empty.aircraft.filter((r) => r.fleetStatus === 'in_service').length, 'filter count matches');

  // Unknown status yields empty list but 200
  const none = await call('?status=retired');
  eq(none.aircraft.length, 0, 'retired filter yields none for fixture');

  // Summary totals stable
  eq(empty.summary.total, empty.aircraft.length, 'summary total matches aircraft length');

  console.log(`${checks} aircraft status checks passed.`);
} finally {
  await f.cleanup();
}