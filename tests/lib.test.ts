import { expect, test } from 'vitest';
import { addDays, addMonths, dateOf, daysBetween, daysInMonth, monthEnd, monthOf, relativeDay, shiftMonth } from '../src/lib/dates';
import { convert, qtyText } from '../src/lib/units';
import { round2, rupees } from '../src/lib/format';

test('dates are local, not UTC', () => {
  expect(dateOf(new Date(2026, 0, 5, 0, 10))).toBe('2026-01-05');
  expect(dateOf(new Date(2026, 0, 5, 23, 50))).toBe('2026-01-05');
});
test('day arithmetic crosses months, years and leap days', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(daysBetween('2026-12-25', '2027-01-01')).toBe(7);
  expect(daysBetween('2026-03-01', '2026-02-27')).toBe(-2);
});
test('month steps clamp to the last day but keep the anchor', () => {
  expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  expect(addMonths('2026-01-31', 2)).toBe('2026-03-31');
  expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
});
test('month helpers', () => {
  expect(monthOf('2026-12-25')).toBe('2026-12');
  expect(daysInMonth('2028-02')).toBe(29);
  expect(monthEnd('2026-02')).toBe('2026-02-28');
  expect(shiftMonth('2026-01', -1)).toBe('2025-12');
});
test('units convert within a kind only', () => {
  expect(convert(1, 'kg', 'g')).toBe(1000);
  expect(convert(250, 'ml', 'L')).toBe(0.25);
  expect(convert(2, 'dozen', 'pcs')).toBe(24);
  expect(convert(1, 'packet', 'g')).toBeNull();
  expect(convert(3, 'packet', 'packet')).toBe(3);
});
test('quantities read naturally', () => {
  expect(qtyText(1500, 'g')).toBe('1.5 kg');
  expect(qtyText(0.25, 'kg')).toBe('250 g');
  expect(qtyText(1, 'packet')).toBe('1 packet');
  expect(qtyText(2, 'packet')).toBe('2 packets');
  expect(qtyText(2, 'bunch')).toBe('2 bunches');
  expect(qtyText(3, 'pcs')).toBe('3');
  expect(qtyText(1.5, 'tsp')).toBe('1½ tsp');
  expect(qtyText(0.5, 'pcs')).toBe('½');
  expect(qtyText(0, 'kg')).toBe('0 kg');
});
test('rupees use Indian grouping and drop empty paise', () => {
  expect(rupees(123456.5)).toBe('₹1,23,456.50');
  expect(rupees(2140)).toBe('₹2,140');
  expect(rupees(-20)).toBe('-₹20');
  expect(round2(0.1 + 0.2)).toBe(0.3);
  expect(round2(1.005)).toBe(1.01);
});
test('days are named the way people say them', () => {
  const say = (d: string) => relativeDay(d, '2026-12-25');
  expect(['2026-12-25', '2026-12-26', '2026-12-24', '2026-12-27', '2026-12-22', '2026-12-18', '2027-01-05'].map(say))
    .toEqual(['today', 'tomorrow', 'yesterday', 'Sun', 'Tue', '18 Dec', '5 Jan 2027']);
});
