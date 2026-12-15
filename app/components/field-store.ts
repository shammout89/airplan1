'use client';
// Durable browser storage for the field client: the signing key never leaves the device and
// queued packets survive a reload or a closed tablet, which is the core of offline capture.
const DB_NAME = 'aeroplan-field-v1';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('outbox')) db.createObjectStore('outbox', {keyPath: 'clientId'});
      if (!db.objectStoreNames.contains('state')) db.createObjectStore('state');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(store: string, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode), target = tx.objectStore(store);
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

export type FieldDeviceState = {deviceId: string; label: string; fingerprint: string; privateKey: CryptoKey; publicJwk: JsonWebKey};

export const readDeviceState = () => withStore<FieldDeviceState | undefined>('state', 'readonly', (s) => s.get('device'));
export const writeDeviceState = (value: FieldDeviceState) => withStore<void>('state', 'readwrite', (s) => s.put(value, 'device'));
export const clearDeviceState = () => withStore<void>('state', 'readwrite', (s) => s.delete('device'));
export const listOutbox = () => withStore<unknown[]>('outbox', 'readonly', (s) => s.getAll());
export const putOutbox = (item: unknown) => withStore<void>('outbox', 'readwrite', (s) => s.put(item));
export const deleteOutbox = (clientId: string) => withStore<void>('outbox', 'readwrite', (s) => s.delete(clientId));
