import { describe, expect, test } from 'vitest';
import type { Checklist, Grocery, OwnRecipe, ShoppingItem, Tick } from '../src/data/types';
import { expiryState, isLow, parseLine, shoppingList, tickShopping, untickShopping } from '../src/domain/kitchen';
import { CATALOGUE, convertItem, ingredientKey } from '../src/domain/ingredients';
import { cookPlan, matchRecipe, rankRecipes } from '../src/domain/recipes';
import { RECIPES } from '../src/domain/recipe-data';
import { isTicked, periodOf, progress } from '../src/domain/checklists';

const T = '2026-12-25';
let n = 0;
const g = (name: string, qty: number, unit: Grocery['unit'] = 'kg', extra: Partial<Grocery> = {}): Grocery =>
  ({ id: `g${n++}`, updatedAt: 1, name, category: 'Other', qty, unit, lowAt: null, buyQty: 1, ...extra });

describe('stock and shopping', () => {
  test('low means below the level, or run out', () => {
    expect(isLow(g('Atta', 1, 'kg', { lowAt: 2 }))).toBe(true);
    expect(isLow(g('Atta', 2, 'kg', { lowAt: 2 }))).toBe(false);
    expect(isLow(g('Atta', 0))).toBe(true);
    expect(isLow(g('Atta', 0, 'kg', { noRestock: true }))).toBe(false);
  });
  test('expiry', () => {
    expect(expiryState(g('Curd', 1, 'kg', { expiry: '2026-12-24' }), T)).toBe('expired');
    expect(expiryState(g('Curd', 1, 'kg', { expiry: '2026-12-25' }), T)).toBe('soon');
    expect(expiryState(g('Curd', 1, 'kg', { expiry: '2026-12-28' }), T)).toBe('soon');
    expect(expiryState(g('Curd', 1, 'kg', { expiry: '2027-01-20' }), T)).toBe(null);
    expect(expiryState(g('Curd', 0, 'kg', { expiry: '2026-12-24' }), T)).toBe(null);
  });
  test('low items appear by themselves, once, and not beside a hand-added twin', () => {
    const atta = g('Atta', 0.5, 'kg', { lowAt: 2, buyQty: 5 }), rice = g('Rice', 9);
    expect(shoppingList([atta, rice], []).toBuy).toMatchObject([{ name: 'Atta', qty: 5, groceryId: atta.id, auto: true }]);
    const manual: ShoppingItem = { id: 's', updatedAt: 1, name: 'Atta', qty: 10, unit: 'kg', groceryId: atta.id };
    expect(shoppingList([atta], [manual]).toBuy).toMatchObject([{ id: 's', qty: 10, auto: false }]);
  });
  test('ticking restocks and unticking puts it back, expiry included', () => {
    const curd = g('Curd', 0, 'g', { buyQty: 400, expiry: '2026-12-01' });
    const row = shoppingList([curd], []).toBuy[0];
    const { grocery, item } = tickShopping(row, [curd], T);
    expect(grocery).toMatchObject({ id: curd.id, qty: 400, expiry: undefined });
    expect(item).toMatchObject({ boughtOn: T, groceryId: curd.id });
    const back = untickShopping({ ...item, updatedAt: 1 }, [{ ...grocery, updatedAt: 1 }]);
    expect(back.grocery).toMatchObject({ qty: 0, expiry: '2026-12-01' });
  });
  test('unticking after some was used never goes negative', () => {
    const atta = g('Atta', 0, 'kg', { buyQty: 5 });
    const { item } = tickShopping(shoppingList([atta], []).toBuy[0], [atta], T);
    expect(untickShopping({ ...item, updatedAt: 1 }, [{ ...atta, qty: 3 }]).grocery!.qty).toBe(0);
  });
  test('a different unit is converted into the stock unit', () => {
    const rice = g('Rice', 1, 'kg');
    const { grocery } = tickShopping({ id: 's', name: 'Rice', qty: 500, unit: 'g', groceryId: rice.id, auto: false }, [rice], T);
    expect(grocery.qty).toBe(1.5);
  });
  test('something new joins the kitchen; the same name joins the stock already there', () => {
    const fresh = tickShopping({ id: 's', name: 'Paneer', qty: 200, unit: 'g', auto: false }, [], T);
    expect(fresh.grocery).toMatchObject({ name: 'Paneer', qty: 200, unit: 'g', category: 'Dairy & eggs' });
    expect(untickShopping({ ...fresh.item, updatedAt: 1 }, [{ ...fresh.grocery, updatedAt: 1 }])).toMatchObject({ removeId: fresh.grocery.id });
    const pyaz = g('Pyaz', 1, 'kg');
    expect(tickShopping({ id: 's', name: 'Onion', qty: 1, unit: 'kg', auto: false }, [pyaz], T).grocery).toMatchObject({ id: pyaz.id, qty: 2 });
  });
});

