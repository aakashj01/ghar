import { useState } from 'preact/hooks';
import { Plus, Share, Trash2 } from 'lucide-preact';
import { newId, store } from '../data/store';
import type { Checklist, ListRepeat } from '../data/types';
import { isTicked, LIST_REPEATS, periodOf, progress } from '../domain/checklists';
import { listText } from '../domain/share';
import { Button, cx, Empty, Form, FormEnd, Head, IconButton, SelectField, TextField } from '../ui/kit';
import { closeSheet, doWithUndo, openSheet, shareText, showToast, today } from '../ui/state';

const IDEAS: { name: string; repeat: ListRepeat; items: string[] }[] = [
  { name: 'Evening chores', repeat: 'daily', items: ['Fill water bottles', 'Soak dal or rajma for tomorrow', 'Lock doors', 'Switch off the gas', 'Take out the garbage'] },
  { name: 'Weekly cleaning', repeat: 'weekly', items: ['Change bedsheets', 'Clean the fridge', 'Dust fans', 'Scrub bathrooms', 'Water the plants'] },
  { name: 'First of the month', repeat: 'monthly', items: ['Clear milk and newspaper bills', 'Check gas cylinder', 'Clean the water filter', 'Save a Ghar backup'] },
  { name: 'Packing for a trip', repeat: 'none', items: ['Tickets and ID', 'Chargers', 'Medicines', 'Clothes', 'Toiletries', 'Stop milk and newspaper', 'Switch off the mains and gas'] },
  { name: 'Guests coming', repeat: 'none', items: ['Clean the living room', 'Fresh towels', 'Extra milk', 'Snacks and drinks', 'Bedding'] },
  { name: 'Festival cleaning', repeat: 'none', items: ['Clear cupboards', 'Wash curtains', 'Clean the kitchen shelves', 'Polish the puja items', 'Buy diyas and rangoli', 'Order sweets'] },
];
const create = (x: (typeof IDEAS)[number]) => doWithUndo(`${x.name} added`, () => store.put('checklists', { id: newId(), name: x.name, repeat: x.repeat, run: 0, items: x.items.map((text) => ({ id: newId(), text })) }));

const openListForm = (l?: Checklist) => openSheet(l ? `Edit ${l.name}` : 'New checklist', () => <ListForm l={l} />);
function ListForm({ l }: { l?: Checklist }) {
  const [name, setName] = useState(l?.name ?? ''), [repeat, setRepeat] = useState<ListRepeat>(l?.repeat ?? 'none');
  const [items, setItems] = useState(l?.items ?? [{ id: newId(), text: '' }, { id: newId(), text: '' }, { id: newId(), text: '' }]);
  return <Form onSave={() => {
    const kept = items.map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text);
    if (!name.trim()) return;
    if (!kept.length) { showToast('Add at least one thing to do'); return; }
    closeSheet();
    doWithUndo(l ? 'Saved' : `${name.trim()} added`, () => store.put('checklists', { id: l?.id ?? newId(), name: name.trim(), repeat, run: l?.run ?? 0, items: kept }));
  }}>
    {!l && <><p class="field-label">Start from one of these</p><div class="chips">{IDEAS.map((x) => <button type="button" class="chip" key={x.name} onClick={() => { closeSheet(); create(x); }}>{x.name}</button>)}</div></>}
    <TextField label="Name" value={name} onInput={setName} required placeholder="Morning routine" />
    <SelectField label="Ticks clear" value={repeat} onChange={setRepeat} options={LIST_REPEATS} />
    <fieldset class="ing-edit"><legend>Things to do</legend>{items.map((i, k) => <div class="todo-row" key={i.id}>
      <input aria-label={`Item ${k + 1}`} value={i.text} onInput={(e) => setItems(items.map((x) => (x.id === i.id ? { ...x, text: e.currentTarget.value } : x)))} />
      <IconButton label={`Remove item ${k + 1}`} onClick={() => setItems(items.filter((x) => x.id !== i.id))}><Trash2 size={18} /></IconButton></div>)}
      <Button small onClick={() => setItems([...items, { id: newId(), text: '' }])}><Plus size={16} />Another item</Button></fieldset>
    <FormEnd save="Save list" onDelete={l && (() => { closeSheet(); closeSheet(); doWithUndo(`${l.name} deleted`, () => store.remove('checklists', l.id)); })} />
  </Form>;
}

