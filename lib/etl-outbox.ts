import { drainQueue, enqueueEntry, retryEntry, type FetchResult, type QueueEntry, type QueueStore } from './offline-sync-core';
import type { EtlEntry } from './etl';

// Offline drafting for the electronic technical log: a workshop tablet saves the entry into a
// durable browser queue and the same body is replayed later. Presence and withdrawal actions
// still require the server, so only `save` is queued.
export type EtlSaveBody = {
  action: 'save';
  id?: string;
  etag?: string;
  idempotencyKey: string;
  data: EtlEntry;
};

export type EtlQueueInput = { data: EtlEntry; id?: string; etag?: string };

export type EtlOutboxSummary = { total: number; pending: number; conflicts: number; failed: number };

export function etlIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'etl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export function isClientOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function etlSaveBody(input: EtlQueueInput, idempotencyKey: string): EtlSaveBody {
  const body: EtlSaveBody = {
    action: 'save',
    idempotencyKey,
    data: { ...input.data, clientRequestId: idempotencyKey },
  };
  if (input.id) body.id = input.id;
  if (input.etag) body.etag = input.etag;
  return body;
}

export function etlQueueEntry(input: EtlQueueInput, idempotencyKey = etlIdempotencyKey(), createdAt = Date.now()): QueueEntry {
  return {
    id: idempotencyKey,
    body: etlSaveBody(input, idempotencyKey),
    idempotencyKey,
    createdAt,
    attempts: 0,
    status: 'pending',
  };
}

/** Store the draft durably. A repeated key returns the existing entry instead of adding a second one. */
export async function enqueueEtlSave(
  store: QueueStore,
  input: EtlQueueInput,
  idempotencyKey = etlIdempotencyKey(),
  createdAt = Date.now(),
): Promise<{ entry: QueueEntry; deduped: boolean }> {
  const existing = (await store.getAll()).find((e) => e.idempotencyKey === idempotencyKey);
  const entry = etlQueueEntry(input, idempotencyKey, createdAt);
  await enqueueEntry(store, entry);
  return { entry, deduped: !!existing };
}

/** Replay queued drafts oldest-first through the real /api/etl endpoint. */
export async function drainEtlOutbox(deps: {
  store: QueueStore;
  post: (body: EtlSaveBody) => Promise<FetchResult>;
  now?: () => number;
  maxAttempts?: number;
  onPosted?: (id: string, result: unknown) => void;
  onConflict?: (id: string, error: string) => void;
  onFailed?: (id: string, error: string) => void;
}): Promise<QueueEntry[]> {
  return drainQueue({
    store: deps.store,
    fetchFn: (body) => deps.post(body as EtlSaveBody),
    now: deps.now,
    maxAttempts: deps.maxAttempts ?? 8,
    onPosted: deps.onPosted,
    onConflict: deps.onConflict,
    onFailed: deps.onFailed,
  });
}

export function summarizeEtlOutbox(entries: QueueEntry[]): EtlOutboxSummary {
  return {
    total: entries.length,
    pending: entries.filter((e) => e.status === 'pending').length,
    conflicts: entries.filter((e) => e.status === 'conflict').length,
    failed: entries.filter((e) => e.status === 'failed').length,
  };
}

/** A conflict or failure is retried only when the user asks; the body keeps its original idempotency key. */
export function retryEtlEntry(entry: QueueEntry): QueueEntry {
  return retryEntry(entry);
}
