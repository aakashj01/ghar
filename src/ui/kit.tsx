import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-preact';
import { daysInMonth, monthName, monthStart, shiftMonth, weekday } from '../lib/dates';
import { num } from '../lib/format';
import { closeSheet, sheets, toast, type SheetEntry } from './state';

type Kids = { children?: ComponentChildren };
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

type BtnProps = Kids & { onClick?: () => void; kind?: 'main' | 'soft' | 'plain' | 'danger'; type?: 'button' | 'submit'; label?: string; disabled?: boolean; pressed?: boolean; small?: boolean; class?: string };
export const Button = ({ kind = 'soft', type = 'button', label, pressed, small, class: c, ...p }: BtnProps) =>
  <button type={type} class={cx('btn', `btn-${kind}`, small && 'btn-small', c)} aria-label={label} aria-pressed={pressed} {...p} />;

export const IconButton = ({ label, onClick, children, disabled }: Kids & { label: string; onClick: () => void; disabled?: boolean }) =>
  <button type="button" class="icon-btn" aria-label={label} title={label} onClick={onClick} disabled={disabled}>{children}</button>;

export function Head({ title, children }: Kids & { title: string }) {
  return <header class="head"><h1>{title}</h1><div class="head-actions">{children}</div></header>;
}
export const Empty = ({ title, children }: Kids & { title: string }) =>
  <div class="empty"><h2>{title}</h2>{children}</div>;

export function Field({ label, hint, children }: Kids & { label: string; hint?: string }) {
  return <label class="field"><span class="field-label">{label}</span>{children}{hint && <span class="hint">{hint}</span>}</label>;
}
interface InputProps {
  label: string; value: string; onInput: (v: string) => void; hint?: string; required?: boolean; placeholder?: string;
  type?: 'text' | 'date'; inputMode?: 'text' | 'decimal'; pattern?: string; title?: string; min?: string; max?: string;
}
export const TextField = ({ label, hint, onInput, type = 'text', ...p }: InputProps) =>
  <Field label={label} hint={hint}><input type={type as 'text'} autocomplete="off" {...p} onInput={(e) => onInput(e.currentTarget.value)} /></Field>;
export const NumberField = (p: InputProps) => <TextField inputMode="decimal" pattern="[0-9,]*[.]?[0-9]*" title="Numbers only" {...p} />;
export const DateField = (p: InputProps) => <TextField type="date" {...p} />;

/** Reads "1,500" and "12.5"; empty or not a number gives null. */
export function toNum(s: string): number | null {
  const t = s.replace(/[,\s₹]/g, '');
  const n = Number(t);
  return t === '' || !Number.isFinite(n) || n < 0 ? null : n;
}
export const numStr = (n: number | null | undefined) => (n === null || n === undefined ? '' : num(n));

