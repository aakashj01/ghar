import type { DhobiBatch, DhobiItem } from '../data/types';
import { monthOf } from '../lib/dates';
import { round2 } from '../lib/format';

export const stillOut = (i: DhobiItem) => Math.max(0, i.given - i.returned - i.missing);

export function batchTotals(b: DhobiBatch) {
  const t = { given: 0, returned: 0, missing: 0, out: 0, amount: 0 };
  for (const i of b.items) {
    t.given += i.given; t.returned += i.returned; t.missing += i.missing; t.out += stillOut(i);
    t.amount += (i.given - i.missing) * i.rate;
  }
  return { ...t, amount: round2(t.amount) };
}
/** Marks everything still out as returned, or as missing. */
export const closeBatch = (b: DhobiBatch, as: 'returned' | 'missing'): DhobiBatch =>
  ({ ...b, items: b.items.map((i) => ({ ...i, [as]: i[as] + stillOut(i) })) });

export const dhobiMonth = (batches: DhobiBatch[], month: string) =>
  round2(batches.filter((b) => monthOf(b.given) === month).reduce((n, b) => n + batchTotals(b).amount, 0));
