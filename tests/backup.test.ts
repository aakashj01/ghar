import { expect, test } from 'vitest';
import { buildBackup, mergeRecords, parseBackup } from '../src/data/backup';
import { emptyRecords, type Grocery, type Records } from '../src/data/types';

const g = (id: string, updatedAt: number, extra: Partial<Grocery> = {}): Grocery =>
  ({ id, updatedAt, name: id, category: 'Other', qty: 1, unit: 'kg', lowAt: null, buyQty: 1, ...extra });
const recs = (...groceries: Grocery[]): Records => ({ ...emptyRecords(), groceries });
const apply = (a: Records, b: Records) => {
  const out = new Map(a.groceries.map((r) => [r.id, r]));
  for (const r of mergeRecords(a, b).changed.groceries) out.set(r.id, r);
  return [...out.values()].sort((x, y) => x.id.localeCompare(y.id));
};

test('merging keeps both sides, and the later edit of a shared record', () => {
  const phone = recs(g('atta', 10), g('rice', 50));
  const laptop = recs(g('atta', 20, { qty: 5 }), g('dal', 5), g('rice', 40, { qty: 9 }));
  const m = mergeRecords(phone, laptop);
  expect(m).toMatchObject({ added: 1, updated: 1, removed: 0 });
  const both = apply(phone, laptop);
  expect(both.map((r) => [r.id, r.qty])).toEqual([['atta', 5], ['dal', 1], ['rice', 1]]);
  expect(apply(laptop, phone)).toEqual(both);
});
test('importing the same or an older file changes nothing', () => {
  const now = recs(g('atta', 20));
  expect(mergeRecords(now, now).changed.groceries).toEqual([]);
  expect(mergeRecords(now, recs(g('atta', 10))).changed.groceries).toEqual([]);
});
test('something deleted later stays deleted, whichever side is imported', () => {
  const gone = recs(g('atta', 30, { deleted: true }));
  const old = recs(g('atta', 10));
  expect(apply(gone, old)[0].deleted).toBe(true);
  expect(apply(old, gone)[0].deleted).toBe(true);
  expect(mergeRecords(old, gone)).toMatchObject({ added: 0, updated: 0, removed: 1 });
  expect(mergeRecords(recs(), gone)).toMatchObject({ added: 0, removed: 0 });
});
test('equal timestamps resolve the same way on both devices', () => {
  const a = recs(g('atta', 10, { qty: 1 })), b = recs(g('atta', 10, { qty: 2 }));
  expect(apply(a, b)).toEqual(apply(b, a));
});
test('a backup survives the round trip', () => {
  const all = recs(g('atta', 10, { name: 'आटा ₹' }));
  const r = parseBackup(buildBackup(all, 123));
  expect(r).toEqual({ ok: true, records: all });
});
test('files that are not ours are refused in plain words', () => {
  for (const bad of ['', 'hello', '[]', '{"a":1}', '{"app":"ghar","version":1}', '{"app":"ghar","version":1,"records":{"groceries":5}}']) {
    const r = parseBackup(bad);
    expect(r.ok, bad).toBe(false);
  }
  const newer = parseBackup('{"app":"ghar","version":99,"records":{}}');
  expect(newer).toMatchObject({ ok: false, message: expect.stringContaining('newer version') });
});
test('broken records are left out rather than breaking the app', () => {
  const r = parseBackup(JSON.stringify({ app: 'ghar', version: 1, records: { groceries: [g('ok', 1), { id: 5 }, null, { id: 'x' }], unknown: [{ id: 'z', updatedAt: 1 }] } }));
  expect(r.ok && r.records.groceries.map((x) => x.id)).toEqual(['ok']);
});
test('a file from a device whose clock is far ahead cannot win forever', () => {
  const now = 1_000_000;
  const r = parseBackup(JSON.stringify({ app: 'ghar', version: 1, records: { groceries: [g('a', now * 100)] } }), now);
  expect(r.ok && r.records.groceries[0].updatedAt).toBe(now);
});
