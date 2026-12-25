import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { Plus, Share, Trash2 } from 'lucide-preact';
import { newId, store } from '../data/store';
import type { Diet, Ingredient, OwnRecipe, Recipe, Unit } from '../data/types';
import { catalogueItem, ingredientKey } from '../domain/ingredients';
import { cookPlan, matchRecipe, type Match, type Status } from '../domain/recipes';
import { RECIPE_CATEGORIES } from '../domain/recipe-data';
import { plural } from '../lib/format';
import { qtyText, RECIPE_UNITS } from '../lib/units';
import { Button, Chips, cx, Form, FormEnd, Head, IconButton, NumberField, numStr, SelectField, Stepper, TextField, toNum } from '../ui/kit';
import { closeSheet, doWithUndo, go, openSheet, shareText, showToast, today } from '../ui/state';
import { ranked } from './derived';

const DIET: Record<Diet, string> = { veg: 'Veg', egg: 'Egg', nonveg: 'Non-veg' };
export const DietMark = ({ diet }: { diet: Diet }) => <span class={cx('diet', `diet-${diet}`)} role="img" aria-label={DIET[diet]} title={DIET[diet]} />;
const SAY: Partial<Record<Status, string>> = { short: 'not enough', missing: 'to buy', optional: 'optional' };
const list = (names: string[], n = 3) => (names.length > n ? `${names.slice(0, n).join(', ')} and ${names.length - n} more` : names.join(', '));

export const openRecipe = (r: Recipe) => openSheet(r.name, () => <RecipeSheet r={r} />);
function RecipeSheet({ r }: { r: Recipe }) {
  const [serves, setServes] = useState(r.serves);
  const stock = store.all('groceries'), m = matchRecipe(r, stock, today.value, serves);
  const buy = m.items.filter((i) => i.status === 'missing' || i.status === 'short');
  const own = store.get('recipes', r.id);
  return <div class="form">
    <p class="recipe-meta"><DietMark diet={r.diet} /> {r.category}, about {r.minutes} minutes</p>
    <Stepper label="servings" value={serves} max={30} text={`Serves ${serves}`} onChange={(n) => setServes(Math.max(1, n))} />
    <h3>Ingredients</h3>
    <ul class="ingredients">{m.items.map((i) => <li class={`st-${i.status}`} key={i.item}><span>{i.item}{SAY[i.status] && <small>{SAY[i.status]}</small>}</span><span>{i.qty !== null && qtyText(i.qty, i.unit)}</span></li>)}</ul>
    {buy.length > 0 && <Button kind="main" onClick={() => {
      const waiting = new Set(store.all('shopping').filter((s) => !s.boughtOn).map((s) => ingredientKey(s.name)));
      const add = buy.filter((i) => !waiting.has(ingredientKey(i.item)));
      doWithUndo(add.length ? `${plural(add.length, 'item')} added to shopping list` : 'Already on the shopping list', () => add.forEach((i) => {
        const g = stock.find((x) => ingredientKey(x.name) === ingredientKey(i.item)), c = catalogueItem(ingredientKey(i.item));
        // Buy a normal pack, not "10 g of ginger".
        store.put('shopping', { id: newId(), name: g?.name ?? i.item, groceryId: g?.id, qty: g?.buyQty ?? c?.buyQty ?? i.qty, unit: g?.unit ?? c?.unit ?? i.unit });
      }));
    }}>Add {plural(buy.length, 'item')} to shopping list</Button>}
    <h3>Method</h3>
    <ol class="steps">{r.steps.map((s) => <li key={s}>{s}</li>)}</ol>
    <Button kind={buy.length ? 'soft' : 'main'} onClick={() => {
      const plan = cookPlan(r, stock, today.value, serves);
      closeSheet();
      if (!plan.length) { showToast('Enjoy! Nothing in your stock needed changing.'); return; }
      doWithUndo(`Enjoy! ${plural(plan.length, 'item')} updated in your stock`, () => plan.forEach((p) => store.put('groceries', { ...store.get('groceries', p.id)!, qty: p.qty })));
    }}>Cooked it, use up stock</Button>
    <div class="row-btns"><Button onClick={() => shareText([r.name, `Serves ${serves}`, '', ...m.items.map((i) => `- ${i.item}${i.qty === null ? '' : `: ${qtyText(i.qty, i.unit)}`}`), '', ...r.steps.map((s, k) => `${k + 1}. ${s}`)].join('\n'))}><Share size={18} />Share</Button>
      {own ? <Button onClick={() => { closeSheet(); openRecipeForm(own); }}>Edit</Button> : <Button onClick={() => { closeSheet(); openRecipeForm({ ...r, id: '', name: `My ${r.name}`, updatedAt: 0 }); }}>Make my version</Button>}</div>
  </div>;
}

