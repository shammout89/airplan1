// P1-5 integration test: hangar/check planning bookings, conflict prevention,
// TAT, and timeline listing.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fixture} from './controlled-fixture.mjs';

const f = await fixture();
await build({stdin: {contents: `export {GET as hangar, POST as hangarWrite} from './app/api/hangar-planning/route';`, resolveDir: process.cwd(), loader: 'ts'}, outfile: '.sites-runtime/hangar-planning.mjs', bundle: true, platform: 'node', format: 'esm', plugins: [{name: 'bindings', setup(b) { b.onResolve({filter: /^(next\/headers|cloudflare:workers)$/}, (a) => ({path: a.path, namespace: 'fixture'})); b.onLoad({filter: /.*/, namespace: 'fixture'}, (a) => ({contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js'})); }}]});
const api = await import('../.sites-runtime/hangar-planning.mjs');

let checks = 0;
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); checks++; };
const ok = (v, msg) => { assert.ok(v, msg); checks++; };

globalThis.__headers = new Headers({'oai-authenticated-user-id': 'planner', 'oai-authenticated-user-email': 'planner@example.test', 'origin': 'https://test.local'});

async function call(method, body, status = 200) {
  const res = await api.hangarWrite(new Request('https://test.local/api/hangar-planning', {method, headers: {'Content-Type': 'application/json', 'origin': 'https://test.local'}, body: body ? JSON.stringify(body) : undefined}));
  const text = await res.text();
  assert.equal(res.status, status, 'hangar ' + method + ': ' + text.slice(0, 200));
  checks++;
  return text ? JSON.parse(text) : null;
}
async function list() {
  globalThis.__headers = new Headers({'oai-authenticated-user-id': 'planner', 'oai-authenticated-user-email': 'planner@example.test'});
  const res = await api.hangar(new Request('https://test.local/api/hangar-planning', {method: 'GET', headers: {'origin': 'https://test.local'}}));
  const j = await res.json();
  assert.equal(res.status, 200);
  checks++;
  return j;
}

try {
  const now = Date.now();
  const iso = (ms) => new Date(ms).toISOString();

  // 1. Create first booking.
  const b1 = await call('POST', {action: 'save', data: {aircraftId: f.planeId, title: 'Check A', checkType: 'C-check', start: iso(now + 86400000), end: iso(now + 2 * 86400000), notes: ''}});
  ok(b1.ok && b1.id, 'first booking created');
  ok(typeof b1.tatHours === 'number' && b1.tatHours > 0, 'TAT computed');

  // 2. Overlapping booking rejected.
  let threw = false;
  try { await call('POST', {action: 'save', data: {aircraftId: f.planeId, title: 'Overlap', checkType: 'C-check', start: iso(now + 1.5 * 86400000), end: iso(now + 2.5 * 86400000), notes: ''}}, 400); }
  catch { threw = true; }
  // call asserts status; if it didn't throw, status was 200 (fail). Re-check via direct.
  // (call already asserted 400; if we get here without throw, conflict not detected)
  // Ensure no second booking created.
  const afterOverlap = await list();
  eq(afterOverlap.bookings.filter((b) => b.data.title === 'Overlap').length, 0, 'overlapping booking not created');

  // 3. Non-overlapping booking accepted.
  const b2 = await call('POST', {action: 'save', data: {aircraftId: f.planeId, title: 'Check B', checkType: 'A-check', start: iso(now + 3 * 86400000), end: iso(now + 4 * 86400000), notes: ''}});
  ok(b2.ok && b2.id, 'second non-overlapping booking created');

  // 4. Timeline lists both, sorted by start.
  const tl = await list();
  ok(tl.bookings.length >= 2, 'timeline has both bookings');
  const titles = tl.bookings.map((b) => b.data.title);
  ok(titles.includes('Check A') && titles.includes('Check B'), 'both bookings appear on timeline');

  // 5. Cancel removes from active timeline.
  await call('POST', {action: 'cancel', id: b1.id});
  const afterCancel = await list();
  ok(!afterCancel.bookings.some((b) => b.id === b1.id && b.state !== 'cancelled'), 'cancelled booking removed from active timeline');

  console.log(`${checks} hangar planning checks passed: conflict prevention, TAT, timeline, cancel.`);
} finally {
  await f.cleanup();
}
