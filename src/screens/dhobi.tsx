import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { Plus, Share, Trash2 } from 'lucide-preact';
import { newId, store } from '../data/store';
import { emptyRecords, type ClothType, type DhobiBatch } from '../data/types';
import { batchTotals, closeBatch, dhobiMonth, stillOut } from '../domain/dhobi';
import { dhobiText } from '../domain/share';
import { monthOf, relativeDay, shortDate } from '../lib/dates';
import { num, plural, rupees } from '../lib/format';
import { Button, DateField, Empty, Form, FormEnd, Head, IconButton, MonthNav, numStr, Stepper, TextField, toNum } from '../ui/kit';
import { closeSheet, doWithUndo, openSheet, shareText, today } from '../ui/state';
import { dues } from './derived';
import { openPay } from './pay';

const month = signal(monthOf(today.value));
const clothes = (n: number) => plural(n, 'piece', 'clothes');

/** Stamped as very old so they never overwrite rates set on the other device. */
function seedTypes() {
  const seen = new Set(store.everything().clothTypes.map((c) => c.id));
  const names = ['Shirt', 'T-shirt', 'Trousers', 'Kurta', 'Salwar suit', 'Saree', 'Dupatta', 'School uniform', 'Bedsheet', 'Pillow cover', 'Towel', 'Curtain'];
  const fresh = names.map((name, order) => ({ id: `cloth-${name.toLowerCase().replace(/\W/g, '-')}`, updatedAt: 1, name, rate: 0, order })).filter((c) => !seen.has(c.id));
  if (fresh.length) store.importRecords({ ...emptyRecords(), clothTypes: fresh });
}
const types = () => store.all('clothTypes').sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

function GiveForm({ batch }: { batch?: DhobiBatch }) {
  const [given, setGiven] = useState(batch?.given ?? today.value);
  const [note, setNote] = useState(batch?.note ?? '');
  const [count, setCount] = useState<Record<string, number>>(Object.fromEntries(batch?.items.map((i) => [i.typeId, i.given]) ?? []));
  const list = types();
  const total = Object.values(count).reduce((a, b) => a + b, 0);
  return <Form onSave={() => {
    if (!total) return;
    const old = new Map(batch?.items.map((i) => [i.typeId, i]));
    const known = new Set(list.map((c) => c.id));
    const items = [
      ...list.filter((c) => count[c.id] > 0).map((c) => {
        const o = old.get(c.id), n = count[c.id], returned = Math.min(o?.returned ?? 0, n);
        return { typeId: c.id, name: c.name, rate: o?.rate || c.rate, given: n, returned, missing: Math.min(o?.missing ?? 0, n - returned) };
      }),
      ...(batch?.items.filter((i) => !known.has(i.typeId)) ?? []),
    ];
    closeSheet();
    doWithUndo(batch ? 'Saved' : `${clothes(total)} given`, () => store.put('batches', { id: batch?.id ?? newId(), given, note: note.trim() || undefined, items }));
    month.value = monthOf(given);
  }}>
    <DateField label="Given on" value={given} max={today.value} onInput={setGiven} required />
    <ul class="count-list">{list.map((c) => <li key={c.id}><span>{c.name}{c.rate > 0 && <small>₹{num(c.rate)}</small>}</span>
      <Stepper label={c.name} value={count[c.id] ?? 0} onChange={(n) => setCount({ ...count, [c.id]: n })} /></li>)}</ul>
    <Button kind="plain" onClick={openRates}>Change clothes and rates</Button>
    <TextField label="Note" value={note} onInput={setNote} placeholder="Stain on the blue shirt" />
    <FormEnd save={total ? `Save ${clothes(total)}` : 'Add clothes first'}
      onDelete={batch && (() => { closeSheet(); closeSheet(); doWithUndo('Deleted', () => store.remove('batches', batch.id)); })} />
  </Form>;
}

function RatesForm() {
  const [name, setName] = useState('');
  const save = (c: ClothType, v: string) => {
    const rate = toNum(v) ?? 0;
    if (rate === c.rate) return;
    store.put('clothTypes', { ...c, rate });
    // Clothes already given before any rate was known take the first rate set.
    if (c.rate === 0) for (const b of store.all('batches'))
      if (b.items.some((i) => i.typeId === c.id && !i.rate)) store.put('batches', { ...b, items: b.items.map((i) => (i.typeId === c.id && !i.rate ? { ...i, rate } : i)) });
  };
  return <div class="form">
    <p>Rate for one piece, in rupees. A new rate applies to clothes given from now on.</p>
    <ul class="count-list">{types().map((c) => <li key={c.id}><label for={`r-${c.id}`}>{c.name}</label>
      <span class="rate-edit"><input id={`r-${c.id}`} inputMode="decimal" placeholder="₹" value={c.rate ? numStr(c.rate) : ''} onChange={(e) => save(c, e.currentTarget.value)} />
        <IconButton label={`Remove ${c.name}`} onClick={() => doWithUndo(`${c.name} removed`, () => store.remove('clothTypes', c.id))}><Trash2 size={18} /></IconButton></span></li>)}</ul>
    <form class="add-line" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { store.put('clothTypes', { id: newId(), name: name.trim(), rate: 0, order: 100 }); setName(''); } }}>
      <input aria-label="New kind of clothing" placeholder="Add another, like Blanket" value={name} onInput={(e) => setName(e.currentTarget.value)} /><Button type="submit">Add</Button>
    </form>
    <Button kind="main" onClick={closeSheet}>Done</Button>
  </div>;
}
const openRates = () => { seedTypes(); openSheet('Clothes and rates', () => <RatesForm />); };
export const openGive = (batch?: DhobiBatch) => { seedTypes(); openSheet(batch ? 'Edit clothes given' : 'Give clothes', () => <GiveForm batch={batch} />); };

