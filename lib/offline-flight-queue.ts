export type QueueEntry = {
  id: string;
  body: Record<string,unknown>;
  idempotencyKey: string;
  createdAt: number;
  attempts: number;
  status: 'pending' | 'conflict' | 'failed';
  lastError?: string;
  nextRetry?: number;
};

export type QueueListener = (msg: unknown) => void;

const listeners = new Set<QueueListener>();

export function onQueueMessage(cb: QueueListener) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function sw() {
  return (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) ? navigator.serviceWorker : null;
}

async function getRegistration() {
  const r = sw();
  if (!r) return null;
  try { return await r.ready; } catch { return null; }
}

export function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export async function enqueueFlight(body: Record<string,unknown>): Promise<{ queued: true; id: string; idempotencyKey: string } | { queued: false }> {
  const reg = await getRegistration();
  if (!reg || !reg.active) return { queued: false };
  const id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random();
  const idempotencyKey = id;
  const entry = { id, body: { ...body, idempotencyKey }, idempotencyKey, createdAt: Date.now(), attempts: 0, status: 'pending' };
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (ev) => {
      if (ev.data && ev.data.type === 'ENQUEUED') resolve({ queued: true, id: ev.data.id, idempotencyKey });
      else resolve({ queued: false });
    };
    reg.active!.postMessage({ type: 'ENQUEUE_FLIGHT', entry }, [channel.port2]);
    // fallback resolve
    setTimeout(() => resolve({ queued: true, id, idempotencyKey }), 1500);
  });
}

export async function getQueue(): Promise<QueueEntry[]> {
  const reg = await getRegistration();
  if (!reg || !reg.active) return [];
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (ev) => {
      if (ev.data && ev.data.type === 'QUEUE') resolve(ev.data.queue || []);
      else resolve([]);
    };
    reg.active!.postMessage({ type: 'GET_QUEUE' }, [channel.port2]);
    setTimeout(() => resolve([]), 1500);
  });
}

export async function retryAll(): Promise<QueueEntry[]> {
  const reg = await getRegistration();
  if (!reg || !reg.active) return [];
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (ev) => {
      if (ev.data && ev.data.type === 'QUEUE') resolve(ev.data.queue || []);
      else resolve([]);
    };
    reg.active!.postMessage({ type: 'RETRY_ALL' }, [channel.port2]);
    setTimeout(() => resolve([]), 3000);
  });
}

export async function drainQueue(): Promise<QueueEntry[]> {
  const reg = await getRegistration();
  if (!reg || !reg.active) return [];
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (ev) => {
      if (ev.data && ev.data.type === 'DRAINED') resolve(ev.data.queue || []);
      else resolve([]);
    };
    reg.active!.postMessage({ type: 'DRAIN' }, [channel.port2]);
    setTimeout(() => resolve([]), 3000);
  });
}

export async function removeEntry(id: string) {
  const reg = await getRegistration();
  if (!reg || !reg.active) return;
  reg.active!.postMessage({ type: 'REMOVE', id });
}

export function registerQueueListener() {
  const r = sw();
  if (!r) return () => {};
  const handler = (ev: MessageEvent) => {
    for (const cb of listeners) cb(ev.data);
  };
  r.addEventListener('message', handler);
  return () => r.removeEventListener('message', handler);
}
