/** Calendar dates are plain local 'YYYY-MM-DD' strings; months are 'YYYY-MM'. */
const pad = (n: number) => String(n).padStart(2, '0');
const parts = (d: string) => d.split('-').map(Number) as [number, number, number];

export const dateOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Noon avoids any daylight-saving edge when stepping by days. */
export const toDate = (d: string) => { const [y, m, day] = parts(d); return new Date(y, m - 1, day, 12); };

export function addDays(d: string, n: number): string {
  const x = toDate(d);
  x.setDate(x.getDate() + n);
  return dateOf(x);
}
export function daysBetween(a: string, b: string): number {
  const utc = (d: string) => { const [y, m, day] = parts(d); return Date.UTC(y, m - 1, day); };
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}
export const monthOf = (d: string) => d.slice(0, 7);
export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
export const monthStart = (month: string) => `${month}-01`;
export const monthEnd = (month: string) => `${month}-${pad(daysInMonth(month))}`;
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const x = new Date(y, m - 1 + n, 1);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}`;
}
/** Steps whole months from an anchor, falling back to the last day of shorter months. */
export function addMonths(anchor: string, n: number): string {
  const month = shiftMonth(monthOf(anchor), n);
  return `${month}-${pad(Math.min(parts(anchor)[2], daysInMonth(month)))}`;
}
/** 0 = Sunday */
export const weekday = (d: string) => toDate(d).getDay();
export const weekStart = (d: string) => addDays(d, -((weekday(d) + 6) % 7));

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', o);
const monthFmt = fmt({ month: 'long', year: 'numeric' });
const shortFmt = fmt({ day: 'numeric', month: 'short' });
const yearFmt = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const weekdayFmt = fmt({ weekday: 'long' });
const shortWeekdayFmt = fmt({ weekday: 'short' });

export const monthName = (m: string) => monthFmt.format(toDate(monthStart(m)));
export const weekdayName = (d: string) => weekdayFmt.format(toDate(d));
export const shortDate = (d: string, today: string) =>
  (d.slice(0, 4) === today.slice(0, 4) ? shortFmt : yearFmt).format(toDate(d));

/** "today", "tomorrow", "Sun" within the week either side, then a date. */
export function relativeDay(d: string, today: string): string {
  const n = daysBetween(today, d);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  if (Math.abs(n) < 7) return shortWeekdayFmt.format(toDate(d));
  return shortDate(d, today);
}
