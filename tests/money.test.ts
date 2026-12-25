import { describe, expect, test } from 'vitest';
import type { Bill, DhobiBatch, Helper, LeaveDay, Payment, Supply, SupplyDay } from '../src/data/types';
import { planOn, qtyOn, supplyMonth, withPlan } from '../src/domain/supplies';
import { batchTotals, closeBatch } from '../src/domain/dhobi';
import { salaryFor } from '../src/domain/help';
import { occurrences } from '../src/domain/bills';
import { allDues, paymentFor, type DueState } from '../src/domain/dues';

const u = 1;
const milk: Supply = { id: 'milk', updatedAt: u, name: 'Milk', unit: 'L', step: 0.5, plans: [{ from: '2026-12-01', qty: 1, rate: 66 }] };
const day = (date: string, qty: number): SupplyDay => ({ id: `milk:${date}`, updatedAt: u, supplyId: 'milk', date, qty });

describe('milk', () => {
  test('usual quantity counts up to today, never the future', () => {
    expect(supplyMonth(milk, [], '2026-12', '2026-12-25')).toEqual({ qty: 25, amount: 1650, days: 25 });
    expect(supplyMonth(milk, [], '2026-12', '2027-02-02')).toEqual({ qty: 31, amount: 2046, days: 31 });
    expect(supplyMonth(milk, [], '2027-01', '2026-12-25').amount).toBe(0);
  });
  test('skips and extras change only their day', () => {
    const days = [day('2026-12-03', 0), day('2026-12-04', 1.5), { ...day('2026-12-05', 9), supplyId: 'other' }];
    expect(supplyMonth(milk, days, '2026-12', '2026-12-10')).toEqual({ qty: 9.5, amount: 627, days: 9 });
    expect(qtyOn(milk, days, '2026-12-03')).toBe(0);
    expect(qtyOn(milk, days, '2026-12-06')).toBe(1);
  });
  test('a mid-month change leaves earlier days at the old rate', () => {
    const changed = withPlan(milk, { from: '2026-12-16', qty: 2, rate: 70 });
    expect(supplyMonth(changed, [], '2026-12', '2026-12-31').amount).toBe(15 * 66 + 16 * 2 * 70);
    expect(planOn(changed, '2026-12-15')!.rate).toBe(66);
    expect(withPlan(changed, { from: '2026-12-16', qty: 1, rate: 71 }).plans).toHaveLength(2);
    // Correcting from an earlier day replaces everything after it, not just the gap.
    expect(planOn(withPlan(changed, { from: '2026-12-10', qty: 1, rate: 68 }), '2026-12-20')!.rate).toBe(68);
  });
  test('nothing before the first day or after the last', () => {
    const s = { ...milk, plans: [{ from: '2026-12-10', qty: 1, rate: 60 }], endDate: '2026-12-12' };
    expect(supplyMonth(s, [], '2026-12', '2026-12-25')).toEqual({ qty: 3, amount: 180, days: 3 });
    expect(qtyOn(s, [], '2026-12-09')).toBe(0);
  });
});

describe('dhobi', () => {
  const item = (name: string, rate: number, given: number, returned = 0, missing = 0) => ({ typeId: name, name, rate, given, returned, missing });
  const batch: DhobiBatch = { id: 'b', updatedAt: u, given: '2026-12-20', items: [item('Shirt', 10, 5, 3), item('Saree', 50, 1)] };
  test('counts what is still out and what is owed', () => {
    expect(batchTotals(batch)).toEqual({ given: 6, returned: 3, missing: 0, out: 3, amount: 100 });
  });
  test('missing pieces are not charged', () => {
    const closed = closeBatch(batch, 'missing');
    expect(batchTotals(closed)).toEqual({ given: 6, returned: 3, missing: 3, out: 0, amount: 30 });
    expect(batchTotals(closeBatch(batch, 'returned'))).toMatchObject({ returned: 6, out: 0, amount: 100 });
  });
});

