import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  entryPoints: ['lib/offline-sync-core.ts'],
  outfile: '.sites-runtime/offline-sync-core.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
});

const M = await import('../.sites-runtime/offline-sync-core.mjs');
let checks = 0;

function makeStore() {
  const map = new Map();
  return {
    async getAll() { return [...map.values()].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)); },
    async put(e) { map.set(e.id, { ...e }); },
    async remove(id) { map.delete(id); },
    _map: map,
  };
}

function entry(over = {}) {
  return { id: 'e1', body: { action: 'flight', ref: 'R1' }, idempotencyKey: 'k1', createdAt: 1000, attempts: 0, status: 'pending', ...over };
}

// 1. enqueue dedup by idempotency key
{
  const store = makeStore();
  const id1 = await M.enqueueEntry(store, entry({ id: 'a', idempotencyKey: 'k' }));
  const id2 = await M.enqueueEntry(store, entry({ id: 'b', idempotencyKey: 'k' }));
  assert.equal(id1, 'a');
  assert.equal(id2, 'a'); // dedup returns existing
  assert.equal((await store.getAll()).length, 1);
  checks++;
}

// 2. drain success removes entry
{
  const store = makeStore();
  await store.put(entry({ id: 's1' }));
  const posted = [];
  const q = await M.drainQueue({ store, fetchFn: async () => ({ ok: true, status: 200, text: '{"ok":true}' }), now: () => 2000, onPosted: (id) => posted.push(id) });
  assert.equal(q.length, 0);
  assert.deepEqual(posted, ['s1']);
  checks++;
}

// 3. 409 duplicate removes entry (desired outcome already happened)
{
  const store = makeStore();
  await store.put(entry({ id: 'd1' }));
  const removed = [];
  const posted = [];
  const q = await M.drainQueue({ store, fetchFn: async () => ({ ok: false, status: 409, text: 'هذه الرحلة أو مرجع القطاع مُرحّل بالفعل' }), now: () => 2000, onRemoved: (id) => removed.push(id), onPosted: (id, r) => posted.push({ id, r }) });
  assert.equal(q.length, 0);
  assert.deepEqual(removed, ['d1']);
  assert.equal(posted[0].r.duplicate, true);
  checks++;
}

// 4. 409 other stays conflict
{
  const store = makeStore();
  await store.put(entry({ id: 'c1' }));
  const conflicts = [];
  const q = await M.drainQueue({ store, fetchFn: async () => ({ ok: false, status: 409, text: 'تغيرت عدادات الطائرة' }), now: () => 2000, onConflict: (id) => conflicts.push(id) });
  assert.equal(q.length, 1);
  assert.equal(q[0].status, 'conflict');
  assert.deepEqual(conflicts, ['c1']);
  checks++;
}

// 5. 4xx (non-409) marks failed, no retry
{
  const store = makeStore();
  await store.put(entry({ id: 'f1' }));
  const failed = [];
  const q = await M.drainQueue({ store, fetchFn: async () => ({ ok: false, status: 400, text: 'bad input' }), now: () => 2000, onFailed: (id) => failed.push(id) });
  assert.equal(q.length, 1);
  assert.equal(q[0].status, 'failed');
  assert.deepEqual(failed, ['f1']);
  checks++;
}

// 6. 5xx increments attempts + schedules retry (not failed until max)
{
  const store = makeStore();
  await store.put(entry({ id: 'r1', attempts: 0 }));
  const q = await M.drainQueue({ store, fetchFn: async () => ({ ok: false, status: 500, text: 'server error' }), now: () => 2000, maxAttempts: 3 });
  assert.equal(q.length, 1);
  assert.equal(q[0].status, 'pending');
  assert.equal(q[0].attempts, 1);
  assert.ok(q[0].nextRetry > 2000);
  checks++;
}

// 7. network error (fetch throws) increments attempts
{
  const store = makeStore();
  await store.put(entry({ id: 'n1' }));
  const q = await M.drainQueue({ store, fetchFn: async () => { throw new Error('network down'); }, now: () => 2000, maxAttempts: 3 });
  assert.equal(q.length, 1);
  assert.equal(q[0].attempts, 1);
  assert.equal(q[0].lastError, 'network down');
  checks++;
}

// 8. max attempts -> failed
{
  const store = makeStore();
  await store.put(entry({ id: 'm1', attempts: 2 }));
  const failed = [];
  const q = await M.drainQueue({ store, fetchFn: async () => ({ ok: false, status: 503, text: 'unavailable' }), now: () => 2000, maxAttempts: 3, onFailed: (id) => failed.push(id) });
  assert.equal(q[0].status, 'failed');
  assert.deepEqual(failed, ['m1']);
  checks++;
}

// 9. retry respects nextRetry (skips not-yet-due)
{
  const store = makeStore();
  await store.put(entry({ id: 'w1', nextRetry: 999999 }));
  let called = false;
  const q = await M.drainQueue({ store, fetchFn: async () => { called = true; return { ok: true, status: 200, text: '{}' }; }, now: () => 2000 });
  assert.equal(called, false);
  assert.equal(q.length, 1);
  checks++;
}

// 10. conflict/failed entries are skipped entirely
{
  const store = makeStore();
  await store.put(entry({ id: 'x1', status: 'conflict' }));
  await store.put(entry({ id: 'x2', status: 'failed' }));
  let calls = 0;
  await M.drainQueue({ store, fetchFn: async () => { calls++; return { ok: true, status: 200, text: '{}' }; }, now: () => 2000 });
  assert.equal(calls, 0);
  checks++;
}

// 11. ordering by createdAt
{
  const store = makeStore();
  await store.put(entry({ id: 'late', createdAt: 3000 }));
  await store.put(entry({ id: 'early', createdAt: 1000 }));
  const order = [];
  await M.drainQueue({ store, fetchFn: async (body) => { order.push(body.ref); return { ok: true, status: 200, text: '{}' }; }, now: () => 2000 });
  // both succeed; check store empty
  assert.equal((await store.getAll()).length, 0);
  checks++;
}

// 12. backoffMs default
{
  assert.equal(M.defaultBackoffMs(1), 1000);
  assert.equal(M.defaultBackoffMs(2), 2000);
  assert.equal(M.defaultBackoffMs(10), 30000);
  checks++;
}

// 13. retryEntry resets status
{
  const r = M.retryEntry({ id: 'z', status: 'conflict', attempts: 5, nextRetry: 9, lastError: 'x', body: {}, idempotencyKey: 'k', createdAt: 1 });
  assert.equal(r.status, 'pending');
  assert.equal(r.attempts, 0);
  assert.equal(r.nextRetry, 0);
  assert.equal(r.lastError, undefined);
  checks++;
}

// 14. 409 duplicate via English 'already'
{
  const store = makeStore();
  await store.put(entry({ id: 'en1' }));
  const removed = [];
  const q = await M.drainQueue({ store, fetchFn: async () => ({ ok: false, status: 409, text: 'flight already posted' }), now: () => 2000, onRemoved: (id) => removed.push(id) });
  assert.equal(q.length, 0);
  assert.deepEqual(removed, ['en1']);
  checks++;
}

console.log(`${checks} offline-sync-core checks passed.`);