const openRecipeForm = (r?: OwnRecipe) => openSheet(r?.id ? 'Edit recipe' : 'Add your recipe', () => <RecipeForm r={r} />);
function RecipeForm({ r }: { r?: OwnRecipe }) {
  const [name, setName] = useState(r?.name ?? ''), [category, setCategory] = useState(r?.category ?? 'Dal & curry'), [diet, setDiet] = useState<Diet>(r?.diet ?? 'veg');
  const [minutes, setMinutes] = useState(numStr(r?.minutes ?? 30)), [serves, setServes] = useState(numStr(r?.serves ?? 4));
  type Row = { item: string; qty: string; unit: Unit; optional?: boolean };
  const blank: Row = { item: '', qty: '', unit: 'g' };
  const [rows, setRows] = useState<Row[]>(r?.ingredients.map((i) => ({ ...i, qty: numStr(i.qty) })) ?? [blank, blank, blank]);
  const [steps, setSteps] = useState(r?.steps.join('\n') ?? '');
  const edit = (k: number, p: Partial<Row>) => setRows(rows.map((x, n) => (n === k ? { ...x, ...p } : x)));
  return <Form onSave={() => {
    const ingredients: Ingredient[] = rows.filter((x) => x.item.trim()).map((x) => ({ item: x.item.trim(), qty: toNum(x.qty), unit: x.unit, optional: x.optional }));
    if (!name.trim() || !ingredients.length) { showToast('Add at least one ingredient'); return; }
    closeSheet();
    doWithUndo('Recipe saved', () => store.put('recipes', { id: r?.id || newId(), name: name.trim(), category, diet, minutes: toNum(minutes) || 30, serves: Math.max(1, Math.round(toNum(serves) || 4)),
      ingredients, steps: steps.split('\n').map((s) => s.trim()).filter(Boolean) }));
  }}>
    <TextField label="Name" value={name} onInput={setName} required />
    <Chips label="Diet" value={diet} options={Object.entries(DIET) as [Diet, string][]} onChange={setDiet} />
    <SelectField label="Kind" value={category} onChange={setCategory} options={RECIPE_CATEGORIES} />
    <div class="pair"><NumberField label="Minutes" value={minutes} onInput={setMinutes} /><NumberField label="Serves" value={serves} onInput={setServes} /></div>
    <fieldset class="ing-edit"><legend>Ingredients</legend>{rows.map((x, k) => <div class="ing-row" key={k}>
      <input aria-label={`Ingredient ${k + 1}`} placeholder="Ingredient" value={x.item} onInput={(e) => edit(k, { item: e.currentTarget.value })} />
      <input aria-label={`Quantity ${k + 1}`} placeholder="Qty" inputMode="decimal" value={x.qty} onInput={(e) => edit(k, { qty: e.currentTarget.value })} />
      <select aria-label={`Unit ${k + 1}`} value={x.unit} onChange={(e) => edit(k, { unit: e.currentTarget.value as Unit })}>{RECIPE_UNITS.map((u) => <option key={u} value={u} selected={u === x.unit}>{u}</option>)}</select>
      <IconButton label={`Remove ingredient ${k + 1}`} onClick={() => setRows(rows.filter((_, n) => n !== k))}><Trash2 size={18} /></IconButton></div>)}
      <Button small onClick={() => setRows([...rows, blank])}><Plus size={16} />Another ingredient</Button></fieldset>
    <label class="field"><span class="field-label">Method</span><textarea rows={6} value={steps} onInput={(e) => setSteps(e.currentTarget.value)} placeholder="One step on each line" /></label>
    <FormEnd save="Save recipe" onDelete={r?.id ? () => { closeSheet(); doWithUndo('Recipe deleted', () => store.remove('recipes', r.id)); } : undefined} />
  </Form>;
}

const query = signal(''), filter = signal('all');
const LIMIT = 12;
function Group({ title, items }: { title: string; items: Match[] }) {
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  return <section><h2>{title}</h2><ul class="lines">{(all ? items : items.slice(0, LIMIT)).map((m) => { const need = m.items.filter((i) => i.status === 'missing' || i.status === 'short').map((i) => i.item.toLowerCase());
    return <li key={m.recipe.id}><button type="button" class="line" onClick={() => openRecipe(m.recipe)}><DietMark diet={m.recipe.diet} />
      <span class="line-main"><b>{m.recipe.name}</b><small class={cx(m.usesSoon.length > 0 && 'low')}>{m.usesSoon.length ? `Uses up ${list(m.usesSoon).toLowerCase()}` : need.length ? `Needs ${list(need)}` : m.recipe.category}</small></span>
      <span class="line-end soft">{m.recipe.minutes} min</span></button></li>; })}</ul>
    {!all && items.length > LIMIT && <Button onClick={() => setAll(true)}>Show {items.length - LIMIT} more</Button>}</section>;
}
export function RecipesScreen() {
  const q = query.value.trim().toLowerCase(), f = filter.value;
  const shown = ranked.value.filter((m) => (f === 'all' || (f === 'veg' ? m.recipe.diet === 'veg' : f === 'mine' ? !!store.get('recipes', m.recipe.id) : m.recipe.category === f))
    && (!q || m.recipe.name.toLowerCase().includes(q) || m.recipe.ingredients.some((i) => i.item.toLowerCase().includes(q) || ingredientKey(i.item) === ingredientKey(q))));
  const options = [['all', 'All'], ['veg', 'Veg only'], ...(store.all('recipes').length ? [['mine', 'My recipes']] : []), ...RECIPE_CATEGORIES.map((c) => [c, c])] as [string, string][];
  return <>
    <Head title="Recipes"><Button kind="main" onClick={() => openRecipeForm()}><Plus size={18} />Add yours</Button></Head>
    <input class="search" type="search" aria-label="Search recipes" placeholder="Search a dish or an ingredient" value={query.value} onInput={(e) => { query.value = e.currentTarget.value; }} />
    <div class="chips-scroll"><Chips label="Show" value={f} options={options} onChange={(v) => { filter.value = v; }} /></div>
    {!store.all('groceries').length && <p class="note warn">Add what is in your kitchen to see which of these you can cook now. <button type="button" class="link" onClick={() => go('kitchen/stock')}>Go to groceries</button></p>}
    <Group title="You have everything" items={shown.filter((m) => m.need === 0)} />
    <Group title="One or two things to buy" items={shown.filter((m) => m.need === 1 || m.need === 2)} />
    <Group title="More to buy" items={shown.filter((m) => m.need > 2)} />
    {!shown.length && <p class="note">No recipe matches. Try another word, or add your own.</p>}
  </>;
}
