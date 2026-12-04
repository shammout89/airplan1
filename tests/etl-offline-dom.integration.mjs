// DOM simulation of the eTL offline screen: an offline save enters the local outbox,
// reconnect sync posts the same payload and empties the queue, and a duplicate send
// leaves a single server record thanks to the idempotency key.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
import React, { act } from 'react';
import { JSDOM } from 'jsdom';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';

// Durable browser storage polyfills for jsdom.
const idb = new IDBFactory();
const ls = new Map();
const indexedDB = idb;
const localStorage = {
  getItem: (k) => (ls.has(k) ? ls.get(k) : null),
  setItem: (k, v) => ls.set(k, String(v)),
  removeItem: (k) => ls.delete(k),
};

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: {
    contents: `
      import React from 'react';
      import { LanguageProvider } from './app/components/LanguageProvider';
      import ElectronicTechnicalLog from './app/components/ElectronicTechnicalLog';
      export function Probe({ permissions, onChanged }) {
        return React.createElement(LanguageProvider, null,
          React.createElement(ElectronicTechnicalLog, { permissions, onChanged }));
      }
    `,
    resolveDir: process.cwd(),
    loader: 'tsx',
  },
  outfile: '.sites-runtime/etl-offline-dom-probe.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  external: ['react', 'react-dom'],
});

const dom = new JSDOM('<!doctype html><html dir="rtl" lang="ar"><head></head><body><div id="root"></div></body></html>', { url: 'https://test.local/', pretendToBeVisual: true });
const win = dom.window;

// Expose browser globals.
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'HTMLButtonElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'Element', 'Node', 'Text', 'Document', 'Event', 'EventTarget', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'InputEvent', 'MutationObserver', 'AbortController', 'AbortSignal']) {
  Object.defineProperty(globalThis, name, { value: name === 'window' ? win : name === 'document' ? win.document : win[name], configurable: true, writable: true });
}
globalThis.indexedDB = indexedDB;
globalThis.IDBKeyRange = IDBKeyRange;
globalThis.localStorage = localStorage;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.getComputedStyle = win.getComputedStyle.bind(win);
globalThis.requestAnimationFrame = win.requestAnimationFrame.bind(win);
globalThis.cancelAnimationFrame = win.cancelAnimationFrame.bind(win);
win.matchMedia = () => ({ matches: false, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } });
win.HTMLElement.prototype.scrollIntoView = function () { };
win.HTMLElement.prototype.scrollTo = function () { };

// Controllable connectivity.
let online = false;
Object.defineProperty(win.navigator, 'onLine', { get: () => online, configurable: true });
Object.defineProperty(globalThis.navigator, 'onLine', { get: () => online, configurable: true });

// Server-side store for idempotency simulation.
const serverRecords = new Map(); // clientRequestId -> { id, etag, state }
let postCount = 0;
const postedBodies = [];

globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  if (u === '/api/etl' && (!init.method || init.method === 'GET')) {
    return new Response(JSON.stringify({ items: [], aircraft: [{ id: 'a1', data: { name: 'SYN-A' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  if (u === '/api/etl' && init.method === 'POST') {
    postCount++;
    const body = JSON.parse(init.body);
    postedBodies.push(body);
    const key = (typeof body.idempotencyKey === 'string' ? body.idempotencyKey : '').trim();
    if (key && serverRecords.has(key)) {
      const prior = serverRecords.get(key);
      return new Response(JSON.stringify({ id: prior.id, etag: prior.etag, state: prior.state, duplicate: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    const id = 'row-' + (serverRecords.size + 1);
    const rec = { id, etag: id + '-etag', state: 'draft' };
    if (key) serverRecords.set(key, rec);
    // also track by clientRequestId
    const cr = body?.data?.clientRequestId;
    if (cr && !serverRecords.has('cr:' + cr)) serverRecords.set('cr:' + cr, rec);
    return new Response(JSON.stringify({ id: rec.id, etag: rec.etag, state: rec.state }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  throw new Error('Unexpected fetch URL ' + u);
};

const { Probe } = await import('../.sites-runtime/etl-offline-dom-probe.mjs');
const { createRoot } = await import('react-dom/client');
const { getByRole, getByLabelText, fireEvent, waitFor } = await import('@testing-library/dom');

const root = createRoot(win.document.getElementById('root'));
let checks = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const ok = (v, m) => { assert.ok(v, m); checks++; };

try {
  await act(async () => { root.render(React.createElement(Probe, { permissions: ['manage_technical'], onChanged: async () => { } })); });
  // initial load while offline
  await waitFor(() => win.document.querySelector('button.primary'), { timeout: 3000 });

  // 1. Open new eTL dialog
  const newBtn = getByRole(win.document.body, 'button', { name: /إدخال eTL جديد/ });
  await act(async () => { fireEvent.click(newBtn); });
  await waitFor(() => win.document.querySelector('.overlay .modal'), { timeout: 3000 });

  // 2. Fill form
  const dialog = win.document.querySelector('.overlay .modal');
  const aircraftSelect = getByLabelText(dialog, /الطائرة/);
  await act(async () => { fireEvent.change(aircraftSelect, { target: { value: 'a1' } }); });
  const refInput = getByLabelText(dialog, /مرجع الرحلة/);
  await act(async () => { fireEvent.change(refInput, { target: { value: 'F-DOM-1' } }); });

  // 3. Save while offline -> enters local queue
  const saveBtn = getByRole(dialog, 'button', { name: /حفظ/ });
  await act(async () => { fireEvent.click(saveBtn); });
  // wait for modal close
  await waitFor(() => !win.document.querySelector('.overlay .modal'), { timeout: 3000 });

  // capture queued entry before sync
  // Build store module on the fly
  await (async () => {
    const { build: b } = await import('esbuild');
    await mkdir('.sites-runtime', { recursive: true });
    await b({ entryPoints: ['app/components/etl-outbox-store.ts'], outfile: '.sites-runtime/etl-outbox-store-dom.mjs', bundle: true, platform: 'node', format: 'esm' });
  })();
  const StoreMod = await import('../.sites-runtime/etl-outbox-store-dom.mjs');
  const store = StoreMod.createEtlOutboxStore();
  const queuedBefore = await store.getAll();
  eq(queuedBefore.length, 1, 'one entry queued offline');
  const queuedKey = queuedBefore[0].idempotencyKey;
  const queuedBody = queuedBefore[0].body;
  ok(queuedBody.action === 'save', 'queued body action is save');
  ok(queuedBody.data.flightReference === 'F-DOM-1', 'queued payload carries flight reference');
  ok(queuedBody.data.clientRequestId === queuedKey, 'queued payload carries idempotency key as clientRequestId');

  // 4. Reconnect -> sync sends payload and empties queue
  const beforePosts = postCount;
  online = true;
  await act(async () => {
    win.dispatchEvent(new Event('online'));
    const start = Date.now();
    while (Date.now() - start < 5000) {
      if ((await store.getAll()).length === 0) break;
      await new Promise((r) => setTimeout(r, 50));
    }
  });

  const afterPosts = postCount;
  ok(afterPosts > beforePosts, 'sync posted at least once on reconnect');
  // find the posted body matching our key
  const sent = postedBodies.find((b) => b.idempotencyKey === queuedKey);
  ok(!!sent, 'sync sent the queued payload');
  if (sent) {
    ok(sent.data.flightReference === 'F-DOM-1', 'sent payload flight reference matches');
    ok(sent.data.clientRequestId === queuedKey, 'sent payload clientRequestId matches');
  }
  const queuedAfter = await store.getAll();
  eq(queuedAfter.length, 0, 'queue emptied after sync');

  // 5. Duplicate send keeps one server record
  // Re-post the same body (simulating a duplicate client send)
  const dupRes = await globalThis.fetch('/api/etl', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(queuedBody) });
  const dupJson = await dupRes.json();
  ok(dupJson.duplicate === true, 'duplicate send returns duplicate:true');
  // server records count for that key should be 1
  // Count distinct records (by id) excluding the cr: prefixed keys
  const ids = new Set();
  for (const [k, v] of serverRecords) {
    if (!k.startsWith('cr:')) ids.add(v.id);
  }
  eq(ids.size, 1, 'only one server record remains after duplicate send');

  console.log(`${checks} eTL offline DOM checks passed.`);
} finally {
  await act(async () => { root.unmount(); });
  dom.window.close();
}