describe('house help', () => {
  const maid: Helper = { id: 'h', updatedAt: u, name: 'Sunita', role: 'Maid', startDate: '2026-01-01', plans: [{ from: '2026-01-01', salary: 3100, paidLeaves: 2 }] };
  const leave = (date: string, value = 1): LeaveDay => ({ id: `h:${date}`, updatedAt: u, helperId: 'h', date, value });
  test('leave within the allowance costs nothing; beyond it is deducted per day', () => {
    const two = [leave('2026-12-01'), leave('2026-12-02')];
    expect(salaryFor(maid, two, '2026-12', '2026-12-31')).toMatchObject({ leaves: 2, deduction: 0, amount: 3100 });
    expect(salaryFor(maid, [...two, leave('2026-12-03'), leave('2026-12-04', 0.5)], '2026-12', '2026-12-31'))
      .toMatchObject({ leaves: 3.5, deduction: 150, amount: 2950 });
  });
  test('joining or leaving mid-month is paid for the days worked', () => {
    expect(salaryFor({ ...maid, startDate: '2026-12-22', plans: [{ from: '2026-12-22', salary: 3100, paidLeaves: 2 }] }, [], '2026-12', '2026-12-31').amount).toBe(1000);
    expect(salaryFor({ ...maid, endDate: '2026-12-10' }, [], '2026-12', '2026-12-31').amount).toBe(1000);
    expect(salaryFor({ ...maid, endDate: '2026-11-10' }, [], '2026-12', '2026-12-31').amount).toBe(0);
  });
  test('a raise from the 16th splits the month', () => {
    const raised = { ...maid, plans: [...maid.plans, { from: '2026-12-16', salary: 6200, paidLeaves: 2 }] };
    expect(salaryFor(raised, [], '2026-12', '2026-12-31').amount).toBe(15 * 100 + 16 * 200);
  });
  test('the current month counts days so far', () => {
    expect(salaryFor(maid, [], '2026-12', '2026-12-10').amount).toBe(1000);
  });
  test('salary never goes below zero', () => {
    const all = Array.from({ length: 10 }, (_, i) => leave(`2026-12-${String(i + 1).padStart(2, '0')}`));
    expect(salaryFor({ ...maid, startDate: '2026-12-01', endDate: '2026-12-10', plans: [{ from: '2026-12-01', salary: 3100, paidLeaves: 0 }] }, all, '2026-12', '2026-12-31').amount).toBe(0);
  });
});

const rent: Bill = { id: 'rent', updatedAt: u, name: 'Rent', category: 'Rent', amount: 15000, firstDue: '2026-10-31', repeat: 'monthly' };
describe('bill dates', () => {
  test('due on the 31st falls on the last day of short months and returns', () => {
    expect(occurrences(rent, '2027-03-31')).toEqual(['2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31']);
  });
  test('other repeats', () => {
    expect(occurrences({ ...rent, repeat: 'none' }, '2027-03-31')).toEqual(['2026-10-31']);
    expect(occurrences({ ...rent, repeat: 'weekly' }, '2026-11-14')).toEqual(['2026-10-31', '2026-11-07', '2026-11-14']);
    expect(occurrences({ ...rent, repeat: 'yearly' }, '2027-12-01')).toEqual(['2026-10-31', '2027-10-31']);
    expect(occurrences(rent, '2026-10-01')).toEqual([]);
  });
});

