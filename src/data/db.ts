import type { Coll, Rec } from './types';

const NAME = 'ghar', STORE = 'records';
export interface Row { c: Coll; r: Rec }

export interface Db { loadAll(): Promise<Row[]>; write(rows: Row[]): Promise<void>; reconnect(): Promise<void> }

function connect(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

export async function openDb(): Promise<Db> {
  let conn = await connect();
  return {
    loadAll: () => new Promise((resolve, reject) => {
      const req = conn.transaction(STORE).objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }),
    write: (rows) => new Promise((resolve, reject) => {
      const tx = conn.transaction(STORE, 'readwrite'), s = tx.objectStore(STORE);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error);
      for (const row of rows) s.put(row, `${row.c}/${row.r.id}`);
      // Finish now: a page closed right after a tap would otherwise abandon the change.
      tx.commit?.();
    }),
    async reconnect() { conn = await connect(); },
  };
}
