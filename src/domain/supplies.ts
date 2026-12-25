import type { Supply, SupplyDay, SupplyPlan } from '../data/types';
import { addDays, monthEnd, monthStart } from '../lib/dates';
import { round2 } from '../lib/format';

/** The plan in force on a date: the latest one that has started. Works for anything dated `from`. */
export function latestPlan<P extends { from: string }>(plans: P[], date: string): P | undefined {
  let best: P | undefined;
  for (const p of plans) if (p.from <= date && (!best || p.from >= best.from)) best = p;
  return best;
}
export const planOn = (s: Supply, date: string): SupplyPlan | undefined =>
  s.endDate && date > s.endDate ? undefined : latestPlan(s.plans, date);

/** Adds a plan, replacing one that starts the same day. Earlier days keep their old plan. */
export function withPlan<T extends { plans: { from: string }[] }>(s: T, plan: T['plans'][number]): T {
  return { ...s, plans: [...s.plans.filter((p) => p.from !== plan.from), plan].sort((a, b) => a.from.localeCompare(b.from)) };
}
export const startOf = (s: { plans: { from: string }[] }) => s.plans.reduce((a, p) => (p.from < a ? p.from : a), '9999-12-31');

const overrides = (s: Supply, days: SupplyDay[]) =>
  new Map(days.filter((d) => d.supplyId === s.id).map((d) => [d.date, d.qty]));

export function qtyOn(s: Supply, days: SupplyDay[], date: string): number {
  const plan = planOn(s, date);
  return plan ? (days.find((d) => d.supplyId === s.id && d.date === date)?.qty ?? plan.qty) : 0;
}
export interface MonthTotal { qty: number; amount: number; days: number }

export function supplyMonth(s: Supply, days: SupplyDay[], month: string, today: string): MonthTotal {
  const over = overrides(s, days);
  const last = monthEnd(month) < today ? monthEnd(month) : today;
  let qty = 0, amount = 0, count = 0;
  for (let d = monthStart(month); d <= last; d = addDays(d, 1)) {
    const plan = planOn(s, d);
    if (!plan) continue;
    const q = over.get(d) ?? plan.qty;
    if (q > 0) count++;
    qty += q;
    amount += q * plan.rate;
  }
  return { qty: round2(qty), amount: round2(amount), days: count };
}
