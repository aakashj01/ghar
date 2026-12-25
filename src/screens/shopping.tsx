import { useState } from 'preact/hooks';
import { Share } from 'lucide-preact';
import { newId, store } from '../data/store';
import type { ShoppingItem, Unit } from '../data/types';
import { parseLine, tickShopping, untickShopping, type ShoppingRow } from '../domain/kitchen';
import { shoppingText } from '../domain/share';
import { qtyText, UNITS } from '../lib/units';
import { Button, Empty, Form, FormEnd, Head, IconButton, NumberField, numStr, SelectField, TextField, toNum } from '../ui/kit';
import { closeSheet, doWithUndo, openSheet, shareText, today } from '../ui/state';
import { shopping } from './derived';

function EditRow({ r }: { r: ShoppingRow }) {
  const [name, setName] = useState(r.name), [qty, setQty] = useState(numStr(r.qty)), [unit, setUnit] = useState<Unit>(r.unit);
  return <Form onSave={() => { closeSheet(); store.put('shopping', { id: r.auto ? newId() : r.id, name: name.trim() || r.name, qty: toNum(qty), unit, groceryId: r.groceryId }); }}>
    <TextField label="Name" value={name} onInput={setName} required />
    <div class="pair"><NumberField label="Quantity" value={qty} onInput={setQty} /><SelectField label="Unit" value={unit} onChange={setUnit} options={UNITS} /></div>
    {r.auto && <p class="note">This is here because it is running low in your kitchen.</p>}
    <FormEnd save="Save" onDelete={r.auto ? undefined : () => { closeSheet(); doWithUndo(`${r.name} removed`, () => store.remove('shopping', r.id)); }} />
  </Form>;
}
const buy = (r: ShoppingRow) => doWithUndo(`${r.name} added to your kitchen`, () => {
  const { grocery, item } = tickShopping(r, store.all('groceries'), today.value);
  store.put('groceries', grocery); store.put('shopping', item);
});
function unbuy(i: ShoppingItem) {
  const u = untickShopping(i, store.all('groceries'));
  store.act(() => {
    if (u.grocery) store.put('groceries', u.grocery);
    if (u.removeId) store.remove('groceries', u.removeId);
    if (u.item) store.put('shopping', u.item); else store.remove('shopping', i.id);
  });
}
export function ShoppingScreen() {
  const [line, setLine] = useState('');
  const { toBuy, bought } = shopping.value;
  const groups = [...new Set(toBuy.map((r) => r.category!))];
  return <>
    <Head title="Shopping list">{toBuy.length > 0 && <IconButton label="Share shopping list" onClick={() => shareText(shoppingText(toBuy))}><Share /></IconButton>}</Head>
    <form class="add-line" onSubmit={(e) => { e.preventDefault(); if (!line.trim()) return; store.put('shopping', { id: newId(), ...parseLine(line) }); setLine(''); }}>
      <input aria-label="Add to shopping list" placeholder="Add an item, like onions 2 kg" enterkeyhint="done" value={line} onInput={(e) => setLine(e.currentTarget.value)} /><Button type="submit" kind="main">Add</Button></form>
    {!toBuy.length && !bought.length && <Empty title="Nothing to buy"><p>Groceries that run low appear here by themselves. You can also add anything above.</p></Empty>}
    {groups.map((c) => <section key={c}><h2>{c}</h2><ul class="lines">{toBuy.filter((r) => r.category === c).map((r) => <li class="line-row" key={r.id}>
      <button type="button" class="tick" role="checkbox" aria-checked={false} aria-label={`Bought ${r.name}`} onClick={() => buy(r)} />
      <button type="button" class="line" onClick={() => openSheet(r.name, () => <EditRow r={r} />)}><span class="line-main"><b>{r.name}</b>{r.auto && <small class="low">Running low</small>}</span>
        <span class="line-end">{r.qty !== null && qtyText(r.qty, r.unit)}</span></button></li>)}</ul></section>)}
    {bought.length > 0 && <section><h2>Bought</h2><ul class="lines done">{bought.map((i) => <li class="line-row" key={i.id}>
      <button type="button" class="tick" role="checkbox" aria-checked aria-label={`Put ${i.name} back on the list`} onClick={() => unbuy(i)} />
      <span class="line"><span class="line-main"><b>{i.name}</b></span><span class="line-end">{i.qty !== null && qtyText(i.qty, i.unit)}</span></span></li>)}</ul>
      <Button onClick={() => doWithUndo('Bought items cleared', () => bought.forEach((i) => store.remove('shopping', i.id)))}>Clear bought items</Button></section>}
  </>;
}
