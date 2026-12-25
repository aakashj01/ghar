import 'fake-indexeddb/auto';
import { beforeEach, expect, test, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createStore } from '../src/data/store';

beforeEach(() => { globalThis.indexedDB = new IDBFactory(); });
const milk = { id: 'm', name: 'Milk', unit: 'L', step: 0.5, plans: [] };

test('records survive a restart; deleted ones stay gone but leave a tombstone', async () => {
  const a = createStore(); await a.open();
  a.put('supplies', milk);
  a.put('groceries', { id: 'g', name: 'Atta', category: 'x', qty: 1, unit: 'kg', lowAt: null, buyQty: 1 });
  a.remove('groceries', 'g');
  await a.settled();
  const b = createStore(); await b.open();
  expect(b.all('supplies').map((r) => r.name)).toEqual(['Milk']);
  expect(b.all('groceries')).toEqual([]);
  expect(b.get('groceries', 'g')).toBeUndefined();
  expect(b.everything().groceries).toMatchObject([{ id: 'g', deleted: true }]);
});
test('undo restores what was there before, and wins a later merge', async () => {
  const s = createStore(); await s.open();
  s.put('supplies', milk);
  const before = s.get('supplies', 'm')!.updatedAt;
  const undo = s.act(() => { s.put('supplies', { ...milk, name: 'Changed' }); s.remove('supplies', 'm'); s.put('ticks', { id: 't', period: 'x' }); });
  expect(s.all('supplies')).toEqual([]);
  undo();
  expect(s.get('supplies', 'm')!.name).toBe('Milk');
  expect(s.get('supplies', 'm')!.updatedAt).toBeGreaterThan(before);
  expect(s.get('ticks', 't')).toBeUndefined();
});
test('every edit is later than the one it replaces, even if the clock went back', async () => {
  const s = createStore(); await s.open();
  const clock = vi.spyOn(Date, 'now');
  clock.mockReturnValue(5000); s.put('supplies', milk);
  clock.mockReturnValue(1000); s.put('supplies', { ...milk, name: 'Later' });
  expect(s.get('supplies', 'm')!.updatedAt).toBe(5001);
  clock.mockRestore();
});
test('importing does not restamp records', async () => {
  const s = createStore(); await s.open();
  s.importRecords({ ...s.everything(), supplies: [{ ...milk, updatedAt: 42 }] });
  expect(s.get('supplies', 'm')!.updatedAt).toBe(42);
});
test('when storage is refused the app still works and says so', async () => {
  globalThis.indexedDB = { open() { throw new Error('denied'); } } as unknown as IDBFactory;
  const s = createStore(); await s.open();
  expect(s.problem.value).toBe('unavailable');
  s.put('supplies', milk);
  await s.settled();
  expect(s.all('supplies')).toHaveLength(1);
});
test('a failed write is reported', async () => {
  const s = createStore(); await s.open();
  const { IDBObjectStore } = await import('fake-indexeddb');
  const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
  s.put('supplies', milk);
  await s.settled();
  expect(s.problem.value).toBe('write-failed');
  spy.mockRestore();
  s.put('supplies', milk);
  await s.settled();
  expect(s.problem.value).toBe(null);
});
test('a dropped connection is reopened, and the retry writes the newest version', async () => {
  const s = createStore(); await s.open();
  const { IDBDatabase } = await import('fake-indexeddb');
  const real = IDBDatabase.prototype.transaction;
  let drops = 1;
  const spy = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (this: any, ...a: any[]) {
    if (drops-- > 0) throw new DOMException('Connection lost', 'InvalidStateError');
    return (real as any).apply(this, a);
  });
  s.put('supplies', milk); // dropped, retried
  s.put('supplies', { ...milk, name: 'Newer' }); // goes straight through
  await s.settled();
  spy.mockRestore();
  expect(s.problem.value).toBe(null);
  const again = createStore(); await again.open();
  expect(again.get('supplies', 'm')!.name).toBe('Newer');
});
