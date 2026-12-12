'use client';
// Durable browser storage for offline eTL drafts plus the last list the screen received, so a
// workshop tablet can open the dialog and save without a server round trip.
import type { QueueEntry, QueueStore } from '../../lib/offline-sync-core';

const DB_NAME = 'aeroplan-etl-v1';
const STORE = 'outbox';
const FALLBACK_KEY = 'aeroplan-etl-outbox-v1';
const CACHE_KEY = 'aeroplan-etl-cache-v1';

function hasIndexedDb(): boolean {
  try { return typeof indexedDB !== 'undefined' && !!indexedDB; } catch { return false; }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode), target = tx.objectStore(STORE);
      let request: IDBRequest | void;
      try {
        request = run(target);
      } catch (error) {
        reject(error);
        return;
      }
      tx.oncomplete = () => resolve((request ? request.result : undefined) as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const indexedDbStore: QueueStore = {
  getAll: () => withStore<QueueEntry[]>('readonly', (s) => s.getAll()),
  put: (entry) => withStore<void>('readwrite', (s) => s.put(entry)),
  remove: (id) => withStore<void>('readwrite', (s) => s.delete(id)),
};

function readFallback(): QueueEntry[] {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(FALLBACK_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFallback(entries: QueueEntry[]) {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(FALLBACK_KEY, JSON.stringify(entries)); } catch { /* storage may be full or blocked */ }
}

const localStorageStore: QueueStore = {
  async getAll() { return readFallback(); },
  async put(entry) { const entries = readFallback().filter((e) => e.id !== entry.id); entries.push(entry); writeFallback(entries); },
  async remove(id) { writeFallback(readFallback().filter((e) => e.id !== id)); },
};

export function createEtlOutboxStore(): QueueStore {
  return hasIndexedDb() ? indexedDbStore : localStorageStore;
}

export type EtlCache = { items: unknown[]; aircraft: unknown[]; cachedAt: string };

export function readEtlCache(): EtlCache | null {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.aircraft)) return null;
    return { items: parsed.items, aircraft: parsed.aircraft, cachedAt: String(parsed.cachedAt || '') };
  } catch {
    return null;
  }
}

export function writeEtlCache(snapshot: { items: unknown[]; aircraft: unknown[] }): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ items: snapshot.items, aircraft: snapshot.aircraft, cachedAt: new Date().toISOString() }));
    }
  } catch { /* a full or blocked cache must never block saving */ }
}
