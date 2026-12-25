import type { Bill, Repeat } from '../data/types';
import { addDays, addMonths } from '../lib/dates';

const MONTHS: Partial<Record<Repeat, number>> = { monthly: 1, '2months': 2, quarterly: 3, halfyearly: 6, yearly: 12 };
export const REPEATS: [Repeat, string][] = [
  ['none', 'One time'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['2months', 'Every 2 months'],
  ['quarterly', 'Every 3 months'], ['halfyearly', 'Every 6 months'], ['yearly', 'Every year'],
];

/** The nth due date, always counted from the first so the 31st is never lost. Null when there is none. */
export function nthDue(b: Bill, n: number): string | null {
  if (n === 0) return b.firstDue;
  if (b.repeat === 'none') return null;
  return b.repeat === 'weekly' ? addDays(b.firstDue, 7 * n) : addMonths(b.firstDue, MONTHS[b.repeat]! * n);
}
/** Guards against a mistyped year producing endless dates. */
const MAX = 1000;
export function* dueDates(b: Bill): Generator<string> {
  for (let n = 0; n < MAX; n++) {
    const d = nthDue(b, n);
    if (!d) return;
    yield d;
  }
}
export function occurrences(b: Bill, until: string): string[] {
  const out: string[] = [];
  for (const d of dueDates(b)) { if (d > until) break; out.push(d); }
  return out;
}
