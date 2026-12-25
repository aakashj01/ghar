import { newId } from '../data/store';
import type { Bill, DhobiBatch, DueKind, Helper, LeaveDay, Payment, Supply, SupplyDay } from '../data/types';
import { monthEnd, monthOf, shiftMonth } from '../lib/dates';
import { round2 } from '../lib/format';
import { dueDates } from './bills';
import { dhobiMonth } from './dhobi';
import { salaryFor } from './help';
import { startOf, supplyMonth } from './supplies';

export interface DueState {
  supplies: Supply[]; supplyDays: SupplyDay[]; batches: DhobiBatch[];
  helpers: Helper[]; leaveDays: LeaveDay[]; bills: Bill[]; payments: Payment[];
}
export interface Due {
  key: string; label: string; kind: DueKind; refId: string; dueDate: string; month?: string;
  /** Null when a bill's amount is only known once it arrives. */
  total: number | null; paid: number; due: number | null;
  /** This month's milk, dhobi or salary, still adding up. */
  running: boolean;
}

export function allDues(s: DueState, today: string): Due[] {
  const byKey = new Map<string, Payment[]>();
  for (const p of s.payments) byKey.set(p.key, [...(byKey.get(p.key) ?? []), p]);
  const sum = (ps: Payment[], f: 'amount' | 'covers') => round2(ps.reduce((n, p) => n + p[f], 0));
  const thisMonth = monthOf(today);
  const out: Due[] = [];

  const monthly = (kind: DueKind, label: string, refId: string, keyBase: string, from: string, totalOf: (m: string) => number) => {
    for (let m = monthOf(from); m <= thisMonth; m = shiftMonth(m, 1)) {
      const key = `${keyBase}:${m}`, paid = byKey.get(key) ?? [], total = totalOf(m);
      const due = round2(total - sum(paid, 'covers'));
      if (due > 0) out.push({ key, label, kind, refId, month: m, dueDate: monthEnd(m), total, paid: sum(paid, 'amount'), due, running: m === thisMonth });
    }
  };
  for (const x of s.supplies)
    if (x.plans.length) monthly('milk', x.name, x.id, `milk:${x.id}`, startOf(x), (m) => supplyMonth(x, s.supplyDays, m, today).amount);
  if (s.batches.length)
    monthly('dhobi', 'Dhobi', 'dhobi', 'dhobi', s.batches.reduce((a, b) => (b.given < a ? b.given : a), today), (m) => dhobiMonth(s.batches, m));
  for (const h of s.helpers)
    monthly('help', h.name, h.id, `help:${h.id}`, h.startDate, (m) => salaryFor(h, s.leaveDays, m, today).amount);

  for (const b of s.bills) {
    if (b.stopped) continue;
    for (const dueDate of dueDates(b)) {
      const key = `bill:${b.id}:${dueDate}`, paid = byKey.get(key) ?? [];
      if (!paid.some((p) => p.settles)) {
        const paidSum = sum(paid, 'amount');
        out.push({ key, label: b.name, kind: 'bill', refId: b.id, dueDate, total: b.amount, paid: paidSum,
          due: b.amount === null ? null : Math.max(0, round2(b.amount - paidSum)), running: false });
        if (dueDate > today) break; // one upcoming date is enough
      }
    }
  }
  return out.sort((a, b) => Number(a.running) - Number(b.running) || a.dueDate.localeCompare(b.dueDate));
}

/** `settle` clears the whole due even when the amount is rounded down. */
export function paymentFor(d: Due, amount: number, settle: boolean, paidOn: string, extra: Partial<Payment> = {}): Omit<Payment, 'updatedAt'> {
  const settles = settle || (d.due !== null && amount >= d.due);
  return {
    // The same bill settled on two devices must merge into one payment. Running totals can be settled more than once.
    id: d.kind === 'bill' && settles ? `pay:${d.key}` : newId(),
    key: d.key, label: d.label, kind: d.kind, amount: round2(amount),
    covers: round2(settles ? Math.max(amount, d.due ?? 0) : amount), settles, paidOn, ...extra,
  };
}