test.each([
  ['atta 5 kg', { name: 'Atta', qty: 5, unit: 'kg' }], ['2 kg onions', { name: 'Onions', qty: 2, unit: 'kg' }], ['Milk 500ml', { name: 'Milk', qty: 500, unit: 'ml' }],
  ['2 lemons', { name: 'Lemons', qty: 2, unit: 'pcs' }], ['maggi 4 packets', { name: 'Maggi', qty: 4, unit: 'packet' }], ['1.5 litre oil', { name: 'Oil', qty: 1.5, unit: 'L' }],
  ['candles', { name: 'Candles', qty: null, unit: 'pcs' }], ['paneer', { name: 'Paneer', qty: 200, unit: 'g' }], ['7up', { name: '7up', qty: null, unit: 'pcs' }],
])('typing "%s"', (line, want) => expect(parseLine(line)).toEqual(want));

describe('ingredient names', () => {
  test.each([
    ['Pyaz', 'onion'], ['Onions', 'onion'], ['Tamatar', 'tomato'], ['Tomatoes', 'tomato'], ['Amul milk', 'milk'], ['Milk', 'milk'],
    ['Coconut milk', 'coconut-milk'], ['Toor dal (Tata)', 'toor-dal'], ['Arhar Dal', 'toor-dal'], ['Basmati rice India Gate', 'rice'],
    ['Haldi powder', 'turmeric'], ['Red chilli powder', 'red-chilli-powder'], ['Green chillies', 'green-chilli'], ['Dahi', 'curd'],
    ['Ginger garlic paste', 'ginger-garlic-paste'], ['Chicken', 'chicken'], ['Eggs', 'egg'], ['Aloo', 'potato'], ['Besan', 'besan'],
    ['Coriander leaves', 'coriander-leaves'], ['Dhania powder', 'coriander-powder'], ['Mustard oil', 'oil'], ['Mustard seeds', 'mustard-seeds'],
  ])('%s is %s', (name, key) => expect(ingredientKey(name)).toBe(key));
  test.each(['Tomato ketchup', 'Tomato soup', 'Potato chips', 'Milk chocolate', 'Chicken masala', 'Mango pickle', 'Rice cooker', 'Lemon dishwash gel'])(
    '%s is not taken for its first word', (name) => expect(['tomato', 'potato', 'milk', 'chicken', 'mango', 'rice', 'lemon']).not.toContain(ingredientKey(name)));
  test('pieces and weight compare through a typical size', () => {
    expect(convertItem('onion', 2, 'pcs', 'g')).toBe(200);
    expect(convertItem('onion', 0.5, 'kg', 'pcs')).toBe(5);
    expect(convertItem('onion', 1, 'packet', 'g')).toBeNull();
  });
});

const poha: OwnRecipe = { id: 'p', updatedAt: 1, name: 'Poha', category: 'Breakfast', diet: 'veg', minutes: 15, serves: 2, steps: [],
  ingredients: [{ item: 'Poha', qty: 200, unit: 'g' }, { item: 'Onion', qty: 1, unit: 'pcs' }, { item: 'Turmeric', qty: 0.5, unit: 'tsp' }, { item: 'Peanuts', qty: 30, unit: 'g', optional: true }] };
const status = (stock: Grocery[], serves = 2) => Object.fromEntries(matchRecipe(poha, stock, T, serves).items.map((i) => [i.item, i.status]));

