import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { Pencil, Plus, Share } from 'lucide-preact';
import { newId, store } from '../data/store';
import type { Supply } from '../data/types';
import { planOn, qtyOn, startOf, supplyMonth, withPlan } from '../domain/supplies';
import { supplyText } from '../domain/share';
import { monthOf, relativeDay, shortDate, weekdayName } from '../lib/dates';
import { num, plural, rupees } from '../lib/format';
import { Button, Check, Chips, cx, DateField, Empty, Form, FormEnd, Head, IconButton, MonthGrid, MonthNav, NumberField, numStr, SelectField, Stepper, TextField, toNum } from '../ui/kit';
import { closeSheet, doWithUndo, openSheet, shareText, today } from '../ui/state';
import { dues } from './derived';
import { openPay } from './pay';

const PRESETS: Record<string, { unit: string; step: number; qty: number }> = {
  Milk: { unit: 'L', step: 0.5, qty: 1 }, Newspaper: { unit: 'paper', step: 1, qty: 1 }, 'Water can': { unit: 'can', step: 1, qty: 1 },
  Curd: { unit: 'kg', step: 0.5, qty: 0.5 }, Eggs: { unit: 'eggs', step: 1, qty: 6 },
};
const chosen = signal<string | null>(null);
const month = signal(monthOf(today.value));

/** Puts a day at a quantity, forgetting the override when it matches the usual. */
export function setDay(s: Supply, date: string, qty: number) {
  const id = `${s.id}:${date}`;
  if (planOn(s, date)?.qty === qty) store.remove('supplyDays', id);
  else store.put('supplyDays', { id, supplyId: s.id, date, qty });
}
export const amountText = (s: Supply, qty: number) => `${num(qty)} ${s.unit}`;

export const openSupplyForm = (s?: Supply) => openSheet(s ? `Edit ${s.name}` : 'Add a daily delivery', () => <SupplyForm s={s} />);
function SupplyForm({ s }: { s?: Supply }) {
  const now = s && (planOn(s, today.value) ?? s.plans[s.plans.length - 1]);
  const [name, setName] = useState(s?.name ?? 'Milk');
  const [unit, setUnit] = useState(s?.unit ?? 'L');
  const [step, setStep] = useState(String(s?.step ?? 0.5));
  const [qty, setQty] = useState(numStr(now?.qty ?? 1));
  const [rate, setRate] = useState(numStr(now?.rate));
  const [from, setFrom] = useState(s ? today.value : `${monthOf(today.value)}-01`);
  const [end, setEnd] = useState(s?.endDate ?? '');
  const changed = !s || toNum(qty) !== now?.qty || toNum(rate) !== now?.rate;
  return <Form onSave={() => {
    const q = toNum(qty), r = toNum(rate);
    if (q === null || r === null || !name.trim()) return;
    const base: Supply = s ?? { id: newId(), updatedAt: 0, name, unit, step: 1, plans: [] };
    let next: Supply = { ...base, name: name.trim(), unit: unit.trim() || 'pcs', step: Number(step), endDate: end || undefined };
    if (changed) next = withPlan(next, { from, qty: q, rate: r });
    closeSheet();
    doWithUndo(s ? 'Saved' : `${next.name} added`, () => store.put('supplies', next));
    chosen.value = next.id;
  }}>
    {!s && <Chips label="Common deliveries" value={name} options={Object.keys(PRESETS).map((p) => [p, p] as const)}
      onChange={(p) => { const x = PRESETS[p]; setName(p); setUnit(x.unit); setStep(String(x.step)); setQty(String(x.qty)); }} />}
    <TextField label="Name" value={name} onInput={setName} required />
    <div class="pair">
      <NumberField label="Usual quantity a day" value={qty} onInput={setQty} required />
      <TextField label="Measured in" value={unit} onInput={setUnit} required />
    </div>
    <div class="pair">
      <NumberField label={`Rate for 1 ${unit || 'unit'} (₹)`} value={rate} onInput={setRate} required />
      <SelectField label="+ and − change it by" value={step} onChange={setStep} options={['0.25', '0.5', '1']} />
    </div>
    {changed && <DateField label={s ? 'New quantity or rate starts on' : 'Coming since'} value={from} onInput={setFrom} required
      hint={s ? 'Days before this keep the old one. To correct a mistake, choose the day it was wrong from.' : 'Every day from here is counted at the usual quantity.'} />}
    {s && <DateField label="Stopped after" value={end} onInput={setEnd} hint="Leave empty while it is still coming." />}
    <FormEnd save={s ? 'Save' : `Add ${name || 'delivery'}`} onDelete={s && (() => { closeSheet(); doWithUndo(`${s.name} deleted`, () => store.remove('supplies', s.id)); })} />
  </Form>;
}

