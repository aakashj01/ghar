import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { dateOf } from '../lib/dates';
import { store } from '../data/store';

/** The current calendar day. Kept fresh so an app left open overnight moves on. */
export const today = signal(dateOf(new Date()));
const refreshDay = () => { const d = dateOf(new Date()); if (d !== today.value) today.value = d; };

const DEFAULT_SECTION: Record<string, string> = { kitchen: 'stock', daily: 'milk', home: 'lists' };
const VALID = new Set(['today', 'payments', 'kitchen/stock', 'kitchen/shopping', 'kitchen/recipes', 'daily/milk', 'daily/dhobi', 'daily/help', 'home/lists', 'home/inventory', 'home/backup']);
function readRoute(): string {
  const h = location.hash.replace(/^#\/?/, '');
  const full = DEFAULT_SECTION[h] ? `${h}/${DEFAULT_SECTION[h]}` : h;
  return VALID.has(full) ? full : 'today';
}
export const route = signal(readRoute());
export const go = (to: string) => { location.hash = `#/${to}`; };

export interface SheetEntry { id: number; title: string; body: () => ComponentChildren }
export const sheets = signal<SheetEntry[]>([]);
let nextId = 1;
export const openSheet = (title: string, body: () => ComponentChildren) => { sheets.value = [...sheets.value, { id: nextId++, title, body }]; };
export const closeSheet = () => { sheets.value = sheets.value.slice(0, -1); };

export interface ToastEntry { id: number; text: string; action?: { label: string; run: () => void } }
export const toast = signal<ToastEntry | null>(null);
let timer = 0;
export function showToast(text: string, action?: ToastEntry['action'], ms = 6000) {
  clearTimeout(timer);
  const id = nextId++;
  toast.value = { id, text, action };
  if (ms) timer = window.setTimeout(() => { if (toast.value?.id === id) toast.value = null; }, ms);
}
/** Runs a change and offers to undo it. */
export function doWithUndo(text: string, fn: () => void) {
  const undo = store.act(fn);
  showToast(text, { label: 'Undo', run: undo });
}

export function startClock() {
  addEventListener('hashchange', () => { route.value = readRoute(); sheets.value = []; scrollTo(0, 0); });
  addEventListener('visibilitychange', refreshDay);
  addEventListener('focus', refreshDay);
  addEventListener('pageshow', refreshDay);
  setInterval(refreshDay, 20_000);
}

export async function shareText(text: string) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ text }); return; }
    catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); showToast('Copied. Paste it into WhatsApp or anywhere else.'); }
  catch { openSheet('Copy this text', () => text); }
}