describe('what can be cooked', () => {
  test('have, short, missing, optional and basics', () => {
    expect(status([g('Poha', 1), g('Pyaz', 50, 'g')])).toEqual({ Poha: 'have', Onion: 'short', Turmeric: 'basic', Peanuts: 'optional' });
    expect(status([])).toMatchObject({ Poha: 'missing', Onion: 'missing' });
    expect(matchRecipe(poha, [g('Poha', 1), g('Onion', 1)], T, 2).need).toBe(0);
  });
  test('more servings need more', () => {
    expect(status([g('Poha', 250, 'g'), g('Onion', 1)]).Poha).toBe('have');
    expect(status([g('Poha', 250, 'g'), g('Onion', 1)], 4).Poha).toBe('short');
  });
  test('expired stock does not count', () => {
    expect(status([g('Poha', 1, 'kg', { expiry: '2026-12-01' })]).Poha).toBe('missing');
  });
  test('two packs of the same thing add up', () => {
    expect(status([g('Poha', 100, 'g'), g('Thick poha', 100, 'g')]).Poha).toBe('have');
  });
  test('a basic is only missing when it is tracked and empty', () => {
    expect(status([g('Haldi', 0, 'g')]).Turmeric).toBe('missing');
  });
  test('a packet of unknown size counts as had', () => {
    expect(status([g('Poha', 1, 'packet')]).Poha).toBe('have');
  });
  test('ready dishes come first, then the fewest to buy', () => {
    const other = { ...poha, id: 'q', name: 'Aaa', ingredients: [{ item: 'Paneer', qty: 1, unit: 'g' as const }, { item: 'Peas', qty: 1, unit: 'g' as const }] };
    expect(rankRecipes([other, poha], [g('Poha', 1), g('Onion', 1)], T).map((r) => r.recipe.id)).toEqual(['p', 'q']);
  });
  test('cooking uses up stock, nearest expiry first, never below zero', () => {
    const old = g('Poha', 150, 'g', { expiry: '2026-12-30' }), fresh = g('Poha', 1, 'kg'), onion = g('Onion', 50, 'g'), pack = g('Peanuts', 1, 'packet');
    const plan = cookPlan(poha, [fresh, old, onion, pack], T, 2);
    expect(plan.map((x) => [x.id, x.qty])).toEqual(expect.arrayContaining([[old.id, 0], [fresh.id, 0.95], [onion.id, 0]]));
    expect(plan).toHaveLength(3);
  });
});

describe('built-in recipes', () => {
  test('at least 50, with unique ids and real content', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(50);
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    for (const r of RECIPES) {
      expect(r.steps.length, r.name).toBeGreaterThanOrEqual(3);
      const oil = r.ingredients.find((i) => i.item === 'Cooking oil');
      if (oil) expect(oil.qty! * (oil.unit === 'tbsp' ? 15 : 1), `${r.name}: frying oil is reused`).toBeLessThanOrEqual(60);
      expect(r.minutes, r.name).toBeGreaterThan(0);
      expect(r.ingredients.length, r.name).toBeGreaterThanOrEqual(3);
    }
  });
  test('every ingredient is in the catalogue and its unit can be compared with stock', () => {
    for (const r of RECIPES) for (const i of r.ingredients) {
      const key = ingredientKey(i.item);
      const c = CATALOGUE.find((x) => x.key === key);
      expect(c, `${r.name}: ${i.item}`).toBeTruthy();
      expect(c!.name).toBe(i.item);
      if (i.qty !== null) expect(convertItem(key!, i.qty, i.unit, c!.unit), `${r.name}: ${i.item} ${i.unit} vs ${c!.unit}`).not.toBeNull();
    }
  });
  test('diet labels match the ingredients', () => {
    for (const r of RECIPES) {
      const keys = r.ingredients.map((i) => ingredientKey(i.item));
      const want = keys.some((k) => ['chicken', 'mutton', 'fish', 'prawns'].includes(k!)) ? 'nonveg' : keys.includes('egg') ? 'egg' : 'veg';
      expect(r.diet, r.name).toBe(want);
    }
  });
});

describe('checklists', () => {
  const list = (repeat: Checklist['repeat'], run = 0): Checklist => ({ id: 'l', updatedAt: 1, name: 'x', repeat, run, items: [{ id: 'a', text: 'a' }, { id: 'b', text: 'b' }] });
  const tick = (period: string): Tick => ({ id: 'l:a', updatedAt: 1, period });
  test('daily clears the next day, weekly on Monday, monthly on the 1st', () => {
    const on = (r: Checklist['repeat'], ticked: string, now: string) => isTicked(list(r), 'a', [tick(periodOf(list(r), ticked))], now);
    expect(on('daily', T, T)).toBe(true);
    expect(on('daily', T, '2026-12-26')).toBe(false);
    expect(on('weekly', T, '2026-12-27')).toBe(true); // Sunday
    expect(on('weekly', T, '2026-12-28')).toBe(false); // Monday
    expect(on('monthly', T, '2026-12-31')).toBe(true);
    expect(on('monthly', T, '2027-01-01')).toBe(false);
    expect(on('none', T, '2027-06-01')).toBe(true);
  });
  test('starting a one-time list again clears it; ticks of removed items are ignored', () => {
    const ticks = [tick('run0'), { id: 'l:gone', updatedAt: 1, period: 'run0' }];
    expect(progress(list('none'), ticks, T)).toEqual({ done: 1, total: 2 });
    expect(progress(list('none', 1), ticks, T)).toEqual({ done: 0, total: 2 });
  });
});