function DaySheet({ id, date }: { id: string; date: string }) {
  const s = store.get('supplies', id);
  if (!s) return null;
  const usual = planOn(s, date)?.qty ?? 0, qty = qtyOn(s, store.all('supplyDays'), date);
  return <div class="form">
    <Stepper label={s.name} value={qty} step={s.step} text={qty === 0 ? 'Not taken' : amountText(s, qty)} onChange={(q) => setDay(s, date, q)} />
    <div class="row-btns">
      <Button pressed={qty === 0} onClick={() => setDay(s, date, 0)}>Not taken</Button>
      <Button pressed={qty === usual} onClick={() => setDay(s, date, usual)}>Usual, {amountText(s, usual)}</Button>
    </div>
    <Button kind="main" onClick={closeSheet}>Done</Button>
  </div>;
}

function AwaySheet({ s }: { s: Supply }) {
  const [from, setFrom] = useState(today.value), [to, setTo] = useState(today.value), [on, setOn] = useState(true);
  return <Form onSave={() => {
    if (to < from) return;
    closeSheet();
    doWithUndo(on ? 'Marked as not taken' : 'Back to the usual', () => {
      const a = new Date(`${from}T12:00`), b = new Date(`${to}T12:00`);
      for (let i = 0; a <= b && i < 366; i++, a.setDate(a.getDate() + 1)) {
        const d = `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, '0')}-${String(a.getDate()).padStart(2, '0')}`;
        const plan = planOn(s, d);
        if (plan) setDay(s, d, on ? 0 : plan.qty);
      }
    });
  }}>
    <p>For when you are away. These days can be in the future.</p>
    <div class="pair"><DateField label="From" value={from} onInput={(v) => { setFrom(v); if (to < v) setTo(v); }} required /><DateField label="To" value={to} min={from} onInput={setTo} required /></div>
    <Check label="Not taken on these days" checked={on} onChange={setOn} hint={on ? undefined : 'These days go back to the usual quantity.'} />
    <FormEnd save="Mark these days" />
  </Form>;
}

export function MilkScreen() {
  const list = store.all('supplies');
  const s = list.find((x) => x.id === chosen.value) ?? list[0];
  if (!s) return <><Head title="Milk and daily deliveries" />
    <Empty title="No deliveries yet"><p>Set your usual milk once. Every day is then counted for you, and you tap only when a day is different.</p>
      <Button kind="main" onClick={() => openSupplyForm()}>Set up milk</Button></Empty></>;
  const days = store.all('supplyDays'), m = month.value, t = supplyMonth(s, days, m, today.value);
  const due = dues.value.find((d) => d.kind === 'milk' && d.refId === s.id && d.month === m);
  const plan = planOn(s, today.value);
  return <>
    <Head title={s.name}>
      <IconButton label={`Share ${s.name} bill`} onClick={() => shareText(supplyText(s, days, m, today.value))}><Share /></IconButton>
      <IconButton label={`Edit ${s.name}`} onClick={() => openSupplyForm(s)}><Pencil /></IconButton>
    </Head>
    <div class="chips" role="group" aria-label="Deliveries">
      {list.map((x) => <button type="button" class="chip" aria-pressed={x.id === s.id} key={x.id} onClick={() => { chosen.value = x.id; }}>{x.name}</button>)}
      <button type="button" class="chip" onClick={() => openSupplyForm()}><Plus size={16} />Add</button>
    </div>
    <section class="leaf">
      <MonthNav month={m} onChange={(x) => { month.value = x; }} />
      <MonthGrid month={m} today={today.value} onTap={(d) => openSheet(`${weekdayName(d)}, ${shortDate(d, today.value)}`, () => <DaySheet id={s.id} date={d} />)}
        cell={(d) => {
          const p = planOn(s, d);
          if (!p) return { off: true, say: 'not coming' };
          const q = qtyOn(s, days, d), usual = q === p.qty;
          if (d > today.value && usual) return { say: `${amountText(s, q)} expected` };
          return { text: q === 0 ? '✕' : num(q), tone: q === 0 ? 'none' : usual ? 'usual' : 'more', say: q === 0 ? 'not taken' : amountText(s, q) };
        }} />
    </section>
    <div class="total">
      <div><strong>{rupees(t.amount)}</strong><span>{amountText(s, t.qty)} over {plural(t.days, 'day')}{m === monthOf(today.value) ? ' so far' : ''}</span></div>
      {due ? <Button kind="main" onClick={() => openPay(due)}>Pay {rupees(due.due!)}</Button> : t.amount > 0 && <span class="paid-mark">Paid</span>}
    </div>
    <p class={cx('note')}>{plan ? `Usually ${amountText(s, plan.qty)} a day at ₹${num(plan.rate)}. Tap a day to change it.` : s.endDate ? `Stopped after ${shortDate(s.endDate, today.value)}.` : `Starts ${relativeDay(startOf(s), today.value)}.`}</p>
    <Button onClick={() => openSheet('Mark several days', () => <AwaySheet s={s} />)}>Going away? Mark several days</Button>
  </>;
}
