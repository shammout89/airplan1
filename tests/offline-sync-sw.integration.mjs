import assert from 'node:assert/strict';
import { JSDOM } from '../node_modules/jsdom/lib/api.js';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { readFileSync } from 'node:fs';

const swCode = readFileSync('public/sw.js', 'utf8');

function makeEnv(fetchImpl) {
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost/', runScripts: 'dangerously' });
  const w = dom.window;
  w.indexedDB = new IDBFactory();
  w.IDBKeyRange = IDBKeyRange;
  const cacheStore = new Map();
  w.caches = {
    open: async () => ({ addAll: async () => {}, match: async (req) => cacheStore.get(String(req)), put: async (req, res) => { cacheStore.set(String(req), res); } }),
    keys: async () => [],
    delete: async () => true,
  };
  w.fetch = async (...args) => {
    const r = await fetchImpl(...args);
    if (!r.text) r.text = async () => '';
    if (!r.json) r.json = async () => { try { return JSON.parse(await r.text()); } catch { return {}; } };
    return r;
  };
  const syncCalls = [];
  const notifications = [];
  w.registration = { sync: { register: async (tag) => { syncCalls.push(tag); } } };
  w.navigator.serviceWorker = { ready: Promise.resolve({ active: null }) };
  w.clients = { matchAll: async () => [{ postMessage: (m) => notifications.push(m) }] };
  w.self.registration = w.registration;
  // load SW
  const script = w.document.createElement('script');
  script.textContent = swCode;
  w.document.body.appendChild(script);
  return { dom, w, syncCalls, notifications };
}

function makeSource() {
  const messages = [];
  return { postMessage: (m) => messages.push(m), messages };
}

async function send(w, source, data) {
  return new Promise((resolve) => {
    const event = new w.MessageEvent('message', { data, source });
    w.dispatchEvent(event);
    setTimeout(resolve, 80);
  });
}

let checks = 0;

