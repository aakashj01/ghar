import type { Helper, LeaveDay } from '../data/types';
import { addDays, daysInMonth, monthEnd, monthOf, monthStart } from '../lib/dates';
import { round2 } from '../lib/format';
import { latestPlan } from './supplies';

export interface Salary { amount: number; leaves: number; deduction: number; paidLeaves: number }

/** Pay for the days employed so far, less a day's pay for each leave beyond the allowance. */
export function salaryFor(h: Helper, days: LeaveDay[], month: string, today: string): Salary {
  const last = monthEnd(month) < today ? monthEnd(month) : today;
  const inMonth = daysInMonth(month);
  let earned = 0, leaves = 0, perDay = 0, paidLeaves = 0;
  const off = new Map(days.filter((d) => d.helperId === h.id && monthOf(d.date) === month).map((d) => [d.date, d.value]));
  for (let d = monthStart(month); d <= last; d = addDays(d, 1)) {
    const plan = latestPlan(h.plans, d);
    if (!plan || d < h.startDate || (h.endDate && d > h.endDate)) continue;
    perDay = plan.salary / inMonth;
    paidLeaves = plan.paidLeaves;
    earned += perDay;
    leaves += off.get(d) ?? 0;
  }
  const deduction = round2(Math.min(earned, Math.max(0, leaves - paidLeaves) * perDay));
  return { amount: round2(earned - deduction), leaves, deduction, paidLeaves };
}
