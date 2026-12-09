const CACHE = 'aeroplan-shell-v5';
const SHELL = ['/', '/favicon.svg', '/manifest.webmanifest'];
const DB_NAME = 'aeroplan-offline';
const STORE = 'flightQueue';
const MAX_ATTEMPTS = 8;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const s = db.createObjectStore(STORE, { keyPath: 'id' });
        s.createIndex('status', 'status', { unique: false });
        s.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(mode) {
  return openDb().then((db) => db.transaction(STORE, mode).objectStore(STORE));
}

function getAll() {
  return tx('readonly').then((s) => new Promise((res, rej) => {
    const r = s.getAll();
    r.onsuccess = () => res(r.result || []);
    r.onerror = () => rej(r.error);
  }));
}

function put(entry) {
  return tx('readwrite').then((s) => new Promise((res, rej) => {
    const r = s.put(entry);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}

function remove(id) {
  return tx('readwrite').then((s) => new Promise((res, rej) => {
    const r = s.delete(id);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  }));
}

function notifyClients(msg) {
  self.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
    for (const c of clients) c.postMessage(msg);
  });
}

async function enqueue(entry) {
  const existing = await getAll();
  // dedup by idempotency key
  const dup = existing.find((e) => e.idempotencyKey && e.idempotencyKey === entry.idempotencyKey);
  if (dup) {
    notifyClients({ type: 'QUEUE_CHANGED', queue: await getAll() });
    return dup.id;
  }
  await put(entry);
  notifyClients({ type: 'QUEUE_CHANGED', queue: await getAll() });
  try { await self.registration.sync.register('aeroplan-sync'); } catch (e) { /* sync may be unsupported */ }
  return entry.id;
}

function backoffMs(attempts) {
  return Math.min(30000, 1000 * Math.pow(2, Math.max(0, attempts - 1)));
}

async function drainOne(entry) {
  if (entry.status === 'conflict' || entry.status === 'failed') return entry;
  const now = Date.now();
  if (entry.nextRetry && entry.nextRetry > now) return entry;

  let res;
  try {
    res = await fetch('/api/operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry.body),
      credentials: 'same-origin',
    });
  } catch (e) {
    // network error → retry
    entry.attempts = (entry.attempts || 0) + 1;
    entry.lastError = 'network';
    if (entry.attempts >= MAX_ATTEMPTS) entry.status = 'failed';
    else entry.nextRetry = Date.now() + backoffMs(entry.attempts);
    await put(entry);
    return entry;
  }

  if (res.ok) {
    await remove(entry.id);
    notifyClients({ type: 'FLIGHT_POSTED', id: entry.id, result: await res.json().catch(() => ({})) });
    return null;
  }

  const text = await res.text().catch(() => '');
  let parsed = {};
  try { parsed = JSON.parse(text); } catch {}
  const err = parsed.error || text || ('HTTP ' + res.status);

  if (res.status === 409 || res.status === 412) {
    // If the flight was already posted (duplicate reference/departure), the desired
    // outcome already happened — drop the queue entry instead of leaving a conflict.
    if (err.indexOf('مُرحّل بالفعل') !== -1 || /already/i.test(err)) {
      await remove(entry.id);
      notifyClients({ type: 'FLIGHT_POSTED', id: entry.id, result: { duplicate: true, error: err } });
      return null;
    }
    // otherwise conflict (counter changed, revision mismatch, defect warnings, ...)
    entry.status = 'conflict';
    entry.lastError = err;
    await put(entry);
    notifyClients({ type: 'FLIGHT_CONFLICT', id: entry.id, error: err });
    return entry;
  }

  if (res.status >= 400 && res.status < 500) {
    // client error (validation/auth) → don't retry
    entry.status = 'failed';
    entry.lastError = err;
    await put(entry);
    notifyClients({ type: 'FLIGHT_FAILED', id: entry.id, error: err });
    return entry;
  }

  // 5xx → retry
  entry.attempts = (entry.attempts || 0) + 1;
  entry.lastError = err;
  if (entry.attempts >= MAX_ATTEMPTS) entry.status = 'failed';
  else entry.nextRetry = Date.now() + backoffMs(entry.attempts);
  await put(entry);
  return entry;
}

async function drain() {
  const entries = (await getAll()).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  for (const e of entries) {
    if (e.status === 'conflict' || e.status === 'failed') continue;
    await drainOne(e);
  }
  notifyClients({ type: 'QUEUE_CHANGED', queue: await getAll() });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(req).catch(() => caches.match(req).then((r) => r || Response.error()))
    );
    return;
  }
  // HTML / navigation: network first, so a new build's index shows immediately.
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(req).then((r) => r || caches.match('/')))
    );
    return;
  }
  // Other assets: cache first, refresh in the background.
  event.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'aeroplan-sync') {
    event.waitUntil(drain());
  }
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  const reply = (msg) => { if (event.source) event.source.postMessage(msg); };
  (async () => {
    switch (data.type) {
      case 'ENQUEUE_FLIGHT': {
        const id = data.entry.id;
        await enqueue({ ...data.entry, status: 'pending', attempts: 0, createdAt: Date.now() });
        reply({ type: 'ENQUEUED', id });
        break;
      }
      case 'GET_QUEUE': {
        reply({ type: 'QUEUE', queue: await getAll() });
        break;
      }
      case 'RETRY_ALL': {
        const all = await getAll();
        for (const e of all) {
          if (e.status === 'conflict' || e.status === 'failed') {
            e.status = 'pending';
            e.attempts = 0;
            e.nextRetry = 0;
            await put(e);
          }
        }
        await drain();
        reply({ type: 'QUEUE', queue: await getAll() });
        break;
      }
      case 'REMOVE': {
        await remove(data.id);
        notifyClients({ type: 'QUEUE_CHANGED', queue: await getAll() });
        reply({ type: 'REMOVED', id: data.id });
        break;
      }
      case 'CLEAR_DONE': {
        const all = await getAll();
        for (const e of all) {
          if (e.status === 'conflict' || e.status === 'failed') await remove(e.id);
        }
        notifyClients({ type: 'QUEUE_CHANGED', queue: await getAll() });
        reply({ type: 'CLEARED' });
        break;
      }
      case 'DRAIN': {
        await drain();
        reply({ type: 'DRAINED', queue: await getAll() });
        break;
      }
      case 'SKIP_WAITING': {
        self.skipWaiting();
        break;
      }
      case 'GET_VERSION': {
        reply({ type: 'VERSION', version: CACHE });
        break;
      }
      default:
        break;
    }
  })();
});