describe('everything owed', () => {
  const state = (extra: Partial<DueState> = {}): DueState =>
    ({ supplies: [], supplyDays: [], batches: [], helpers: [], leaveDays: [], bills: [], payments: [], ...extra });
  const pay = (...p: Omit<Payment, 'updatedAt'>[]) => p.map((x) => ({ ...x, updatedAt: u }));

  test('each unpaid month of a bill is listed, plus the next one coming', () => {
    const d = allDues(state({ bills: [rent] }), '2026-12-25');
    expect(d.map((x) => [x.dueDate, x.due])).toEqual([['2026-10-31', 15000], ['2026-11-30', 15000], ['2026-12-31', 15000]]);
  });
  test('when all is paid, the next one still shows', () => {
    const s = state({ bills: [{ ...rent, firstDue: '2026-12-05' }] });
    s.payments = pay(paymentFor(allDues(s, '2026-12-25')[0], 15000, true, '2026-12-05'));
    expect(allDues(s, '2026-12-25').map((x) => x.dueDate)).toEqual(['2027-01-05']);
  });
  test('a far-off yearly bill still appears once; stopped bills do not', () => {
    const b = { ...rent, firstDue: '2027-08-01', repeat: 'yearly' as const };
    expect(allDues(state({ bills: [b] }), '2026-12-25').map((x) => x.dueDate)).toEqual(['2027-08-01']);
    expect(allDues(state({ bills: [{ ...rent, stopped: true }] }), '2026-12-25')).toEqual([]);
  });
  test('part payment leaves the balance; settling clears it', () => {
    const s = state({ bills: [{ ...rent, repeat: 'none' }] });
    const [due] = allDues(s, '2026-12-25');
    s.payments = pay(paymentFor(due, 5000, false, '2026-12-25'));
    const [left] = allDues(s, '2026-12-25');
    expect(left).toMatchObject({ total: 15000, paid: 5000, due: 10000 });
    s.payments.push(...pay(paymentFor(left, 9990, true, '2026-12-25')));
    expect(allDues(s, '2026-12-25')).toEqual([]);
  });
  test('paying the same bill on two devices merges into one payment', () => {
    const [due] = allDues(state({ bills: [rent] }), '2026-12-25');
    expect(paymentFor(due, 15000, true, '2026-12-25').id).toBe(paymentFor(due, 15000, true, '2026-12-26').id);
  });
  test('changing a bill amount later does not re-open what is settled', () => {
    const s = state({ bills: [{ ...rent, repeat: 'none' }] });
    s.payments = pay(paymentFor(allDues(s, '2026-12-25')[0], 15000, true, '2026-12-25'));
    s.bills = [{ ...rent, repeat: 'none', amount: 16000 }];
    expect(allDues(s, '2026-12-25')).toEqual([]);
  });
  test('a bill whose amount varies is due without a total', () => {
    const [d] = allDues(state({ bills: [{ ...rent, amount: null, repeat: 'none' }] }), '2026-12-25');
    expect(d).toMatchObject({ total: null, due: null });
  });
  test('milk, dhobi and salary land by month: finished months are due, this month is adding up', () => {
    const s = state({
      supplies: [{ ...milk, plans: [{ from: '2026-11-21', qty: 1, rate: 60 }] }],
      batches: [{ id: 'b', updatedAt: u, given: '2026-12-02', items: [{ typeId: 's', name: 'Shirt', rate: 10, given: 4, returned: 4, missing: 0 }] }],
    });
    const d = allDues(s, '2026-12-05');
    expect(d.map((x) => [x.key, x.due, x.running])).toEqual([
      ['milk:milk:2026-11', 600, false], ['milk:milk:2026-12', 300, true], ['dhobi:2026-12', 40, true],
    ]);
    expect(d[0].dueDate).toBe('2026-11-30');
  });
  test('rounding down settles the month, and a later correction re-opens only the difference', () => {
    const s = state({ supplies: [{ ...milk, plans: [{ from: '2026-11-01', qty: 0.5, rate: 65 }], endDate: '2026-11-03' }] });
    const [due] = allDues(s, '2026-12-05');
    expect(due.due).toBe(97.5);
    s.payments = pay(paymentFor(due, 97, true, '2026-12-01'));
    expect(allDues(s, '2026-12-05')).toEqual([]);
    s.supplyDays = [{ ...day('2026-11-02', 1.5) }];
    expect(allDues(s, '2026-12-05')[0]).toMatchObject({ due: 65 });
  });
  test('paying milk early this month covers only what had added up', () => {
    const s = state({ supplies: [milk] });
    s.payments = pay(paymentFor(allDues(s, '2026-12-10')[0], 660, true, '2026-12-10'));
    expect(allDues(s, '2026-12-10')).toEqual([]);
    expect(allDues(s, '2026-12-12')[0].due).toBe(132);
    s.payments.push(...pay(paymentFor(allDues(s, '2026-12-12')[0], 132, true, '2026-12-12')));
    expect(s.payments[0].id).not.toBe(s.payments[1].id);
    expect(allDues(s, '2026-12-12')).toEqual([]);
  });
  test('an advance larger than the salary so far shows as nothing owed yet, not a negative', () => {
    const s = state({ helpers: [{ id: 'h', updatedAt: u, name: 'Sunita', role: 'Maid', startDate: '2026-12-01', plans: [{ from: '2026-12-01', salary: 3100, paidLeaves: 2 }] }] });
    s.payments = pay(paymentFor(allDues(s, '2026-12-05')[0], 2000, false, '2026-12-05'));
    expect(allDues(s, '2026-12-05')).toEqual([]);
    expect(allDues(s, '2027-01-02')[0]).toMatchObject({ total: 3100, paid: 2000, due: 1100 });
  });
});
