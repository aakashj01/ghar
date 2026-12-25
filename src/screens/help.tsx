import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { Pencil, Plus, Share } from 'lucide-preact';
import { newId, store } from '../data/store';
import type { Helper } from '../data/types';
import { salaryFor } from '../domain/help';
import { salaryText } from '../domain/share';
import { latestPlan, withPlan } from '../domain/supplies';
import { monthOf } from '../lib/dates';
import { num, plural, rupees } from '../lib/format';
import { Button, Chips, DateField, Empty, Form, FormEnd, Head, IconButton, MonthGrid, MonthNav, NumberField, numStr, TextField, toNum } from '../ui/kit';
import { closeSheet, doWithUndo, openSheet, shareText, today } from '../ui/state';
import { dues } from './derived';
import { openPay } from './pay';

const ROLES = ['Maid', 'Cook', 'Driver', 'Nanny', 'Gardener'].map((r) => [r, r] as const);
const chosen = signal<string | null>(null);
const month = signal(monthOf(today.value));

export const leaveOn = (h: Helper, date: string) => store.get('leaveDays', `${h.id}:${date}`)?.value ?? 0;
export function setLeave(h: Helper, date: string, value: number) {
  const id = `${h.id}:${date}`;
  if (value) store.put('leaveDays', { id, helperId: h.id, date, value }); else store.remove('leaveDays', id);
}
export const worksOn = (h: Helper, date: string) => date >= h.startDate && (!h.endDate || date <= h.endDate);

export const openHelperForm = (h?: Helper) => openSheet(h ? `Edit ${h.name}` : 'Add house help', () => <HelperForm h={h} />);
function HelperForm({ h }: { h?: Helper }) {
  const now = h && (latestPlan(h.plans, today.value) ?? h.plans[0]);
  const [name, setName] = useState(h?.name ?? ''), [role, setRole] = useState(h?.role ?? 'Maid');
  const [salary, setSalary] = useState(numStr(now?.salary)), [paid, setPaid] = useState(numStr(now?.paidLeaves ?? 2));
  const [start, setStart] = useState(h?.startDate ?? `${monthOf(today.value)}-01`);
  const [from, setFrom] = useState(`${monthOf(today.value)}-01`), [end, setEnd] = useState(h?.endDate ?? '');
  const changed = !!h && (toNum(salary) !== now?.salary || toNum(paid) !== now?.paidLeaves);
  return <Form onSave={() => {
    const s = toNum(salary), p = toNum(paid);
    if (s === null || p === null || !name.trim()) return;
    let next: Helper = h ? { ...h, name: name.trim(), role, startDate: start, endDate: end || undefined }
      : { id: newId(), updatedAt: 0, name: name.trim(), role, startDate: start, plans: [{ from: start, salary: s, paidLeaves: p }] };
    if (changed) next = withPlan(next, { from, salary: s, paidLeaves: p } as Helper['plans'][number]);
    // The first salary must reach back to the first day.
    if (next.plans[0].from > start) next = { ...next, plans: [{ ...next.plans[0], from: start }, ...next.plans.slice(1)] };
    closeSheet();
    doWithUndo(h ? 'Saved' : `${next.name} added`, () => store.put('helpers', next));
    chosen.value = next.id;
  }}>
    <TextField label="Name" value={name} onInput={setName} required />
    <Chips label="Work" value={role as 'Maid'} options={ROLES} onChange={setRole} />
    <div class="pair"><NumberField label="Monthly salary (₹)" value={salary} onInput={setSalary} required />
      <NumberField label="Paid leave a month" value={paid} onInput={setPaid} required /></div>
    {changed && <DateField label="New salary or leave starts on" value={from} onInput={setFrom} required />}
    <DateField label="Working since" value={start} onInput={setStart} required hint="Salary is counted from this day, so use the 1st of this month if earlier months are already paid." />
    {h && <DateField label="Last day" value={end} onInput={setEnd} hint="Leave empty while they still work with you." />}
    <FormEnd save={h ? 'Save' : 'Add'} onDelete={h && (() => { closeSheet(); doWithUndo(`${h.name} deleted`, () => store.remove('helpers', h.id)); })} />
  </Form>;
}

export function HelpScreen() {
  const list = store.all('helpers');
  const h = list.find((x) => x.id === chosen.value) ?? list[0];
  if (!h) return <><Head title="House help" /><Empty title="No one added yet"><p>Mark leave on a calendar and the month's salary works itself out.</p>
    <Button kind="main" onClick={() => openHelperForm()}>Add house help</Button></Empty></>;
  const m = month.value, s = salaryFor(h, store.all('leaveDays'), m, today.value);
  const due = dues.value.find((d) => d.key === `help:${h.id}:${m}`);
  return <>
    <Head title={h.name}>
      <IconButton label="Share salary" onClick={() => shareText(salaryText(h.name, m, s))}><Share /></IconButton>
      <IconButton label={`Edit ${h.name}`} onClick={() => openHelperForm(h)}><Pencil /></IconButton>
    </Head>
    <div class="chips" role="group" aria-label="House help">
      {list.map((x) => <button type="button" class="chip" aria-pressed={x.id === h.id} key={x.id} onClick={() => { chosen.value = x.id; }}>{x.name}</button>)}
      <button type="button" class="chip" onClick={() => openHelperForm()}><Plus size={16} />Add</button>
    </div>
    <section class="leaf">
      <MonthNav month={m} onChange={(x) => { month.value = x; }} />
      <MonthGrid month={m} today={today.value} onTap={(d) => { const v = leaveOn(h, d); setLeave(h, d, v === 0 ? 1 : v === 1 ? 0.5 : 0); }}
        cell={(d) => {
          if (!worksOn(h, d)) return { off: true, say: 'not working here' };
          const v = leaveOn(h, d);
          return v === 1 ? { text: 'Leave', tone: 'none', say: 'on leave' } : v ? { text: 'Half', tone: 'half', say: 'half day' } : { say: d > today.value ? 'expected' : 'present', tone: d > today.value ? undefined : 'usual' };
        }} />
    </section>
    <div class="total"><div><strong>{rupees(s.amount)}</strong><span>{plural(s.leaves, 'day')} leave, {num(s.paidLeaves)} paid{s.deduction ? `, ${rupees(s.deduction)} deducted` : ''}{m === monthOf(today.value) ? '. Counted up to today' : ''}</span></div>
      {due ? <Button kind="main" onClick={() => openPay(due)}>Pay</Button> : s.amount > 0 && <span class="paid-mark">Paid</span>}</div>
    <p class="note">Tap a day for leave, again for a half day, again to clear.</p>
  </>;
}
