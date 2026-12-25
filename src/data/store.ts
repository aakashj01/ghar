import { signal, type Signal } from '@preact/signals';
import { openDb, type Db, type Row } from './db';
import { COLLECTIONS, emptyRecords, type Coll, type Collections, type Rec, type Records } from './types';

export type Draft<C extends Coll> = Omit<Collections[C], 'updatedAt' | 'deleted'>;
export type Problem = null | 'unavailable' | 'write-failed';

/** Everything lives in memory for instant reads, and is written through to the device. */
export function createStore() {
  const maps = Object.fromEntries(COLLECTIONS.map((c) => [c, signal(new Map<string, Rec>())])) as Record<Coll, Signal<Map<string, Rec>>>;
  const problem = signal<Problem>(null);
  let db: Db | null = null;
  let pending: Promise<void> = Promise.resolve();
  let journal: Map<string, { c: Coll; id: string; before?: Rec }> | null = null;
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('ghar');

  function setInMemory(rows: Row[]) {
    const touched = new Map<Coll, Map<string, Rec>>();
    for (const { c, r } of rows) {
      if (!touched.has(c)) touched.set(c, new Map(maps[c].value));
      touched.get(c)!.set(r.id, r);
    }
    for (const [c, m] of touched) maps[c].value = m;
  }
  function commit(rows: Row[]) {
    if (!rows.length) return;
    setInMemory(rows);
    channel?.postMessage(rows);
    if (db) pending = Promise.all([pending, persist(db, rows)]).then(() => {});
  }
  async function persist(to: Db, rows: Row[]) {
    try {
      try { await to.write(rows); }
      catch {
        // iOS drops the connection while the app is in the background. Reconnect and write
        // what these records are now, so a late retry cannot put back something older.
        await to.reconnect();
        await to.write(rows.map(({ c, r }) => ({ c, r: maps[c].value.get(r.id) ?? r })));
      }
      if (problem.value === 'write-failed') problem.value = null;
    } catch { problem.value = 'write-failed'; }
  }
  function save(c: Coll, r: Omit<Rec, 'updatedAt'>) {
    const before = maps[c].value.get(r.id);
    if (journal && !journal.has(`${c}/${r.id}`)) journal.set(`${c}/${r.id}`, { c, id: r.id, before });
    commit([{ c, r: { ...r, updatedAt: Math.max(Date.now(), (before?.updatedAt ?? 0) + 1) } }]);
  }

  // Another tab on the same device saved something: show it here too.
  if (channel) channel.onmessage = (e: MessageEvent<Row[]>) => setInMemory(e.data);

  const api = {
    problem,
    async open() {
      try { db = await openDb(); setInMemory(await db.loadAll()); }
      catch { db = null; problem.value = 'unavailable'; }
    },
    all<C extends Coll>(c: C): Collections[C][] {
      return [...maps[c].value.values()].filter((r) => !r.deleted) as Collections[C][];
    },
    get<C extends Coll>(c: C, id: string): Collections[C] | undefined {
      const r = maps[c].value.get(id);
      return r && !r.deleted ? (r as Collections[C]) : undefined;
    },
    put<C extends Coll>(c: C, r: Draft<C>) { save(c, { ...(r as unknown as Rec), deleted: undefined }); },
    remove(c: Coll, id: string) { if (maps[c].value.has(id)) save(c, { id, deleted: true }); },
    /** Runs changes and returns a function that puts everything back. */
    act(fn: () => void): () => void {
      const own = (journal = new Map());
      try { fn(); } finally { journal = null; }
      return () => {
        for (const { c, id, before } of own.values()) save(c, before && !before.deleted ? before : { id, deleted: true });
      };
    },
    everything(): Records {
      const out = emptyRecords();
      for (const c of COLLECTIONS) (out as Record<Coll, Rec[]>)[c] = [...maps[c].value.values()];
      return out;
    },
    importRecords(records: Records) {
      commit(COLLECTIONS.flatMap((c) => (records[c] as Rec[]).map((r) => ({ c, r }))));
    },
    settled: () => pending,
  };
  return api;
}
export type Store = ReturnType<typeof createStore>;
export const store = createStore();
/** Short, collision-safe ids that sort roughly by time. */
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