export function SelectField<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (v: T) => void; options: readonly (T | readonly [T, string])[]; hint?: string }) {
  return <Field label={label} hint={hint}><select value={value} onChange={(e) => onChange(e.currentTarget.value as T)}>
    {options.map((o) => { const [v, t] = typeof o === 'string' ? [o, o] : o as [T, string]; return <option value={v} key={v} selected={v === value}>{t}</option>; })}
  </select></Field>;
}
export const Check = ({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) =>
  <label class="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} /><span>{label}{hint && <span class="hint">{hint}</span>}</span></label>;

export function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return <div class="chips" role="group" aria-label={label}>
    {options.map(([v, t]) => <button type="button" key={v} class="chip" aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}
  </div>;
}
export function Stepper({ label, value, step = 1, max = Infinity, text, onChange }: { label: string; value: number; step?: number; max?: number; text?: string; onChange: (n: number) => void }) {
  const move = (by: number) => onChange(Math.min(max, Math.max(0, Number((value + by).toFixed(3)))));
  return <div class="stepper" role="group" aria-label={label}>
    <button type="button" aria-label={`Less ${label}`} disabled={value <= 0} onClick={() => move(-step)}><Minus size={18} /></button>
    <output>{text ?? num(value)}</output>
    <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => move(step)}><Plus size={18} /></button>
  </div>;
}
export function MonthNav({ month, onChange, last }: { month: string; onChange: (m: string) => void; last?: string }) {
  return <div class="month-nav">
    <IconButton label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}><ChevronLeft /></IconButton>
    <strong aria-live="polite">{monthName(month)}</strong>
    <IconButton label="Next month" disabled={!!last && month >= last} onClick={() => onChange(shiftMonth(month, 1))}><ChevronRight /></IconButton>
  </div>;
}
export interface Cell { text?: string; tone?: 'usual' | 'none' | 'more' | 'half'; off?: boolean; say: string }
/** The wall calendar: Sundays in red, today ringed, one tap per day. */
export function MonthGrid({ month, today, cell, onTap }: { month: string; today: string; cell: (date: string) => Cell; onTap: (date: string) => void }) {
  const blanks = weekday(monthStart(month));
  return <div class="cal">
    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => <span class={cx('cal-dow', i === 0 && 'sunday')} key={d}>{d}</span>)}
    {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
    {Array.from({ length: daysInMonth(month) }, (_, i) => {
      const date = `${month}-${String(i + 1).padStart(2, '0')}`, c = cell(date);
      return <button type="button" key={date} disabled={c.off} aria-label={`${i + 1} ${monthName(month)}: ${c.say}`}
        class={cx('cal-day', c.tone && `is-${c.tone}`, (blanks + i) % 7 === 0 && 'sunday', date === today && 'is-today')} onClick={() => onTap(date)}>
        <b>{i + 1}</b><span>{c.text}</span>
      </button>;
    })}
  </div>;
}

function SheetView({ entry }: { entry: SheetEntry }) {
  const ref = useRef<HTMLDialogElement>(null), typed = useRef(false), id = useId();
  useEffect(() => { ref.current?.showModal(); }, []);
  const Body = entry.body;
  return <dialog ref={ref} class="sheet" aria-labelledby={id} onClose={() => { if (sheets.value.some((s) => s.id === entry.id)) closeSheet(); }}
    onInput={() => { typed.current = true; }}
    // A stray tap outside must not throw away a half-filled form.
    onClick={(e) => { if (e.target === ref.current && !typed.current) closeSheet(); }}>
    <div class="sheet-inner">
      <div class="sheet-head"><h2 id={id} tabIndex={-1} autofocus>{entry.title}</h2><IconButton label="Close" onClick={closeSheet}><X /></IconButton></div>
      <Body />
    </div>
  </dialog>;
}
export const Sheets = () => <>{sheets.value.map((s) => <SheetView key={s.id} entry={s} />)}</>;

export function Toast() {
  const ref = useRef<HTMLDivElement>(null), t = toast.value;
  // In the top layer, so it is visible over an open sheet too.
  useEffect(() => { const el = ref.current; if (!el?.showPopover) return; if (el.matches(':popover-open')) el.hidePopover(); if (t) el.showPopover(); }, [t?.id]);
  return <div ref={ref} popover="manual" class="toast" role="status">
    {t && <><span>{t.text}</span>{t.action && <button type="button" onClick={() => { toast.value = null; t.action!.run(); }}>{t.action.label}</button>}</>}
  </div>;
}
/** Save on the right, delete on the left when editing. */
export const FormEnd = ({ save, onDelete, deleteLabel = 'Delete' }: { save: string; onDelete?: () => void; deleteLabel?: string }) =>
  <div class="form-end">{onDelete && <Button kind="danger" onClick={onDelete}>{deleteLabel}</Button>}<Button kind="main" type="submit">{save}</Button></div>;
export const Form = ({ onSave, children }: Kids & { onSave: () => void }) =>
  <form class="form" onSubmit={(e) => { e.preventDefault(); onSave(); }}>{children}</form>;