export const openList = (id: string) => openSheet(store.get('checklists', id)?.name ?? 'List', () => <ListSheet id={id} />);
function ListSheet({ id }: { id: string }) {
  const [text, setText] = useState('');
  const l = store.get('checklists', id), ticks = store.all('ticks');
  if (!l) return null;
  const p = progress(l, ticks, today.value);
  const toggle = (item: string, on: boolean) => { const t = `${l.id}:${item}`; if (on) store.put('ticks', { id: t, period: periodOf(l, today.value) }); else store.remove('ticks', t); };
  return <div class="form">
    <p>{p.done === p.total ? 'All done.' : `${p.done} of ${p.total} done.`} {l.repeat === 'daily' ? 'Clears every day.' : l.repeat === 'weekly' ? 'Clears every Monday.' : l.repeat === 'monthly' ? 'Clears on the 1st.' : ''}</p>
    <ul class="lines">{l.items.map((i) => { const on = isTicked(l, i.id, ticks, today.value);
      return <li key={i.id}><button type="button" class={cx('line', 'todo', on && 'on')} role="checkbox" aria-checked={on} onClick={() => toggle(i.id, !on)}><span class="tick" /><span class="line-main"><b>{i.text}</b></span></button></li>; })}</ul>
    <form class="add-line" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { store.put('checklists', { ...l, items: [...l.items, { id: newId(), text: text.trim() }] }); setText(''); } }}>
      <input aria-label="Add to this list" placeholder="Add something" enterkeyhint="done" value={text} onInput={(e) => setText(e.currentTarget.value)} /><Button type="submit">Add</Button></form>
    {l.repeat === 'none' && p.done > 0 && <Button kind={p.done === p.total ? 'main' : 'soft'} onClick={() => doWithUndo('List started again', () => store.put('checklists', { ...l, run: l.run + 1 }))}>Start this list again</Button>}
    <div class="row-btns"><Button onClick={() => shareText(listText(l, new Set(l.items.filter((i) => isTicked(l, i.id, ticks, today.value)).map((i) => i.id))))}><Share size={18} />Share</Button><Button onClick={() => openListForm(l)}>Edit</Button></div>
  </div>;
}
export const Bar = ({ done, total }: { done: number; total: number }) => <span class="bar" aria-hidden="true"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></span>;

export function ListsScreen() {
  const lists = store.all('checklists').sort((a, b) => a.name.localeCompare(b.name)), ticks = store.all('ticks');
  return <>
    <Head title="Checklists"><Button kind="main" onClick={() => openListForm()}><Plus size={18} />New list</Button></Head>
    {!lists.length && <Empty title="No checklists yet"><p>Start from one of these, or make your own.</p><div class="chips">{IDEAS.map((x) => <button type="button" class="chip" key={x.name} onClick={() => create(x)}><Plus size={16} />{x.name}</button>)}</div></Empty>}
    <ul class="lines">{lists.map((l) => { const p = progress(l, ticks, today.value);
      return <li key={l.id}><button type="button" class="line" onClick={() => openList(l.id)}><span class="line-main"><b>{l.name}</b><small>{l.repeat === 'none' ? 'Reusable' : LIST_REPEATS.find(([k]) => k === l.repeat)![1]}</small></span>
        <span class="line-end soft">{p.done} of {p.total}<Bar {...p} /></span></button></li>; })}</ul>
  </>;
}
