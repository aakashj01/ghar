import type { Unit } from '../data/types';
import { num } from './format';

export const UNITS: Unit[] = ['g', 'kg', 'ml', 'L', 'pcs', 'dozen', 'packet', 'bunch'];
const base: Record<Unit, [kind: string, factor: number]> = {
  g: ['mass', 1], kg: ['mass', 1000], ml: ['volume', 1], L: ['volume', 1000],
  pcs: ['count', 1], dozen: ['count', 12], packet: ['packet', 1], bunch: ['bunch', 1],
};
export function convert(qty: number, from: Unit, to: Unit): number | null {
  const [a, fa] = base[from], [b, fb] = base[to];
  return a === b ? (qty * fa) / fb : null;
}
export function qtyText(qty: number, unit: Unit): string {
  if (unit === 'g' && qty >= 1000) return `${num(qty / 1000)} kg`;
  if (unit === 'kg' && qty > 0 && qty < 1) return `${num(qty * 1000)} g`;
  if (unit === 'ml' && qty >= 1000) return `${num(qty / 1000)} L`;
  if (unit === 'L' && qty > 0 && qty < 1) return `${num(qty * 1000)} ml`;
  if (unit === 'pcs') return num(qty);
  if (unit === 'packet') return `${num(qty)} packet${qty === 1 ? '' : 's'}`;
  if (unit === 'bunch') return `${num(qty)} bunch${qty === 1 ? '' : 'es'}`;
  return `${num(qty)} ${unit}`;
}
/** How much one tap of + or − should move a quantity. */
export const stepFor = (unit: Unit): number =>
  ({ g: 100, ml: 100, kg: 0.5, L: 0.5, pcs: 1, dozen: 0.5, packet: 1, bunch: 1 })[unit];
