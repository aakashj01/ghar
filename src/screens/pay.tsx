import { useState } from 'preact/hooks';
import { store } from '../data/store';
import { paymentFor, type Due } from '../domain/dues';
import { salaryFor } from '../domain/help';
import { monthEnd, monthName, shortDate } from '../lib/dates';
import { round2, rupees } from '../lib/format';
import { Button, Check, Chips, DateField, Form, FormEnd, NumberField, numStr, toNum } from '../ui/kit';
import { closeSheet, doWithUndo, openSheet, today } from '../ui/state';

const METHODS = [['UPI', 'UPI'], ['Cash', 'Cash'], ['Bank', 'Bank'], ['Card', 'Card']] as const;
export const dueTitle = (d: Due) => (d.month ? `${d.label}, ${monthName(d.month)}` : d.label);

function PayForm({ due: d }: { due: Due }) {
  const [amount, setAmount] = useState(numStr(d.due));
  const [paidOn, setPaidOn] = useState(today.value);
  const [method, setMethod] = useState<string>('UPI');
  const [settle, setSettle] = useState(true);
  const n = toNum(amount);
  const less = n !== null && d.due !== null && n < d.due;
  const helper = d.kind === 'help' && d.running ? store.get('helpers', d.refId) : undefined;
  const full = helper ? round2(salaryFor(helper, store.all('leaveDays'), d.month!, monthEnd(d.month!)).amount - d.paid) : 0;
  const record = (amt: number, settles: boolean, extra = {}) =>
    store.put('payments', paymentFor(d, amt, settles, paidOn, { label: dueTitle(d), ...extra }));
  return <Form onSave={() => {
    if (n === null || n <= 0) return;
    closeSheet();
    doWithUndo(`${rupees(n)} paid`, () => record(n, d.due === null || (less && settle), { method }));
  }}>
    <p class="pay-sum">{d.total === null ? 'The amount changes each time, so enter what this one came to.' : <>
      {rupees(d.total)}{d.running ? ' so far' : d.month ? ' in total' : `, due ${shortDate(d.dueDate, today.value)}`}{d.paid > 0 && `, ${rupees(d.paid)} already paid`}</>}</p>
    <NumberField label="Amount paid (₹)" value={amount} onInput={setAmount} required />
    {full > (d.due ?? 0) && <Button small onClick={() => setAmount(numStr(full))}>Full month, {rupees(full)}</Button>}
    {less && <Check label="This settles it in full" hint={settle ? undefined : `${rupees(round2(d.due! - n!))} will stay due`} checked={settle} onChange={setSettle} />}
    <Chips label="Paid by" value={method as 'UPI'} options={METHODS} onChange={setMethod} />
    <DateField label="Paid on" value={paidOn} onInput={setPaidOn} required />
    <FormEnd save="Save payment" />
    {d.kind === 'bill' && <Button kind="plain" onClick={() => { closeSheet(); doWithUndo(`${d.label} skipped this time`, () => record(0, true, { skipped: true })); }}>Nothing to pay this time</Button>}
  </Form>;
}
export const openPay = (due: Due) => openSheet(`Pay ${dueTitle(due)}`, () => <PayForm due={due} />);
