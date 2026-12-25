import { COLLECTIONS, emptyRecords, type Coll, type Rec, type Records } from './types';

const VERSION = 1;

/** Fields each kind of record cannot work without. Anything missing them is skipped on import. */
const REQUIRED: Record<Coll, Record<string, 'string' | 'number' | 'array'>> = {
  supplies: { name: 'string', unit: 'string', step: 'number', plans: 'array' },
  supplyDays: { supplyId: 'string', date: 'string', qty: 'number' },
  clothTypes: { name: 'string', rate: 'number' },
  batches: { given: 'string', items: 'array' },
  helpers: { name: 'string', startDate: 'string', plans: 'array' },
  leaveDays: { helperId: 'string', date: 'string', value: 'number' },
  bills: { name: 'string', firstDue: 'string', repeat: 'string' },
  payments: { key: 'string', label: 'string', amount: 'number', covers: 'number', paidOn: 'string' },
  groceries: { name: 'string', qty: 'number', unit: 'string' },
  shopping: { name: 'string', unit: 'string' },
  recipes: { name: 'string', ingredients: 'array', steps: 'array' },
  inventory: { name: 'string', photoIds: 'array' },
  photos: { data: 'string' },
  checklists: { name: 'string', repeat: 'string', items: 'array' },
  ticks: { period: 'string' },
};

function valid(coll: Coll, r: unknown): r is Rec {
  if (!r || typeof r !== 'object') return false;
  const o = r as Record<string, unknown>;
  if (typeof o.id !== 'string' || !o.id || !Number.isFinite(o.updatedAt)) return false;
  if (o.deleted) return true;
  return Object.entries(REQUIRED[coll]).every(([k, t]) =>
    t === 'array' ? Array.isArray(o[k]) : t === 'number' ? Number.isFinite(o[k]) : typeof o[k] === t);
}

export const buildBackup = (records: Records, at: number): string =>
  JSON.stringify({ app: 'ghar', version: VERSION, exportedAt: at, records });

export type Parsed = { ok: true; records: Records } | { ok: false; message: string };

export function parseBackup(text: string, now = Date.now()): Parsed {
  const notOurs: Parsed = { ok: false, message: 'This is not a Ghar backup file. Choose the file you saved with “Save backup”.' };
  let d: any;
  try { d = JSON.parse(text); } catch { return notOurs; }
  if (!d || d.app !== 'ghar' || typeof d.version !== 'number' || !d.records || typeof d.records !== 'object') return notOurs;
  if (d.version > VERSION)
    return { ok: false, message: 'This backup came from a newer version of Ghar. Open Ghar online once on this device to update it, then try again.' };
  const records = emptyRecords();
  for (const c of COLLECTIONS) {
    const list = d.records[c];
    if (list === undefined) continue;
    if (!Array.isArray(list)) return notOurs;
    (records as Record<Coll, Rec[]>)[c] = list.filter((r) => valid(c, r))
      // A device with its clock set ahead must not win every later merge.
      .map((r) => (r.updatedAt > now ? { ...r, updatedAt: now } : r));
  }
  return { ok: true, records };
}

/** Same answer on both devices, even when two edits carry the same time. */
const wins = (b: Rec, a: Rec) =>
  b.updatedAt !== a.updatedAt ? b.updatedAt > a.updatedAt : JSON.stringify(b) > JSON.stringify(a);

export interface MergeResult { changed: Records; added: number; updated: number; removed: number }

export function mergeRecords(local: Records, incoming: Records): MergeResult {
  const out: MergeResult = { changed: emptyRecords(), added: 0, updated: 0, removed: 0 };
  for (const c of COLLECTIONS) {
    const mine = new Map((local[c] as Rec[]).map((r) => [r.id, r]));
    for (const r of incoming[c] as Rec[]) {
      const old = mine.get(r.id);
      if (old && !wins(r, old)) continue;
      (out.changed[c] as Rec[]).push(r);
      const had = !!old && !old.deleted;
      if (r.deleted) { if (had) out.removed++; } else if (had) out.updated++; else out.added++;
    }
  }
  return out;
}