function BatchSheet({ id }: { id: string }) {
  const b = store.get('batches', id);
  if (!b) return null;
  const t = batchTotals(b);
  const setBack = (k: number, returned: number) => store.put('batches', { ...b, items: b.items.map((i, n) => (n === k ? { ...i, returned, missing: Math.min(i.missing, i.given - returned) } : i)) });
  return <div class="form">
    <p>{t.out ? `${clothes(t.out)} still to come back.` : t.missing ? `${clothes(t.missing)} missing, not charged.` : 'Everything is back.'}{b.note && ` Note: ${b.note}`}</p>
    <ul class="count-list">{b.items.map((i, k) => <li key={i.typeId}><span>{i.name}<small>{i.missing ? `${i.missing} missing` : stillOut(i) ? `${stillOut(i)} out` : 'all back'}</small></span>
      <Stepper label={`${i.name} back`} value={i.returned} max={i.given} text={`${i.returned} of ${i.given}`} onChange={(n) => setBack(k, n)} /></li>)}</ul>
    {t.out > 0 && <div class="row-btns">
      <Button kind="main" onClick={() => { closeSheet(); doWithUndo('All clothes are back', () => store.put('batches', closeBatch(b, 'returned'))); }}>All back</Button>
      <Button onClick={() => doWithUndo(`${clothes(t.out)} marked missing`, () => store.put('batches', closeBatch(b, 'missing')))}>Rest is missing</Button>
    </div>}
    <div class="row-btns"><Button onClick={() => shareText(dhobiText(b, today.value))}><Share size={18} />Share list</Button><Button onClick={() => openGive(b)}>Edit</Button></div>
  </div>;
}
const openBatch = (b: DhobiBatch) => openSheet(`Given ${shortDate(b.given, today.value)}`, () => <BatchSheet id={b.id} />);

export function DhobiScreen() {
  const all = store.all('batches').sort((a, b) => b.given.localeCompare(a.given));
  const out = all.filter((b) => batchTotals(b).out > 0), m = month.value;
  const done = all.filter((b) => batchTotals(b).out === 0 && monthOf(b.given) === m);
  const amount = dhobiMonth(all, m), due = dues.value.find((d) => d.key === `dhobi:${m}`);
  const noRate = all.some((b) => monthOf(b.given) === m && b.items.some((i) => !i.rate));
  const row = (b: DhobiBatch) => { const t = batchTotals(b);
    return <li key={b.id}><button type="button" class="line" onClick={() => openBatch(b)}>
      <span class="line-main"><b>{t.out ? `${t.out} of ${t.given} still out` : `${clothes(t.given)}${t.missing ? `, ${t.missing} missing` : ''}`}</b>
        <small>Given {relativeDay(b.given, today.value)}: {b.items.map((i) => `${i.given} ${i.name.toLowerCase()}`).join(', ')}</small></span>
      <span class="line-end">{t.amount > 0 && rupees(t.amount)}</span></button></li>; };
  return <>
    <Head title="Dhobi"><Button kind="main" onClick={() => openGive()}><Plus size={18} />Give clothes</Button></Head>
    {!all.length ? <Empty title="No clothes given yet"><p>Count what you hand over. When it comes back, tick it off and see at once if something is missing.</p></Empty> : <>
      {out.length > 0 && <section><h2>With the dhobi</h2><ul class="lines">{out.map(row)}</ul></section>}
      <section><MonthNav month={m} onChange={(x) => { month.value = x; }} />
        <div class="total"><div><strong>{rupees(amount)}</strong><span>for clothes given this month</span></div>
          {due ? <Button kind="main" onClick={() => openPay(due)}>Pay {rupees(due.due!)}</Button> : amount > 0 && <span class="paid-mark">Paid</span>}</div>
        {noRate && <p class="note warn">Some clothes have no rate yet, so they are not in this total.</p>}
        {done.length > 0 && <ul class="lines">{done.map(row)}</ul>}
      </section></>}
    <Button onClick={openRates}>Clothes and rates</Button>
  </>;
}
