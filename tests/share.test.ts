import { expect, test } from 'vitest';
import { dhobiText, listText, salaryText, shoppingText, supplyText } from '../src/domain/share';

test('shared lists read well as plain messages', () => {
  expect(shoppingText([{ id: '1', name: 'Atta', qty: 5, unit: 'kg', auto: true }, { id: '2', name: 'Candles', qty: null, unit: 'pcs', auto: false }]))
    .toBe('Shopping list\n- Atta: 5 kg\n- Candles');
  expect(dhobiText({ id: 'b', updatedAt: 1, given: '2026-12-22', items: [
    { typeId: 's', name: 'Shirt', rate: 10, given: 5, returned: 3, missing: 0 }, { typeId: 'x', name: 'Saree', rate: 0, given: 0, returned: 0, missing: 0 }] }, '2026-12-25'))
    .toBe('Dhobi, given 22 Dec\n- Shirt: 5 (3 back)\nTotal: 5 clothes, 2 still to come\nAmount: ₹50');
  const milk = { id: 'm', updatedAt: 1, name: 'Milk', unit: 'L', step: 0.5, plans: [{ from: '2026-12-01', qty: 1, rate: 66 }] };
  const day = (d: string, qty: number) => ({ id: d, updatedAt: 1, supplyId: 'm', date: d, qty });
  expect(supplyText(milk, [day('2026-12-03', 0), day('2026-12-05', 2)], '2026-12', '2026-12-10'))
    .toBe('Milk, December 2026 (up to 10 Dec)\nTotal: 10 L\nNot taken: 3\nDifferent: 5 (2 L)\nAmount: ₹660');
  expect(listText({ id: 'l', updatedAt: 1, name: 'Packing', repeat: 'none', run: 0, items: [{ id: 'a', text: 'Tickets' }, { id: 'b', text: 'Charger' }] }, new Set(['a'])))
    .toBe('Packing\n✓ Tickets\n- Charger');
  expect(salaryText('Sunita', '2026-12', { amount: 2950, leaves: 3.5, deduction: 150, paidLeaves: 2 }))
    .toBe('Sunita, December 2026\nLeave: 3.5 days (2 paid)\nDeducted: ₹150\nSalary: ₹2,950');
});