// Test 1: enqueue + GET_QUEUE
{
  const { w, notifications } = makeEnv(async () => ({ ok: true, status: 200, text: async () => '{}' }));
  const source = makeSource();
  await send(w, source, { type: 'ENQUEUE_FLIGHT', entry: { id: 'q1', body: { action: 'flight', ref: 'R1' }, idempotencyKey: 'k1', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  assert.ok(source.messages.some(m => m.type === 'ENQUEUED' && m.id === 'q1'), 'ENQUEUED reply');
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const qmsg = src2.messages.find(m => m.type === 'QUEUE');
  assert.ok(qmsg, 'QUEUE reply');
  assert.equal(qmsg.queue.length, 1);
  assert.equal(qmsg.queue[0].id, 'q1');
  checks++;
  console.log('Test1 enqueue+get passed');
}

// Test 2: dedup
{
  const { w, notifications } = makeEnv(async () => ({ ok: true, status: 200, text: async () => '{}' }));
  const s1 = makeSource();
  await send(w, s1, { type: 'ENQUEUE_FLIGHT', entry: { id: 'a', body: { action: 'flight' }, idempotencyKey: 'dup', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const s2 = makeSource();
  await send(w, s2, { type: 'ENQUEUE_FLIGHT', entry: { id: 'b', body: { action: 'flight' }, idempotencyKey: 'dup', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const src = makeSource();
  await send(w, src, { type: 'GET_QUEUE' });
  const qmsg = src.messages.find(m => m.type === 'QUEUE');
  assert.equal(qmsg.queue.length, 1, 'dedup keeps one');
  checks++;
  console.log('Test2 dedup passed');
}

// Test 3: DRAIN success
{
  const { w, notifications } = makeEnv(async () => ({ ok: true, status: 200, text: async () => '{"ok":true}' }));
  const s = makeSource();
  await send(w, s, { type: 'ENQUEUE_FLIGHT', entry: { id: 'ok1', body: { action: 'flight' }, idempotencyKey: 'k-ok', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const src = makeSource();
  await send(w, src, { type: 'DRAIN' });
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const qmsg = src2.messages.find(m => m.type === 'QUEUE');
  assert.equal(qmsg.queue.length, 0, 'drained');
  assert.ok(notifications.some(m => m.type === 'FLIGHT_POSTED' && m.id === 'ok1'));
  checks++;
  console.log('Test3 drain success passed');
}

// Test 4: 409 duplicate removes
{
  const { w, notifications } = makeEnv(async () => ({ ok: false, status: 409, text: async () => 'هذه الرحلة أو مرجع القطاع مُرحّل بالفعل' }));
  const s = makeSource();
  await send(w, s, { type: 'ENQUEUE_FLIGHT', entry: { id: 'dup1', body: { action: 'flight' }, idempotencyKey: 'k-dup', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const src = makeSource();
  await send(w, src, { type: 'DRAIN' });
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const qmsg = src2.messages.find(m => m.type === 'QUEUE');
  assert.equal(qmsg.queue.length, 0, 'duplicate removed');
  assert.ok(notifications.some(m => m.type === 'FLIGHT_POSTED' && m.id === 'dup1'));
  checks++;
  console.log('Test4 409-duplicate passed');
}

// Test 5: 409 other -> conflict
{
  const { w, notifications } = makeEnv(async () => ({ ok: false, status: 409, text: async () => 'تغيرت عدادات الطائرة' }));
  const s = makeSource();
  await send(w, s, { type: 'ENQUEUE_FLIGHT', entry: { id: 'conf1', body: { action: 'flight' }, idempotencyKey: 'k-conf', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const src = makeSource();
  await send(w, src, { type: 'DRAIN' });
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const qmsg = src2.messages.find(m => m.type === 'QUEUE');
  assert.equal(qmsg.queue.length, 1);
  assert.equal(qmsg.queue[0].status, 'conflict');
  assert.ok(notifications.some(m => m.type === 'FLIGHT_CONFLICT' && m.id === 'conf1'));
  checks++;
  console.log('Test5 conflict passed');
}

// Test 6: network error increments attempts
{
  const { w, notifications } = makeEnv(async () => { throw new Error('network down'); });
  const s = makeSource();
  await send(w, s, { type: 'ENQUEUE_FLIGHT', entry: { id: 'net1', body: { action: 'flight' }, idempotencyKey: 'k-net', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const src = makeSource();
  await send(w, src, { type: 'DRAIN' });
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const qmsg = src2.messages.find(m => m.type === 'QUEUE');
  assert.equal(qmsg.queue.length, 1);
  assert.equal(qmsg.queue[0].attempts, 1);
  assert.ok(qmsg.queue[0].nextRetry > 0);
  checks++;
  console.log('Test6 network retry passed');
}

// Test 7: 4xx failed
{
  const { w, notifications } = makeEnv(async () => ({ ok: false, status: 400, text: async () => 'bad input' }));
  const s = makeSource();
  await send(w, s, { type: 'ENQUEUE_FLIGHT', entry: { id: 'bad1', body: { action: 'flight' }, idempotencyKey: 'k-bad', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const src = makeSource();
  await send(w, src, { type: 'DRAIN' });
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const qmsg = src2.messages.find(m => m.type === 'QUEUE');
  assert.equal(qmsg.queue.length, 1);
  assert.equal(qmsg.queue[0].status, 'failed');
  checks++;
  console.log('Test7 4xx failed passed');
}

// Test 8: 5xx schedules retry with increasing backoff (attempts tracked)
{
  const { w, notifications } = makeEnv(async () => ({ ok: false, status: 500, text: async () => 'server error' }));
  const s = makeSource();
  await send(w, s, { type: 'ENQUEUE_FLIGHT', entry: { id: 'srv1', body: { action: 'flight' }, idempotencyKey: 'k-srv', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const src = makeSource();
  await send(w, src, { type: 'DRAIN' });
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const qmsg = src2.messages.find(m => m.type === 'QUEUE');
  assert.equal(qmsg.queue.length, 1);
  assert.equal(qmsg.queue[0].status, 'pending');
  assert.equal(qmsg.queue[0].attempts, 1);
  assert.ok(qmsg.queue[0].nextRetry > 0);
  checks++;
  console.log('Test8 5xx retry passed');
}

// Test 9: RETRY_ALL resets conflict and drains
{
  const { w, notifications } = makeEnv(async () => ({ ok: true, status: 200, text: async () => '{}' }));
  const s = makeSource();
  await send(w, s, { type: 'ENQUEUE_FLIGHT', entry: { id: 'rc1', body: { action: 'flight' }, idempotencyKey: 'k-rc', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  // make it conflict first by re-enqueue? Instead set conflict via manual DB not possible; test REMOVE
  const src = makeSource();
  await send(w, src, { type: 'REMOVE', id: 'rc1' });
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const qmsg = src2.messages.find(m => m.type === 'QUEUE');
  assert.equal(qmsg.queue.length, 0);
  checks++;
  console.log('Test9 remove passed');
}

// Test 10: RETRY_ALL resets conflict then drains when fetch succeeds
{
  let mode = 'conflict';
  const { w, notifications } = makeEnv(async () => {
    if (mode === 'conflict') return { ok: false, status: 409, text: async () => '����� ������ �������' };
    return { ok: true, status: 200, text: async () => '{}' };
  });
  const s = makeSource();
  await send(w, s, { type: 'ENQUEUE_FLIGHT', entry: { id: 'rt1', body: { action: 'flight' }, idempotencyKey: 'k-rt', createdAt: Date.now(), attempts: 0, status: 'pending' } });
  const src = makeSource();
  await send(w, src, { type: 'DRAIN' });
  const src2 = makeSource();
  await send(w, src2, { type: 'GET_QUEUE' });
  const q1 = src2.messages.find(m => m.type === 'QUEUE');
  assert.equal(q1.queue[0].status, 'conflict');
  // flip fetch to success, then RETRY_ALL
  mode = 'ok';
  const src3 = makeSource();
  await send(w, src3, { type: 'RETRY_ALL' });
  const q2msg = src3.messages.find(m => m.type === 'QUEUE');
  assert.ok(q2msg, 'RETRY_ALL reply');
  assert.equal(q2msg.queue.length, 0, 'drained after retry');
  assert.ok(notifications.some(m => m.type === 'FLIGHT_POSTED' && m.id === 'rt1'));
  checks++;
  console.log('Test10 RETRY_ALL passed');
}

console.log(`${checks} SW integration checks passed.`);
