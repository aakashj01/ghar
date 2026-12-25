import { useState } from 'preact/hooks';
import { Plus } from 'lucide-preact';
import { newId, store } from '../data/store';
import type { Grocery, Unit } from '../data/types';
import { CATALOGUE, GROCERY_CATEGORIES, catalogueItem, ingredientKey, type CatalogueItem } from '../domain/ingredients';
import { expiryState, isLow } from '../domain/kitchen';
import { relativeDay } from '../lib/dates';
import { qtyText, stepFor, UNITS } from '../lib/units';
import { Button, Check, DateField, Empty, Form, FormEnd, Head, NumberField, numStr, SelectField, Stepper, TextField, toNum } from '../ui/kit';
import { closeSheet, doWithUndo, openSheet, today } from '../ui/state';

export const openGroceryForm = (g?: Grocery) => openSheet(g ? g.name : 'Add grocery', () => <GroceryForm g={g} />);
function suggest(q: string): CatalogueItem[] {
  const t = q.trim().toLowerCase();
  if (t.length < 2) return [];
  const starts = (c: CatalogueItem) => c.name.toLowerCase().startsWith(t);
  return CATALOGUE.filter((c) => c.name.toLowerCase() !== t && (starts(c) || c.aliases.some((a) => a.join(' ').startsWith(t)))).sort((a, b) => Number(starts(b)) - Number(starts(a))).slice(0, 4);
}
function GroceryForm({ g }: { g?: Grocery }) {
  const [name, setName] = useState(g?.name ?? ''), [category, setCategory] = useState(g?.category ?? 'Other');
  const [unit, setUnit] = useState<Unit>(g?.unit ?? 'kg'), [qty, setQty] = useState(numStr(g?.qty ?? 1));
  const [lowAt, setLowAt] = useState(numStr(g?.lowAt)), [buy, setBuy] = useState(numStr(g?.buyQty ?? 1));
  const [expiry, setExpiry] = useState(g?.expiry ?? ''), [stop, setStop] = useState(!!g?.noRestock);
  const pick = (c: CatalogueItem) => { setName(c.name); setCategory(c.category); setUnit(c.unit); setBuy(numStr(c.buyQty)); if (!g) setQty(numStr(c.buyQty)); };
  const twin = !g && name.trim() ? store.all('groceries').find((x) => x.name.toLowerCase() === name.trim().toLowerCase()) : undefined;
  return <Form onSave={() => {
    const q = toNum(qty), known = catalogueItem(ingredientKey(name));
    if (q === null || !name.trim() || twin) return;
    closeSheet();
    doWithUndo(g ? 'Saved' : `${name.trim()} added`, () => store.put('groceries', { id: g?.id ?? newId(), name: name.trim(),
      category: !g && category === 'Other' && known ? known.category : category, qty: q, unit, lowAt: toNum(lowAt), buyQty: toNum(buy) || 1, expiry: expiry || undefined, noRestock: stop || undefined }));
  }}>
    <TextField label="Name" value={name} onInput={setName} required placeholder="Atta" />
    {!g && suggest(name).length > 0 && <div class="chips">{suggest(name).map((c) => <button type="button" class="chip" key={c.key} onClick={() => pick(c)}>{c.name}</button>)}</div>}
    {twin && <p class="note warn">{twin.name} is already in your kitchen. <button type="button" class="link" onClick={() => { closeSheet(); openGroceryForm(twin); }}>Open it</button></p>}
    <div class="pair"><NumberField label="In the kitchen now" value={qty} onInput={setQty} required /><SelectField label="Unit" value={unit} onChange={setUnit} options={UNITS} /></div>
    <div class="pair"><NumberField label="Buy more below" value={lowAt} onInput={setLowAt} hint="Empty means only when it runs out." /><NumberField label="Usually buy" value={buy} onInput={setBuy} /></div>
    <DateField label="Expires on" value={expiry} onInput={setExpiry} />
    <SelectField label="Kind" value={category} onChange={setCategory} options={GROCERY_CATEGORIES} />
    <Check label="Never put this on the shopping list" checked={stop} onChange={setStop} />
    <FormEnd save={g ? 'Save' : 'Add to kitchen'} onDelete={g && (() => { closeSheet(); doWithUndo(`${g.name} deleted`, () => store.remove('groceries', g.id)); })} />
  </Form>;
}

/** Fast first fill: tap everything that is in the kitchen. */
function PickMany() {
  const have = new Map(store.all('groceries').map((g) => [ingredientKey(g.name), g]));
  return <div class="form">
    <p>Tap what you have at home. Each is added at a usual pack size, and you can correct the quantity later.</p>
    {GROCERY_CATEGORIES.filter((c) => c !== 'Other').map((cat) => <div key={cat}><h3>{cat}</h3><div class="chips">
      {CATALOGUE.filter((c) => c.category === cat).map((c) => { const g = have.get(c.key);
        return <button type="button" class="chip" key={c.key} aria-pressed={!!g} onClick={() => (g ? doWithUndo(`${g.name} removed`, () => store.remove('groceries', g.id))
          : store.put('groceries', { id: newId(), name: c.name, category: cat, qty: c.buyQty, unit: c.unit, lowAt: null, buyQty: c.buyQty }))}>{c.name}</button>; })}</div></div>)}
    <div class="stick"><Button kind="main" onClick={closeSheet}>Done</Button></div>
  </div>;
}
export const openPickMany = () => openSheet('What is in your kitchen?', () => <PickMany />);

export function StockScreen() {
  const [q, setQ] = useState('');
  const all = store.all('groceries');
  const shown = all.filter((g) => !q.trim() || g.name.toLowerCase().includes(q.trim().toLowerCase()) || ingredientKey(g.name) === ingredientKey(q));
  return <>
    <Head title="Groceries"><Button kind="main" onClick={() => openGroceryForm()}><Plus size={18} />Add</Button></Head>
    {!all.length ? <Empty title="Your kitchen is empty here"><p>Start by tapping the things you already have. Recipes and the shopping list work from this.</p>
      <Button kind="main" onClick={openPickMany}>Choose from common items</Button></Empty> : <>
      {all.length > 8 && <input class="search" type="search" aria-label="Search groceries" placeholder="Search groceries" value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
      {GROCERY_CATEGORIES.map((cat) => { const items = shown.filter((g) => (GROCERY_CATEGORIES.includes(g.category as 'Other') ? g.category : 'Other') === cat).sort((a, b) => a.name.localeCompare(b.name));
        return items.length > 0 && <section key={cat}><h2>{cat}</h2><ul class="lines">{items.map((g) => { const e = expiryState(g, today.value);
          return <li class="line-row" key={g.id}><button type="button" class="line" onClick={() => openGroceryForm(g)}><span class="line-main"><b>{g.name}</b>
            {(e || isLow(g)) && <small class={e === 'expired' ? 'late' : 'low'}>{[e === 'expired' ? `Expired ${relativeDay(g.expiry!, today.value)}` : e && `Use by ${relativeDay(g.expiry!, today.value)}`, isLow(g) && (g.qty <= 0 ? 'Finished' : 'Running low')].filter(Boolean).join('. ')}</small>}</span></button>
            <Stepper label={g.name} value={g.qty} step={stepFor(g.unit)} text={qtyText(g.qty, g.unit)} onChange={(n) => store.put('groceries', { ...g, qty: n })} /></li>; })}</ul></section>; })}
      {!shown.length && <p class="note">Nothing called “{q}” in your kitchen.</p>}
      <Button onClick={openPickMany}>Add several common items</Button></>}
  </>;
}
