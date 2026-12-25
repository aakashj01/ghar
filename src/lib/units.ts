import type { Unit } from '../data/types';
import { num } from './format';

/** Units groceries are kept in. Recipes also use spoons. */
export const UNITS: Unit[] = ['g', 'kg', 'ml', 'L', 'pcs', 'dozen', 'packet', 'bunch'];
export const RECIPE_UNITS: Unit[] = [...UNITS, 'tsp', 'tbsp'];
const base: Record<Unit, [kind: string, factor: number]> = {
  g: ['mass', 1], kg: ['mass', 1000], ml: ['volume', 1], L: ['volume', 1000],
  pcs: ['count', 1], dozen: ['count', 12], packet: ['packet', 1], bunch: ['bunch', 1], tsp: ['volume', 5], tbsp: ['volume', 15],
};
export function convert(qty: number, from: Unit, to: Unit): number | null {
  const [a, fa] = base[from], [b, fb] = base[to];
  return a === b ? (qty * fa) / fb : null;
}
const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
/** 1.5 -> 1½, for things counted by hand. */
function byHand(n: number): string {
  const whole = Math.floor(n), f = FRACTIONS[num(n - whole)];
  return f ? `${whole || ''}${f}` : num(n);
}
export function qtyText(qty: number, unit: Unit): string {
  if (unit === 'g' && qty >= 1000) return `${num(qty / 1000)} kg`;
  if (unit === 'kg' && qty > 0 && qty < 1) return `${num(qty * 1000)} g`;
  if (unit === 'ml' && qty >= 1000) return `${num(qty / 1000)} L`;
  if (unit === 'L' && qty > 0 && qty < 1) return `${num(qty * 1000)} ml`;
  if (unit === 'pcs') return byHand(qty);
  if (unit === 'tsp' || unit === 'tbsp') return `${byHand(qty)} ${unit}`;
  if (unit === 'packet') return `${num(qty)} packet${qty === 1 ? '' : 's'}`;
  if (unit === 'bunch') return `${num(qty)} bunch${qty === 1 ? '' : 'es'}`;
  return `${num(qty)} ${unit}`;
}
/** How much one tap of + or − should move a quantity. */
export const stepFor = (unit: Unit): number =>
  ({ g: 100, ml: 100, kg: 0.5, L: 0.5, pcs: 1, dozen: 0.5, packet: 1, bunch: 1, tsp: 1, tbsp: 1 })[unit];
