import { useRef, useState } from 'preact/hooks';
import { Camera, Plus, X } from 'lucide-preact';
import { newId, store } from '../data/store';
import type { InventoryItem } from '../data/types';
import { daysBetween, shortDate } from '../lib/dates';
import { Button, Chips, cx, DateField, Empty, Form, FormEnd, Head, IconButton, NumberField, numStr, TextField, toNum } from '../ui/kit';
import { shrinkPhoto } from '../ui/photos';
import { closeSheet, doWithUndo, openSheet, showToast, today } from '../ui/state';

const KINDS = ['Appliance', 'Document', 'Valuable', 'Furniture', 'Electronics', 'Other'];

const openItemForm = (i?: InventoryItem) => openSheet(i ? i.name : 'Add to inventory', () => <ItemForm i={i} />);
function ItemForm({ i }: { i?: InventoryItem }) {
  const [name, setName] = useState(i?.name ?? ''), [kind, setKind] = useState(i?.kind ?? 'Appliance'), [place, setPlace] = useState(i?.place ?? '');
  const [boughtOn, setBought] = useState(i?.boughtOn ?? ''), [price, setPrice] = useState(numStr(i?.price)), [validTill, setValid] = useState(i?.validTill ?? ''), [note, setNote] = useState(i?.note ?? '');
  const [photos, setPhotos] = useState<{ id: string; data: string; fresh?: boolean }[]>((i?.photoIds ?? []).flatMap((id) => { const p = store.get('photos', id); return p ? [p] : []; }));
  const [busy, setBusy] = useState(false), file = useRef<HTMLInputElement>(null);
  const places = [...new Set(store.all('inventory').map((x) => x.place).filter(Boolean))].slice(0, 6);
  const add = async (list: FileList | null) => {
    setBusy(true);
    try { for (const f of list ?? []) { const data = await shrinkPhoto(f); setPhotos((p) => [...p, { id: newId(), data, fresh: true }]); } }
    catch { showToast('That file could not be read as a photo.'); }
    setBusy(false);
    if (file.current) file.current.value = '';
  };
  const save = () => {
    const kept = new Set(photos.map((p) => p.id));
    for (const p of photos) if (p.fresh) store.put('photos', { id: p.id, data: p.data });
    for (const old of i?.photoIds ?? []) if (!kept.has(old)) store.remove('photos', old);
    store.put('inventory', { id: i?.id ?? newId(), name: name.trim(), kind, place: place.trim(), boughtOn: boughtOn || undefined, price: toNum(price), validTill: validTill || undefined, note: note.trim() || undefined, photoIds: [...kept] });
  };
  return <Form onSave={() => { if (!name.trim() || busy) return; closeSheet(); doWithUndo(i ? 'Saved' : `${name.trim()} added`, save); }}>
    <TextField label="Name" value={name} onInput={setName} required placeholder="Washing machine" />
    <Chips label="Kind" value={kind} options={KINDS.map((k) => [k, k] as const)} onChange={setKind} />
    <TextField label="Kept in" value={place} onInput={setPlace} placeholder="Bedroom almirah, top shelf" />
    {places.length > 0 && !place && <div class="chips">{places.map((p) => <button type="button" class="chip" key={p} onClick={() => setPlace(p)}>{p}</button>)}</div>}
    <DateField label={kind === 'Document' ? 'Valid until' : 'Warranty until'} value={validTill} onInput={setValid} />
    <div class="pair"><DateField label="Bought on" value={boughtOn} onInput={setBought} /><NumberField label="Price (₹)" value={price} onInput={setPrice} /></div>
    <TextField label="Note" value={note} onInput={setNote} placeholder="Model, serial number, service phone" />
    <div class="field"><span class="field-label">Photos of the bill or the item</span><div class="photos">
      {photos.map((p) => <span class="photo" key={p.id}><button type="button" aria-label="View photo" onClick={() => openSheet('Photo', () => <img class="photo-full" src={p.data} alt={`Photo for ${name}`} />)}><img src={p.data} alt="" /></button>
        <IconButton label="Remove photo" onClick={() => setPhotos(photos.filter((x) => x.id !== p.id))}><X size={16} /></IconButton></span>)}
      <button type="button" class="photo-add" onClick={() => file.current?.click()} disabled={busy}><Camera />{busy ? 'Adding' : 'Add photo'}</button></div>
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.currentTarget.files)} /></div>
    <FormEnd save={i ? 'Save' : 'Add item'} onDelete={i && (() => { closeSheet(); doWithUndo(`${i.name} deleted`, () => { store.remove('inventory', i.id); i.photoIds.forEach((p) => store.remove('photos', p)); }); })} />
  </Form>;
}
export function validity(i: InventoryItem): { text: string; tone: string } | null {
  if (!i.validTill) return null;
  const n = daysBetween(today.value, i.validTill), what = i.kind === 'Document' ? 'Valid' : 'Warranty', d = shortDate(i.validTill, today.value);
  return n < 0 ? { text: `${what === 'Valid' ? 'Expired' : 'Warranty ended'} ${d}`, tone: what === 'Valid' ? 'late' : '' } : { text: `${what} until ${d}`, tone: n <= 45 ? 'low' : '' };
}
export function InventoryScreen() {
  const [q, setQ] = useState('');
  const all = store.all('inventory').sort((a, b) => a.name.localeCompare(b.name)), t = q.trim().toLowerCase();
  const shown = all.filter((i) => !t || [i.name, i.place, i.note, i.kind].some((x) => x?.toLowerCase().includes(t)));
  return <>
    <Head title="Inventory"><Button kind="main" onClick={() => openItemForm()}><Plus size={18} />Add item</Button></Head>
    {!all.length ? <Empty title="Nothing noted yet"><p>Keep track of where things are, when a warranty or document runs out, and a photo of the bill.</p></Empty>
      : <input class="search" type="search" aria-label="Search inventory" placeholder="Search a thing or a place" value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
    {KINDS.map((k) => { const items = shown.filter((i) => (KINDS.includes(i.kind) ? i.kind : 'Other') === k);
      return items.length > 0 && <section key={k}><h2>{k === 'Furniture' || k === 'Electronics' || k === 'Other' ? k : `${k}s`}</h2><ul class="lines">{items.map((i) => { const v = validity(i), photo = i.photoIds.map((p) => store.get('photos', p)).find(Boolean);
        return <li key={i.id}><button type="button" class="line" onClick={() => openItemForm(i)}>{photo && <img class="thumb" src={photo.data} alt="" />}<span class="line-main"><b>{i.name}</b><small>{i.place || 'Place not noted'}</small></span>
          {v && <span class={cx('line-end', 'soft', v.tone)}>{v.text}</span>}</button></li>; })}</ul></section>; })}
    {all.length > 0 && !shown.length && <p class="note">Nothing matches “{q}”.</p>}
  </>;
}
