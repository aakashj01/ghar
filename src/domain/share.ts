import type { Checklist, DhobiBatch, Supply, SupplyDay } from '../data/types';
import { monthEnd, monthName, monthOf, shortDate } from '../lib/dates';
import { num, plural, rupees } from '../lib/format';
import { qtyText } from '../lib/units';
import { batchTotals } from './dhobi';
import type { Salary } from './help';
import type { ShoppingRow } from './kitchen';
import { planOn, supplyMonth } from './supplies';

export const shoppingText = (rows: ShoppingRow[]) =>
  ['Shopping list', ...rows.map((r) => `- ${r.name}${r.qty === null ? '' : `: ${qtyText(r.qty, r.unit)}`}`)].join('\n');

export function dhobiText(b: DhobiBatch, today: string): string {
  const t = batchTotals(b);
  const lines = b.items.filter((i) => i.given > 0).map((i) => {
    const notes = [i.returned && `${i.returned} back`, i.missing && `${i.missing} missing`].filter(Boolean).join(', ');
    return `- ${i.name}: ${i.given}${notes ? ` (${notes})` : ''}`;
  });
  return [`Dhobi, given ${shortDate(b.given, today)}`, ...lines,
    `Total: ${plural(t.given, 'piece of clothing', 'clothes')}${t.out ? `, ${t.out} still to come` : ''}`,
    ...(t.amount ? [`Amount: ${rupees(t.amount)}`] : [])].join('\n');
}

export function supplyText(s: Supply, days: SupplyDay[], month: string, today: string): string {
  const t = supplyMonth(s, days, month, today);
  const partial = month === monthOf(today) && today < monthEnd(month);
  const mine = days.filter((d) => d.supplyId === s.id && monthOf(d.date) === month && d.date <= today && planOn(s, d.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  const dayNo = (d: SupplyDay) => Number(d.date.slice(8));
  const skipped = mine.filter((d) => d.qty === 0).map(dayNo);
  const changed = mine.filter((d) => d.qty > 0 && d.qty !== planOn(s, d.date)!.qty).map((d) => `${dayNo(d)} (${num(d.qty)} ${s.unit})`);
  return [`${s.name}, ${monthName(month)}${partial ? ` (up to ${shortDate(today, today)})` : ''}`,
    `Total: ${num(t.qty)} ${s.unit}`,
    ...(skipped.length ? [`Not taken: ${skipped.join(', ')}`] : []),
    ...(changed.length ? [`Different: ${changed.join(', ')}`] : []),
    `Amount: ${rupees(t.amount)}`].join('\n');
}

export const listText = (l: Checklist, done: Set<string>) =>
  [l.name, ...l.items.map((i) => `${done.has(i.id) ? '✓' : '-'} ${i.text}`)].join('\n');

export const salaryText = (name: string, month: string, s: Salary) =>
  [`${name}, ${monthName(month)}`, `Leave: ${plural(s.leaves, 'day')} (${num(s.paidLeaves)} paid)`,
    ...(s.deduction ? [`Deducted: ${rupees(s.deduction)}`] : []), `Salary: ${rupees(s.amount)}`].join('\n');
