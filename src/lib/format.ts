/** Rounds half up to paise without the 1.005 floating-point slip. */
export const round2 = (n: number) => Math.sign(n) * Number(Math.round(Number(`${Math.abs(n).toFixed(6)}e2`)) + 'e-2');

const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const paise = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function rupees(n: number): string {
  const r = round2(Math.abs(n));
  return `${n < 0 && r > 0 ? '-' : ''}₹${(Number.isInteger(r) ? whole : paise).format(r)}`;
}
/** At most 3 decimals, no trailing zeros. */
export const num = (n: number) => String(Number(n.toFixed(3)));
export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
