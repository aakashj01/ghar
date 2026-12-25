import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { Plus } from 'lucide-preact';
import { newId, store } from '../data/store';
import type { Bill, Payment, Repeat } from '../data/types';
import { REPEATS } from '../domain/bills';
import type { Due } from '../domain/dues';
import { daysBetween, monthOf, relativeDay, shortDate } from '../lib/dates';
import { round2, rupees } from '../lib/format';
import { Button, cx, DateField, Empty, Form, FormEnd, Head, MonthNav, NumberField, numStr, SelectField, TextField, toNum } from '../ui/kit';
import { closeSheet, doWithUndo, go, openSheet, today } from '../ui/state';
import { dues } from './derived';
import { dueTitle, openPay } from './pay';

const CATEGORIES = ['Rent', 'Electricity', 'Water', 'Gas', 'Phone & internet', 'Society', 'School fees', 'Loan & EMI', 'Insurance', 'Subscription', 'Medical', 'Other'];
const month = signal(monthOf(today.value));

export const openBillForm = (b?: Bill) => openSheet(b ? `Edit ${b.name}` : 'Add a bill', () => <BillForm b={b} />);
function BillForm({ b }: { b?: Bill }) {
  const next = b && dues.value.find((d) => d.kind === 'bill' && d.refId === b.id)?.dueDate;
  const [name, setName] = useState(b?.name ?? ''), [category, setCategory] = useState(b?.category ?? 'Electricity');
  const [amount, setAmount] = useState(numStr(b?.amount)), [due, setDue] = useState(next ?? b?.firstDue ?? today.value);
  const [repeat, setRepeat] = useState<Repeat>(b?.repeat ?? 'monthly'), [note, setNote] = useState(b?.note ?? '');
  return <Form onSave={() => {
    if (!name.trim()) return;
    // Moving the date restarts the schedule from there; otherwise keep the first date so the 31st is not lost.
    const moved = !b || due !== (next ?? b.firstDue) || repeat !== b.repeat;
    closeSheet();
    doWithUndo(b ? 'Saved' : `${name.trim()} added`, () => store.put('bills', {
      id: b?.id ?? newId(), name: name.trim(), category, amount: toNum(amount), firstDue: moved ? due : b.firstDue, repeat, note: note.trim() || undefined, stopped: b?.stopped }));
  }}>
    <TextField label="Name" value={name} onInput={setName} required placeholder="Electricity" />
    <NumberField label="Amount (₹)" value={amount} onInput={setAmount} hint="Leave empty if it changes every time." />
    <DateField label={b ? 'Next due date' : 'Due date'} value={due} onInput={setDue} required />
    <SelectField label="Repeats" value={repeat} onChange={setRepeat} options={REPEATS} />
    <SelectField label="Kind" value={category} onChange={setCategory} options={CATEGORIES} />
    <TextField label="Note" value={note} onInput={setNote} placeholder="Consumer number, UPI ID" />
    <FormEnd save={b ? 'Save' : 'Add bill'} onDelete={b && (() => { closeSheet(); doWithUndo(`${b.name} deleted. Past payments are kept`, () => store.remove('bills', b.id)); })} />
  </Form>;
}

/** "3 days late", "due Sunday", "for November" */
export function dueWhen(d: Due): { text: string; late: boolean } {
  if (d.month) return { text: d.running ? 'So far this month' : 'Month complete', late: false };
  const n = daysBetween(today.value, d.dueDate);
  return n < 0 ? { text: `${-n} day${n === -1 ? '' : 's'} late`, late: true } : { text: `Due ${relativeDay(d.dueDate, today.value)}`, late: n === 0 };
}
export const DueLine = ({ d }: { d: Due }) => { const w = dueWhen(d);
  const open = () => { if (d.kind === 'bill') openBillForm(store.get('bills', d.refId)); else go(d.kind === 'milk' ? 'daily/milk' : d.kind === 'dhobi' ? 'daily/dhobi' : 'daily/help'); };
  return <li class="line-row"><button type="button" class="line" onClick={open}>
    <span class="line-main"><b>{dueTitle(d)}</b><small class={cx(w.late && 'late')}>{w.text}{d.paid > 0 && `, ${rupees(d.paid)} paid`}</small></span>
    <span class="line-end">{d.due === null ? 'Amount varies' : rupees(d.due)}</span></button>
    <Button small kind={d.running ? 'soft' : 'main'} label={`Pay ${dueTitle(d)}`} onClick={() => openPay(d)}>Pay</Button></li>; };

const PaymentSheet = ({ p }: { p: Payment }) => <div class="form">
  <p class="pay-sum">{p.skipped ? 'Skipped, nothing paid' : `${rupees(p.amount)}${p.method ? ` by ${p.method}` : ''}`} on {shortDate(p.paidOn, today.value)}.</p>
  <p>If this was a mistake, delete it and the amount becomes due again.</p>
  <Button kind="danger" onClick={() => { closeSheet(); doWithUndo('Payment deleted', () => store.remove('payments', p.id)); }}>Delete payment</Button></div>;

export function PaymentsScreen() {
  const all = dues.value, now = all.filter((d) => !d.running), running = all.filter((d) => d.running);
  const soon = now.filter((d) => d.month || daysBetween(today.value, d.dueDate) <= 7), later = now.filter((d) => !soon.includes(d));
  const total = (l: Due[]) => round2(l.reduce((n, d) => n + (d.due ?? 0), 0));
  const paid = store.all('payments').filter((p) => monthOf(p.paidOn) === month.value).sort((a, b) => b.paidOn.localeCompare(a.paidOn) || b.updatedAt - a.updatedAt);
  const nothing = !all.length && !store.all('payments').length;
  return <>
    <Head title="Payments"><Button kind="main" onClick={() => openBillForm()}><Plus size={18} />Add bill</Button></Head>
    {nothing ? <Empty title="No bills yet"><p>Add rent, electricity, fees and anything else with a due date. Milk, dhobi and house help totals come here by themselves.</p></Empty> : <>
      <section><h2>To pay{soon.length > 0 && <span class="h-sum">{rupees(total(soon))}</span>}</h2>
        {soon.length ? <ul class="lines">{soon.map((d) => <DueLine d={d} key={d.key} />)}</ul> : <p class="note">Nothing due in the next 7 days.</p>}</section>
      {running.length > 0 && <section><h2>Adding up this month<span class="h-sum">{rupees(total(running))}</span></h2><ul class="lines">{running.map((d) => <DueLine d={d} key={d.key} />)}</ul></section>}
      {later.length > 0 && <section><h2>Later</h2><ul class="lines">{later.map((d) => <DueLine d={d} key={d.key} />)}</ul></section>}
      <section><h2>Paid</h2><MonthNav month={month.value} onChange={(m) => { month.value = m; }} />
        <div class="total"><div><strong>{rupees(round2(paid.reduce((n, p) => n + p.amount, 0)))}</strong><span>paid this month</span></div></div>
        <ul class="lines">{paid.map((p) => <li key={p.id}><button type="button" class="line" onClick={() => openSheet(p.label, () => <PaymentSheet p={p} />)}>
          <span class="line-main"><b>{p.label}</b><small>{shortDate(p.paidOn, today.value)}{p.method && !p.skipped && `, ${p.method}`}</small></span>
          <span class="line-end">{p.skipped ? 'Skipped' : rupees(p.amount)}</span></button></li>)}</ul></section></>}
  </>;
}
