import type { Coll, Rec } from './types';

const NAME = 'ghar', STORE = 'records';
export interface Row { c: Coll; r: Rec }

export interface Db { loadAll(): Promise<Row[]>; write(rows: Row[]): Promise<void> }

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
  const attempt = <T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void) =>
    new Promise<T>((resolve, reject) => {
      const tx = conn.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  // iOS drops the connection while the app is in the background: reconnect once and retry.
  const withRetry = async <T>(fn: () => Promise<T>) => {
    try { return await fn(); } catch { conn = await connect(); return fn(); }
  };
  return {
    loadAll: () => withRetry(() => attempt<Row[]>('readonly', (s) => s.getAll())),
    write: (rows) => withRetry(() => attempt<void>('readwrite', (s) => {
      for (const row of rows) s.put(row, `${row.c}/${row.r.id}`);
    })),
  };
}
