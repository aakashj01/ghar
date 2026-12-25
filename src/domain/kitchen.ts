import { newId, type Draft } from '../data/store';
import type { Grocery, ShoppingItem, Unit } from '../data/types';
import { daysBetween } from '../lib/dates';
import { catalogueItem, convertItem, ingredientKey } from './ingredients';

const tidy = (n: number) => Math.max(0, Number(n.toFixed(3)));

export const isLow = (g: Grocery) => !g.noRestock && (g.qty <= 0 || (g.lowAt !== null && g.qty < g.lowAt));

const SOON_DAYS = 4;
export function expiryState(g: Grocery, today: string): 'expired' | 'soon' | null {
  if (!g.expiry || g.qty <= 0) return null;
  const left = daysBetween(today, g.expiry);
  return left < 0 ? 'expired' : left < SOON_DAYS ? 'soon' : null;
}

export interface ShoppingRow { id: string; name: string; qty: number | null; unit: Unit; groceryId?: string; auto: boolean; category?: string }

export function shoppingList(groceries: Grocery[], items: ShoppingItem[]) {
  const byId = new Map(groceries.map((g) => [g.id, g]));
  const open = items.filter((i) => !i.boughtOn);
  const taken = new Set(open.flatMap((i) => [i.groceryId ?? '', ingredientKey(i.name)]));
  const category = (r: { name: string; groceryId?: string }) =>
    byId.get(r.groceryId ?? '')?.category ?? catalogueItem(ingredientKey(r.name))?.category ?? 'Other';
  const toBuy: ShoppingRow[] = [
    ...open.map((i) => ({ id: i.id, name: i.name, qty: i.qty, unit: i.unit, groceryId: i.groceryId, auto: false, category: category(i) })),
    ...groceries.filter((g) => isLow(g) && !taken.has(g.id) && !taken.has(ingredientKey(g.name)))
      .map((g) => ({ id: `low:${g.id}`, name: g.name, qty: g.buyQty, unit: g.unit, groceryId: g.id, auto: true, category: g.category })),
  ];
  toBuy.sort((a, b) => a.category!.localeCompare(b.category!) || a.name.localeCompare(b.name));
  return { toBuy, bought: items.filter((i) => i.boughtOn).sort((a, b) => b.updatedAt - a.updatedAt) };
}

function findStock(row: Pick<ShoppingRow, 'name' | 'groceryId'>, groceries: Grocery[]) {
  const key = ingredientKey(row.name);
  return groceries.find((g) => g.id === row.groceryId)
    ?? groceries.find((g) => g.name.toLowerCase() === row.name.toLowerCase())
    ?? groceries.find((g) => ingredientKey(g.name) === key);
}

/** Buying something puts it in the kitchen, adding to what is there under any of its names. */
export function tickShopping(row: ShoppingRow, groceries: Grocery[], today: string): { grocery: Draft<'groceries'>; item: Draft<'shopping'> } {
  const stock = findStock(row, groceries);
  const cat = catalogueItem(ingredientKey(row.name));
  const added = stock
    // A pack that cannot be compared with the stock unit counts as the usual purchase.
    ? (row.qty === null ? stock.buyQty : convertItem(ingredientKey(stock.name), row.qty, row.unit, stock.unit) ?? stock.buyQty)
    : row.qty ?? 1;
  const stale = !!stock?.expiry && (stock.qty <= 0 || stock.expiry < today);
  const grocery: Draft<'groceries'> = stock
    ? { ...stock, qty: tidy(stock.qty + added), expiry: stale ? undefined : stock.expiry }
    : { id: newId(), name: row.name, category: cat?.category ?? 'Other', qty: added, unit: row.unit, lowAt: null, buyQty: added };
  return {
    grocery,
    item: {
      id: row.auto ? newId() : row.id, name: row.name, qty: row.qty, unit: row.unit, groceryId: grocery.id, boughtOn: today,
      undo: { added, expiry: stock?.expiry, created: !stock, auto: row.auto },
    },
  };
}

export function untickShopping(item: ShoppingItem, groceries: Grocery[]) {
  const stock = groceries.find((g) => g.id === item.groceryId);
  const u = item.undo;
  const qty = stock && u ? tidy(stock.qty - u.added) : 0;
  const gone = !!u?.created && qty <= 0;
  return {
    grocery: stock && u && !gone ? { ...stock, qty, expiry: stock.expiry ?? u.expiry } : undefined,
    removeId: stock && gone ? stock.id : undefined,
    /** Items that were on the list because stock was low come back by themselves. */
    item: u?.auto ? undefined : { ...item, boughtOn: undefined, undo: undefined, groceryId: gone ? undefined : item.groceryId },
  };
}

/** Understands "atta 5 kg" and "2 kg onions". */
export function parseLine(line: string): Pick<ShoppingItem, 'name' | 'qty' | 'unit'> {
  const u = '(kg|kgs|g|gm|gms|grams?|l|ltr|litres?|liters?|ml|dozen|packets?|pkt|bunch(?:es)?|pcs|pieces?)?';
  const m = new RegExp(`^(.+?)\\s+(\\d+(?:\\.\\d+)?)\\s*${u}$`, 'i').exec(line.trim()) ?? null;
  const k = m ? null : new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*${u}\\s+(.+)$`, 'i').exec(line.trim());
  const [name, qty, unit] = m ? [m[1], m[2], m[3]] : k ? [k[3], k[1], k[2]] : [line.trim(), null, null];
  const s = unit?.toLowerCase();
  const known: Unit | undefined = !s ? undefined : s.startsWith('kg') ? 'kg' : s.startsWith('g') ? 'g' : s === 'ml' ? 'ml' : s.startsWith('l') ? 'L'
    : s === 'dozen' ? 'dozen' : s.startsWith('pack') || s === 'pkt' ? 'packet' : s.startsWith('bunch') ? 'bunch' : 'pcs';
  const cat = catalogueItem(ingredientKey(name));
  return { name: name[0] ? name[0].toUpperCase() + name.slice(1) : name, qty: qty ? Number(qty) : cat?.buyQty ?? null, unit: known ?? (qty ? 'pcs' : cat?.unit ?? 'pcs') };
}
