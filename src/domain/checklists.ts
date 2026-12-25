import type { Checklist, ListRepeat, Tick } from '../data/types';
import { monthOf, weekStart } from '../lib/dates';

export const LIST_REPEATS: [ListRepeat, string][] = [
  ['none', 'Until I restart it'], ['daily', 'Every day'], ['weekly', 'Every Monday'], ['monthly', 'On the 1st'],
];
/** A tick counts only in the period it was made, so repeating lists reset without anything running. */
export const periodOf = (l: Pick<Checklist, 'repeat' | 'run'>, today: string): string =>
  l.repeat === 'daily' ? today : l.repeat === 'weekly' ? `w${weekStart(today)}` : l.repeat === 'monthly' ? monthOf(today) : `run${l.run}`;

export const isTicked = (l: Checklist, itemId: string, ticks: Tick[], today: string) =>
  ticks.find((t) => t.id === `${l.id}:${itemId}`)?.period === periodOf(l, today);

export const progress = (l: Checklist, ticks: Tick[], today: string) =>
  ({ done: l.items.filter((i) => isTicked(l, i.id, ticks, today)).length, total: l.items.length });
