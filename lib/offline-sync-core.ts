export type QueueStatus = 'pending' | 'conflict' | 'failed';

export interface QueueEntry {
  id: string;
  body: any;
  idempotencyKey: string;
  createdAt: number;
  attempts: number;
  status: QueueStatus;
  lastError?: string;
  nextRetry?: number;
}

export interface FetchResult {
  ok: boolean;
  status: number;
  text: string;
}

export interface QueueStore {
  getAll(): Promise<QueueEntry[]>;
  put(entry: QueueEntry): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface DrainDeps {
  store: QueueStore;
  fetchFn: (body: any) => Promise<FetchResult>;
  now?: () => number;
  maxAttempts?: number;
  backoffMs?: (attempts: number) => number;
  onPosted?: (id: string, result: any) => void;
  onConflict?: (id: string, error: string) => void;
  onFailed?: (id: string, error: string) => void;
  onRemoved?: (id: string, reason: string) => void;
}

export function defaultBackoffMs(attempts: number): number {
  return Math.min(30000, 1000 * Math.pow(2, Math.max(0, attempts - 1)));
}

export function isInFlight(entry: QueueEntry, now: number): boolean {
  return !(entry.nextRetry && entry.nextRetry > now);
}

export async function enqueueEntry(store: QueueStore, entry: QueueEntry): Promise<string> {
  const existing = await store.getAll();
  const dup = existing.find((e) => e.idempotencyKey && e.idempotencyKey === entry.idempotencyKey);
  if (dup) return dup.id;
  await store.put(entry);
  return entry.id;
}

function isDuplicateError(err: string): boolean {
  return err.indexOf('مُرحّل بالفعل') !== -1 || /already/i.test(err);
}

export async function drainQueue(deps: DrainDeps): Promise<QueueEntry[]> {
  const nowFn = deps.now || (() => Date.now());
  const maxAttempts = deps.maxAttempts ?? 8;
  const backoff = deps.backoffMs || defaultBackoffMs;
  const store = deps.store;

  const entries = (await store.getAll()).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

  for (const entry of entries) {
    if (entry.status === 'conflict' || entry.status === 'failed') continue;
    const now = nowFn();
    if (entry.nextRetry && entry.nextRetry > now) continue;

    let res: FetchResult;
    try {
      res = await deps.fetchFn(entry.body);
    } catch (e) {
      const err = e instanceof Error ? e.message : String(e);
      entry.attempts = (entry.attempts || 0) + 1;
      entry.lastError = err;
      if (entry.attempts >= maxAttempts) entry.status = 'failed';
      else entry.nextRetry = nowFn() + backoff(entry.attempts);
      await store.put(entry);
      if (entry.status === 'failed' && deps.onFailed) deps.onFailed(entry.id, err);
      continue;
    }

    let parsed: any = {};
    try { parsed = JSON.parse(res.text); } catch {}
    const err = (parsed && parsed.error) || res.text || ('HTTP ' + res.status);

    if (res.ok) {
      await store.remove(entry.id);
      if (deps.onPosted) deps.onPosted(entry.id, parsed);
      continue;
    }

    if (res.status === 409 || res.status === 412) {
      if (isDuplicateError(err)) {
        await store.remove(entry.id);
        if (deps.onRemoved) deps.onRemoved(entry.id, 'duplicate');
        if (deps.onPosted) deps.onPosted(entry.id, { duplicate: true, error: err });
        continue;
      }
      entry.status = 'conflict';
      entry.lastError = err;
      await store.put(entry);
      if (deps.onConflict) deps.onConflict(entry.id, err);
      continue;
    }

    if (res.status >= 400 && res.status < 500) {
      entry.status = 'failed';
      entry.lastError = err;
      await store.put(entry);
      if (deps.onFailed) deps.onFailed(entry.id, err);
      continue;
    }

    // 5xx → retry
    entry.attempts = (entry.attempts || 0) + 1;
    entry.lastError = err;
    if (entry.attempts >= maxAttempts) {
      entry.status = 'failed';
      await store.put(entry);
      if (deps.onFailed) deps.onFailed(entry.id, err);
    } else {
      entry.nextRetry = nowFn() + backoff(entry.attempts);
      await store.put(entry);
    }
  }

  return store.getAll();
}

export function retryEntry(entry: QueueEntry): QueueEntry {
  return { ...entry, status: 'pending', attempts: 0, nextRetry: 0, lastError: undefined };
}
