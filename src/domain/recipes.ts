import type { Grocery, Ingredient, Recipe } from '../data/types';
import { expiryState } from './kitchen';
import { catalogueItem, convertItem, ingredientKey } from './ingredients';

export type Status = 'have' | 'short' | 'missing' | 'basic' | 'optional';
export interface MatchedItem extends Ingredient { status: Status }
export interface Match { recipe: Recipe; items: MatchedItem[]; need: number; usesSoon: string[] }

/** Ready-made paste stands in for either of its parts. */
const STANDS_IN: Record<string, string> = { ginger: 'ginger-garlic-paste', garlic: 'ginger-garlic-paste' };

const usable = (groceries: Grocery[], today: string) => groceries.filter((g) => expiryState(g, today) !== 'expired');
const scale = (qty: number | null, serves: number, of: number) => (qty === null ? null : Number(((qty * serves) / of).toFixed(3)));

function statusOf(i: Ingredient, stock: Grocery[]): Status {
  const key = ingredientKey(i.item);
  const mine = stock.filter((g) => ingredientKey(g.name) === key);
  const inStock = mine.filter((g) => g.qty > 0);
  const basic = catalogueItem(key)?.basic;
  if (!inStock.length) {
    if (i.optional) return 'optional';
    if (basic && !mine.length) return 'basic';
    const other = STANDS_IN[key];
    return other && stock.some((g) => g.qty > 0 && ingredientKey(g.name) === other) ? 'have' : 'missing';
  }
  if (basic || i.qty === null) return 'have';
  let total = 0;
  for (const g of inStock) {
    const q = convertItem(key, g.qty, g.unit, i.unit);
    if (q === null) return 'have'; // a packet of unknown size: assume it is enough
    total += q;
  }
  return total + 1e-6 >= i.qty ? 'have' : i.optional ? 'optional' : 'short';
}

export function matchRecipe(recipe: Recipe, groceries: Grocery[], today: string, serves = recipe.serves): Match {
  const stock = usable(groceries, today);
  const items = recipe.ingredients.map((i) => {
    const scaled = { ...i, qty: scale(i.qty, serves, recipe.serves) };
    return { ...scaled, status: statusOf(scaled, stock) };
  });
  const keys = new Set(recipe.ingredients.map((i) => ingredientKey(i.item)));
  return {
    recipe, items,
    need: items.filter((i) => i.status === 'missing' || i.status === 'short').length,
    usesSoon: stock.filter((g) => expiryState(g, today) === 'soon' && keys.has(ingredientKey(g.name))).map((g) => g.name),
  };
}

export const rankRecipes = (recipes: Recipe[], groceries: Grocery[], today: string): Match[] =>
  recipes.map((r) => matchRecipe(r, groceries, today))
    .sort((a, b) => a.need - b.need || b.usesSoon.length - a.usesSoon.length || a.recipe.name.localeCompare(b.recipe.name));

/** New stock levels after cooking. Uses what expires first; skips amounts that cannot be compared. */
export function cookPlan(recipe: Recipe, groceries: Grocery[], today: string, serves: number): { id: string; qty: number }[] {
  const left = new Map<string, number>();
  const stock = usable(groceries, today).filter((g) => g.qty > 0)
    .sort((a, b) => (a.expiry ?? '9999').localeCompare(b.expiry ?? '9999'));
  for (const i of recipe.ingredients) {
    const key = ingredientKey(i.item);
    let want = scale(i.qty, serves, recipe.serves);
    if (want === null) continue;
    for (const g of stock) {
      if (want <= 0) break;
      if (ingredientKey(g.name) !== key) continue;
      const need = convertItem(key, want, i.unit, g.unit);
      if (need === null) continue;
      const had = left.get(g.id) ?? g.qty, used = Math.min(had, need);
      left.set(g.id, Number((had - used).toFixed(3)));
      want = need > 0 ? want * (1 - used / need) : 0;
      if (want < 1e-6) want = 0;
    }
  }
  return [...left].map(([id, qty]) => ({ id, qty }));
}
