import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { mkdir } from 'node:fs/promises';

const idb = new IDBFactory();
globalThis.indexedDB = idb;
globalThis.IDBKeyRange = IDBKeyRange;
const ls = new Map();
globalThis.localStorage = {
  getItem: (k) => (ls.has(k) ? ls.get(k) : null),
  setItem: (k, v) => ls.set(k, String(v)),
  removeItem: (k) => ls.delete(k),
};

await mkdir('.sites-runtime', { recursive: true });
await build({ entryPoints: ['app/components/etl-outbox-store.ts'], outfile: '.sites-runtime/etl-outbox-store.mjs', bundle: true, platform: 'node', format: 'esm' });
const S = await import('../.sites-runtime/etl-outbox-store.mjs');
let checks = 0;

const entry = (id) => ({ id, body: { action: 'save', data: { flightReference: 'F-' + id } }, idempotencyKey: id, createdAt: 1, attempts: 0, status: 'pending' });

// 1. IndexedDB store round-trip survives a new store handle (durable, not in-memory)
{
  const store = S.createEtlOutboxStore();
  await store.put(entry('q1'));
  await store.put(entry('q2'));
  const reopened = S.createEtlOutboxStore();
  const all = await reopened.getAll();
  assert.equal(all.length, 2);
  assert.deepEqual(all.map((e) => e.id).sort(), ['q1', 'q2']);
  checks++;
}

// 2. put replaces the same entry id, remove deletes it
{
  const store = S.createEtlOutboxStore();
  await store.put({ ...entry('q1'), attempts: 3 });
  const all = await store.getAll();
  assert.equal(all.find((e) => e.id === 'q1').attempts, 3);
  await store.remove('q1');
  assert.deepEqual((await store.getAll()).map((e) => e.id), ['q2']);
  checks++;
}

// 3. last-list cache round-trips items and aircraft
{
  assert.equal(S.readEtlCache(), null);
  S.writeEtlCache({ items: [{ id: 'r1', data: { flightReference: 'F-1' } }], aircraft: [{ id: 'a1', data: { name: 'SYN-A' } }] });
  const cached = S.readEtlCache();
  assert.equal(cached.items.length, 1);
  assert.equal(cached.items[0].data.flightReference, 'F-1');
  assert.equal(cached.aircraft[0].data.name, 'SYN-A');
  assert.ok(cached.cachedAt);
  checks++;
}

// 4. corrupt cache is ignored instead of breaking the screen
{
  globalThis.localStorage.setItem('aeroplan-etl-cache-v1', '{not json');
  assert.equal(S.readEtlCache(), null);
  checks++;
}

// 5. localStorage store is used when IndexedDB is unavailable
{
  const saved = globalThis.indexedDB;
  delete globalThis.indexedDB;
  const store = S.createEtlOutboxStore();
  await store.put(entry('ls1'));
  const reopened = S.createEtlOutboxStore();
  assert.deepEqual((await reopened.getAll()).map((e) => e.id), ['ls1']);
  await reopened.remove('ls1');
  assert.equal((await store.getAll()).length, 0);
  globalThis.indexedDB = saved;
  checks++;
}

// 6. a full storage quota never throws out of the cache writer
{
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  S.writeEtlCache({ items: [], aircraft: [] });
  checks++;
}

console.log(`${checks} etl outbox store checks passed.`);
