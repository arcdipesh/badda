import type { Platform } from '@badda/core';

const STORE = 'shelf';

/** Keeps things in the browser's own database, which has room for photos. */
export function createShelf(): Platform['shelf'] {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const asked = indexedDB.open('badda', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore(STORE);
    asked.onsuccess = () => {
      // Another tab may need to change the database, or the browser may close it. The next call opens it again.
      asked.result.onversionchange = () => { asked.result.close(); opening = null; };
      asked.result.onclose = () => (opening = null);
      resolve(asked.result);
    };
    asked.onerror = () => reject(asked.error);
  }).catch((error) => { opening = null; throw error; }));

  async function use<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const step = db.transaction(STORE, mode), asked = work(step.objectStore(STORE));
      // Saved means on the disk, not only accepted.
      step.oncomplete = () => resolve(asked.result);
      step.onabort = step.onerror = () => reject(step.error ?? asked.error);
    });
  }
  return {
    get: (key) => use('readonly', (store) => store.get(key)),
    put: async (key, value) => { await use('readwrite', (store) => store.put(value, key)); },
    drop: async (start) => { await use('readwrite', (store) => store.delete(IDBKeyRange.bound(start, `${start}\uffff`))); },
  };
}
