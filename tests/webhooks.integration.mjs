import assert from 'node:assert/strict';
import http from 'node:http';
import { build } from 'esbuild';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { LocalDatabase } from '../selfhost/storage.mjs';
import { migrate } from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime', { recursive: true });
const plugin = [{ name: 'bindings', setup(b) { b.onResolve({ filter: /^(next\/headers|cloudflare:workers)$/ }, a => ({ path: a.path, namespace: 'fixture' })); b.onLoad({ filter: /.*/, namespace: 'fixture' }, a => ({ contents: a.path === 'next/headers' ? 'export async function headers(){return globalThis.__headers}' : 'export const env=globalThis.__env', loader: 'js' })) } }];
await build({ stdin: { contents: `export {GET,POST} from './app/api/webhooks/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/webhooks-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });
await build({ entryPoints: ['lib/webhooks.ts'], outfile: '.sites-runtime/webhooks-lib.mjs', bundle: true, platform: 'node', format: 'esm' });
await build({ stdin: { contents: `export {POST} from './app/api/system-service/route';`, resolveDir: process.cwd(), loader: 'ts' }, outfile: '.sites-runtime/system-service-route.mjs', bundle: true, platform: 'node', format: 'esm', plugins: plugin });

const keyBytes = new Uint8Array(32).fill(7);
const signingKey = btoa(String.fromCharCode(...keyBytes));
const dir = await mkdtemp(path.join(os.tmpdir(), 'aeroplan-wh-'));
const db = new LocalDatabase(path.join(dir, 'test.sqlite'));
const received = [];
let flakyCalls = 0;
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const status = req.url === '/fail' ? 500 : req.url === '/flaky' && flakyCalls++ === 0 ? 503 : 200;
    received.push({ url: req.url, headers: req.headers, body, status });
    res.statusCode = status; res.end('ok');
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
try {
  await migrate(db);
  const at = '2026-12-04T00:00:00.000Z';
  const ws = 'maintenance-department';
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(ws, 'SYNTHETIC', 'owner', at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('admin', ws, 'admin@example.test', 'admin', 'admin', 'active', at, at).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('planner', ws, 'planner@example.test', 'planner', 'planner', 'active', at, at).run();

  globalThis.__env = { DB: db, WEBHOOK_SIGNING_KEY: signingKey, SYSTEM_SERVICE_TOKEN: 'synthetic-only-service-token-01234567890123456789' };
  const route = await import('../.sites-runtime/webhooks-route.mjs');
  const lib = await import('../.sites-runtime/webhooks-lib.mjs');
  const service = await import('../.sites-runtime/system-service-route.mjs');

  function as(user) {
    globalThis.__headers = new Headers({ 'oai-authenticated-user-id': user, 'oai-authenticated-user-email': user + '@example.test' });
  }
  async function get(status = 200) {
    const res = await route.GET();
    const j = await res.json();
    assert.equal(res.status, status, 'webhooks GET: ' + JSON.stringify(j));
    return j;
  }
  async function post(body, status = 200) {
    const res = await route.POST(new Request('https://test.local/api/webhooks', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
    const j = await res.json();
    assert.equal(res.status, status, 'webhooks POST: ' + JSON.stringify(j));
    return j;
  }

  as('admin');
  let checks = 0;

  // 1. empty workspace lists the two supported events and reports no signing problem
  const initial = await get();
  assert.equal(initial.subscriptions.length, 0);
  assert.deepEqual(initial.events, ['etl.approved', 'return_package.signed']);
  assert.equal(initial.signingConfigured, true);
  checks++;

  // 2. admin creates a subscription to the local receiver
  const subscriber = await post({ action: 'save', name: 'Ops', url: `http://127.0.0.1:${port}/ok`, events: ['etl.approved'], reference: 'WH-REF' });
  assert.ok(subscriber.id);
  assert.ok(subscriber.secret);
  const opsSecret = lib.base64Bytes(subscriber.secret);
  const listed = await get();
  assert.equal(listed.subscriptions[0].data.secretConfigured, true);
  assert.equal(listed.subscriptions[0].data.secretSealed, undefined);
  assert.equal(listed.subscriptions[0].data.secret, undefined);
  assert.ok(!JSON.stringify(listed).includes(subscriber.secret));
  checks++;

  // 3. a planner cannot manage subscriptions
  as('planner');
  await post({ action: 'save', name: 'Nope', url: `http://127.0.0.1:${port}/ok`, events: ['etl.approved'] }, 403);
  checks++;
  as('admin');

  // 4. an event queues one delivery
  const emitted = await post({ action: 'emit', type: 'etl.approved', data: { aircraftId: 'ac1', flightReference: 'F-1' } });
  assert.equal(emitted.queued, 1);
  checks++;

  // 5. dispatch delivers and signs the request
  const dispatched = await post({ action: 'dispatch' });
  assert.equal(dispatched.delivered, 1);
  assert.equal(received.length, 1);
  const request = received[0];
  const signature = String(request.headers['x-aeroplan-signature'] || '');
  const eventId = String(request.headers['x-aeroplan-event-id'] || '');
  const timestamp = String(request.headers['x-aeroplan-timestamp'] || '');
  assert.equal(request.headers['x-aeroplan-event'], 'etl.approved');
  const verified = await lib.verifyWebhookSignature({ key: opsSecret, body: request.body, eventId, timestamp, signature, now: Number(timestamp) * 1000 });
  assert.equal(verified.valid, true, JSON.stringify(verified.problems));
  checks++;

  // 6. delivery state is persisted as delivered
  const afterOk = await get();
  const delivered = afterOk.deliveries.find((d) => d.eventId === emitted.eventId);
  assert.equal(delivered.state, 'delivered');
  assert.equal(delivered.lastStatus, 200);
  checks++;

  // 7. a failing receiver is recorded with attempts and HTTP status
  await post({ action: 'save', name: 'Failing', url: `http://127.0.0.1:${port}/fail`, events: ['return_package.signed'] });
  await post({ action: 'emit', type: 'return_package.signed', data: { aircraftId: 'ac1', digest: 'abc' } });
  const failedRun = await post({ action: 'dispatch' });
  assert.ok(failedRun.failed >= 1);
  const afterFail = await get();
  const failed = afterFail.deliveries.find((d) => d.type === 'return_package.signed');
  assert.equal(failed.state, 'failed');
  assert.equal(failed.lastStatus, 500);
  assert.equal(failed.attempts, 1);
  checks++;

  // 8. a failed delivery waits for its backoff, then succeeds on the automatic retry
  const failing = afterFail.subscriptions.find((s) => s.data.name === 'Failing');
  await post({ action: 'toggle', id: failing.id, etag: failing.etag, enabled: false });
  const flakySave = await post({ action: 'save', name: 'Flaky', url: `http://127.0.0.1:${port}/flaky`, events: ['return_package.signed'] });
  assert.ok(flakySave.secret);
  const flakyEmit = await post({ action: 'emit', type: 'return_package.signed', data: { aircraftId: 'ac3' } });
  const t0 = Date.now() + 1000;
  const firstTry = await lib.dispatchWebhooks(db, ws, { masterKey: keyBytes, now: t0, baseDelayMs: 60000 });
  assert.ok(firstTry.attempted >= 1);
  assert.equal(firstTry.retrying, 1);
  const failedFlaky = (await get()).deliveries.find((d) => d.eventId === flakyEmit.eventId);
  assert.equal(failedFlaky.state, 'failed');
  assert.equal(failedFlaky.attempts, 1);
  assert.equal(failedFlaky.exhausted, false);
  const retryAt = Date.parse(failedFlaky.nextAttemptAt);
  assert.ok(retryAt >= t0 + 60000, 'next attempt must respect the backoff');
  checks++;

  // 9. before the backoff expires the delivery is not attempted again
  await lib.dispatchWebhooks(db, ws, { masterKey: keyBytes, now: t0 + 1000, baseDelayMs: 60000 });
  const stillWaiting = (await get()).deliveries.find((d) => d.eventId === flakyEmit.eventId);
  assert.equal(stillWaiting.attempts, 1);
  checks++;

  // 10. once due, the scheduled retry reaches the receiver and succeeds
  const retry = await lib.dispatchWebhooks(db, ws, { masterKey: keyBytes, now: retryAt + 1, baseDelayMs: 60000 });
  assert.ok(retry.delivered >= 1);
  const healed = (await get()).deliveries.find((d) => d.eventId === flakyEmit.eventId);
  assert.equal(healed.state, 'delivered');
  assert.equal(healed.attempts, 2);
  assert.equal(healed.nextAttemptAt, null);
  const flakyRequests = received.filter((r) => r.url === '/flaky');
  assert.equal(flakyRequests.length, 2);
  const healedRequest = flakyRequests[1];
  const healedSignature = await lib.verifyWebhookSignature({ key: lib.base64Bytes(flakySave.secret), body: healedRequest.body, eventId: String(healedRequest.headers['x-aeroplan-event-id'] || ''), timestamp: String(healedRequest.headers['x-aeroplan-timestamp'] || ''), signature: String(healedRequest.headers['x-aeroplan-signature'] || ''), now: Number(healedRequest.headers['x-aeroplan-timestamp']) * 1000 });
  assert.equal(healedSignature.valid, true, JSON.stringify(healedSignature.problems));
  checks++;

  // 11. disabling a subscription stops new deliveries
  const subscription = afterFail.subscriptions.find((s) => s.data.name === 'Ops');
  await post({ action: 'toggle', id: subscription.id, etag: subscription.etag, enabled: false });
  const skipped = await post({ action: 'emit', type: 'etl.approved', data: { aircraftId: 'ac2' } });
  assert.equal(skipped.queued, 0);
  checks++;

  // 12. without a signing key nothing is dispatched
  delete globalThis.__env.WEBHOOK_SIGNING_KEY;
  await post({ action: 'dispatch' }, 400);
  globalThis.__env.WEBHOOK_SIGNING_KEY = signingKey;
  checks++;

  // 13. unknown event types are refused
  await post({ action: 'emit', type: 'aircraft.deleted', data: {} }, 400);
  checks++;

  // 14. rotating a subscription replaces its secret; the old one stops verifying
  const flakySub = (await get()).subscriptions.find((s) => s.data.name === 'Flaky');
  const rotated = await post({ action: 'rotate', id: flakySub.id, etag: flakySub.etag });
  assert.ok(rotated.secret);
  assert.notEqual(rotated.secret, flakySave.secret);
  assert.equal(rotated.secretKeyId.length, 16);
  const rotatedList = await get();
  const flakyListed = rotatedList.subscriptions.find((s) => s.id === flakySub.id);
  assert.equal(flakyListed.data.secretKeyId, rotated.secretKeyId);
  assert.equal(flakyListed.data.secretSealed, undefined);
  assert.equal(flakyListed.data.secretConfigured, true);
  await post({ action: 'emit', type: 'return_package.signed', data: { aircraftId: 'ac5' } });
  const rotatedRun = await lib.dispatchWebhooks(db, ws, { masterKey: keyBytes });
  assert.ok(rotatedRun.delivered >= 1);
  const rotatedRequest = received.filter((r) => r.url === '/flaky').pop();
  const rotatedSignature = String(rotatedRequest.headers['x-aeroplan-signature'] || '');
  const rotatedTimestamp = String(rotatedRequest.headers['x-aeroplan-timestamp'] || '');
  const rotatedEventId = String(rotatedRequest.headers['x-aeroplan-event-id'] || '');
  const newVerdict = await lib.verifyWebhookSignature({ key: lib.base64Bytes(rotated.secret), body: rotatedRequest.body, eventId: rotatedEventId, timestamp: rotatedTimestamp, signature: rotatedSignature, now: Number(rotatedTimestamp) * 1000 });
  assert.equal(newVerdict.valid, true, JSON.stringify(newVerdict.problems));
  const oldVerdict = await lib.verifyWebhookSignature({ key: lib.base64Bytes(flakySave.secret), body: rotatedRequest.body, eventId: rotatedEventId, timestamp: rotatedTimestamp, signature: rotatedSignature, now: Number(rotatedTimestamp) * 1000 });
  assert.equal(oldVerdict.valid, false);
  checks += 3;

  // 15. the scheduler entry point dispatches due deliveries with the same signing key
  const beforeFlaky = received.filter((r) => r.url === '/flaky').length;
  await post({ action: 'emit', type: 'return_package.signed', data: { aircraftId: 'ac4' } });
  const tick = await service.POST(new Request('https://test.local/api/system-service', { method: 'POST', headers: { origin: 'https://test.local', 'Content-Type': 'application/json', authorization: 'Bearer ' + globalThis.__env.SYSTEM_SERVICE_TOKEN, 'x-aeroplan-epoch': 'initial' }, body: JSON.stringify({ action: 'dispatch-webhooks' }) }));
  const tickBody = await tick.json();
  assert.equal(tick.status, 200, JSON.stringify(tickBody));
  assert.ok(tickBody.delivered >= 1);
  assert.equal(received.filter((r) => r.url === '/flaky').length, beforeFlaky + 1);
  checks++;

  console.log(`${checks} webhook integration checks passed.`);
} finally {
  server.close();
  db.close();
  await rm(dir, { recursive: true, force: true, maxRetries:5, retryDelay:100});
}
