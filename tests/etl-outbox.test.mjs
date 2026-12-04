import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({ entryPoints: ['lib/etl-outbox.ts'], outfile: '.sites-runtime/etl-outbox.mjs', bundle: true, platform: 'node', format: 'esm' });
const M = await import('../.sites-runtime/etl-outbox.mjs');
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

const draft = (over = {}) => ({
  aircraftId: 'a1',
  flightReference: 'F-100',
  flightDate: '2026-12-04',
  defects: [],
  deferrals: [],
  notes: 'workshop draft',
  ...over,
});

// 1. queued body is an idempotent save carrying the key into the record
{
  const entry = M.etlQueueEntry({ data: draft() }, 'key-1', 1000);
  assert.equal(entry.id, 'key-1');
  assert.equal(entry.status, 'pending');
  assert.equal(entry.attempts, 0);
  assert.equal(entry.body.action, 'save');
  assert.equal(entry.body.idempotencyKey, 'key-1');
  assert.equal(entry.body.data.clientRequestId, 'key-1');
  assert.equal(entry.body.data.flightReference, 'F-100');
  assert.equal(entry.body.id, undefined);
  assert.equal(entry.body.etag, undefined);
  checks++;
}

// 2. editing an existing draft keeps id and etag for the replay
{
  const entry = M.etlQueueEntry({ data: draft(), id: 'row-1', etag: 'tag-1' }, 'key-2', 1000);
  assert.equal(entry.body.id, 'row-1');
  assert.equal(entry.body.etag, 'tag-1');
  checks++;
}

// 3. enqueue stores one entry and reports no duplicate
{
  const store = makeStore();
  const { entry, deduped } = await M.enqueueEtlSave(store, { data: draft() }, 'key-3', 1000);
  assert.equal(deduped, false);
  assert.equal((await store.getAll()).length, 1);
  assert.equal((await store.getAll())[0].id, entry.id);
  checks++;
}

// 4. enqueue dedups on the same key
{
  const store = makeStore();
  await M.enqueueEtlSave(store, { data: draft() }, 'key-4', 1000);
  const again = await M.enqueueEtlSave(store, { data: draft({ notes: 'edited' }) }, 'key-4', 2000);
  assert.equal(again.deduped, true);
  assert.equal((await store.getAll()).length, 1);
  checks++;
}

// 5. generated keys are unique
{
  const a = M.etlIdempotencyKey(), b = M.etlIdempotencyKey();
  assert.ok(a && b && a !== b);
  checks++;
}

// 6. drain posts the stored body and removes a successful entry
{
  const store = makeStore();
  await M.enqueueEtlSave(store, { data: draft() }, 'key-6', 1000);
  const posted = [];
  const q = await M.drainEtlOutbox({
    store,
    post: async (body) => { posted.push(body); return { ok: true, status: 200, text: '{"id":"row-1"}' }; },
    now: () => 2000,
  });
  assert.equal(q.length, 0);
  assert.equal(posted.length, 1);
  assert.equal(posted[0].action, 'save');
  assert.equal(posted[0].data.clientRequestId, 'key-6');
  checks++;
}

// 7. a version conflict stays in the queue as conflict
{
  const store = makeStore();
  await M.enqueueEtlSave(store, { data: draft(), id: 'row-1', etag: 'old' }, 'key-7', 1000);
  const conflicts = [];
  const q = await M.drainEtlOutbox({
    store,
    post: async () => ({ ok: false, status: 409, text: '{"error":"تغير السجل؛ حدّث الصفحة"}' }),
    now: () => 2000,
    onConflict: (id) => conflicts.push(id),
  });
  assert.equal(q.length, 1);
  assert.equal(q[0].status, 'conflict');
  assert.deepEqual(conflicts, ['key-7']);
  checks++;
}

// 8. a rejected draft is marked failed and not retried automatically
{
  const store = makeStore();
  await M.enqueueEtlSave(store, { data: draft() }, 'key-8', 1000);
  let calls = 0;
  const q = await M.drainEtlOutbox({
    store,
    post: async () => { calls++; return { ok: false, status: 400, text: '{"error":"أدخل مرجع الرحلة"}' }; },
    now: () => 2000,
  });
  assert.equal(q[0].status, 'failed');
  await M.drainEtlOutbox({ store, post: async () => { calls++; return { ok: true, status: 200, text: '{}' }; }, now: () => 2000 });
  assert.equal(calls, 1);
  checks++;
}

// 9. a server error keeps the entry pending with a backoff
{
  const store = makeStore();
  await M.enqueueEtlSave(store, { data: draft() }, 'key-9', 1000);
  const q = await M.drainEtlOutbox({ store, post: async () => ({ ok: false, status: 503, text: 'unavailable' }), now: () => 2000 });
  assert.equal(q.length, 1);
  assert.equal(q[0].status, 'pending');
  assert.equal(q[0].attempts, 1);
  assert.ok(q[0].nextRetry > 2000);
  checks++;
}

// 10. a network failure keeps the draft for the next online sync
{
  const store = makeStore();
  await M.enqueueEtlSave(store, { data: draft() }, 'key-10', 1000);
  const q = await M.drainEtlOutbox({ store, post: async () => { throw new Error('network down'); }, now: () => 2000 });
  assert.equal(q.length, 1);
  assert.equal(q[0].attempts, 1);
  assert.equal(q[0].lastError, 'network down');
  checks++;
}

// 11. summary counts by status
{
  const entries = [
    { status: 'pending' },
    { status: 'pending' },
    { status: 'conflict' },
    { status: 'failed' },
  ];
  assert.deepEqual(M.summarizeEtlOutbox(entries), { total: 4, pending: 2, conflicts: 1, failed: 1 });
  assert.deepEqual(M.summarizeEtlOutbox([]), { total: 0, pending: 0, conflicts: 0, failed: 0 });
  checks++;
}

// 12. retry resets the failure state but keeps the idempotency key
{
  const store = makeStore();
  await M.enqueueEtlSave(store, { data: draft() }, 'key-12', 1000);
  const [failed] = await M.drainEtlOutbox({ store, post: async () => ({ ok: false, status: 400, text: '{"error":"bad"}' }), now: () => 2000 });
  assert.equal(failed.status, 'failed');
  const retried = M.retryEtlEntry(failed);
  assert.equal(retried.status, 'pending');
  assert.equal(retried.attempts, 0);
  assert.equal(retried.idempotencyKey, 'key-12');
  assert.equal(retried.body.data.clientRequestId, 'key-12');
  checks++;
}

// 13. server 409 duplicate (already persisted) clears the entry
{
  const store = makeStore();
  await M.enqueueEtlSave(store, { data: draft() }, 'key-13', 1000);
  const posted = [];
  const q = await M.drainEtlOutbox({
    store,
    post: async () => ({ ok: false, status: 409, text: '{"error":"already saved"}' }),
    now: () => 2000,
    onPosted: (id, r) => posted.push({ id, r }),
  });
  assert.equal(q.length, 0);
  assert.equal(posted[0].r.duplicate, true);
  checks++;
}

console.log(`${checks} etl outbox checks passed.`);
