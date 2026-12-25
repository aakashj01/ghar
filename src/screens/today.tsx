import type { ComponentChildren } from 'preact';
import { store } from '../data/store';
import { batchTotals } from '../domain/dhobi';
import { progress } from '../domain/checklists';
import { expiryState } from '../domain/kitchen';
import { planOn, qtyOn } from '../domain/supplies';
import { daysBetween, monthName, monthOf, relativeDay, weekday, weekdayName } from '../lib/dates';
import { plural, rupees } from '../lib/format';
import { Button, cx } from '../ui/kit';
import { go, today } from '../ui/state';
import { installed, isIos } from '../ui/device';
import { backupDue, InstallSteps, saveBackup } from './backup';
import { openGive } from './dhobi';
import { leaveOn, openHelperForm, setLeave, worksOn } from './help';
import { openList } from './lists';
import { amountText, openSupplyForm, setDay } from './milk';
import { dueTitle, openPay } from './pay';
import { dueWhen, openBillForm } from './payments';
import { openRecipe } from './recipes';
import { openPickMany } from './stock';
import { dues, ranked, shopping } from './derived';

const Row = ({ label, to, children }: { label: string; to: string; children: ComponentChildren }) =>
  <section class="t-row"><h2><a href={`#/${to}`}>{label}</a></h2><div class="t-body">{children}</div></section>;
const Line = ({ text, sub, tone, children }: { text: ComponentChildren; sub?: string; tone?: string; children?: ComponentChildren }) =>
  <div class="t-line"><p>{text}{sub && <small class={tone}>{sub}</small>}</p><div class="t-acts">{children}</div></div>;
const some = (names: string[], n = 4) => (names.length > n ? `${names.slice(0, n).join(', ')} and ${names.length - n} more` : names.join(', '));

function MilkRow() {
  const t = today.value, days = store.all('supplyDays'), any = store.all('supplies'), list = any.filter((s) => planOn(s, t));
  if (any.length && !list.length) return <Row label="Milk" to="daily/milk"><Line text="Nothing coming today" /></Row>;
  if (!list.length) return <Row label="Milk" to="daily/milk"><Line text="Not set up yet"><Button small onClick={() => openSupplyForm()}>Set up milk</Button></Line></Row>;
  return <Row label="Milk" to="daily/milk">{list.map((s) => { const q = qtyOn(s, days, t), usual = planOn(s, t)!.qty;
    return <Line key={s.id} text={list.length === 1 ? (q === 0 ? 'Not taken today' : `${amountText(s, q)} today`) : `${s.name}: ${q === 0 ? 'not taken' : amountText(s, q)}`} sub={q === usual ? undefined : `usually ${amountText(s, usual)}`}>
      {q === usual ? <Button small label={`${s.name} not taken today`} onClick={() => setDay(s, t, 0)}>Skip</Button> : <Button small onClick={() => setDay(s, t, usual)}>Usual</Button>}
      <Button small label={`${s.step} ${s.unit} more ${s.name}`} onClick={() => setDay(s, t, Number((q + s.step).toFixed(3)))}>+{s.step === 0.5 ? '½' : s.step === 0.25 ? '¼' : s.step}</Button></Line>; })}</Row>;
}
function DhobiRow() {
  const out = store.all('batches').filter((b) => batchTotals(b).out > 0).sort((a, b) => a.given.localeCompare(b.given));
  const n = out.reduce((k, b) => k + batchTotals(b).out, 0);
  return <Row label="Dhobi" to="daily/dhobi"><Line text={n ? `${plural(n, 'piece', 'clothes')} out` : 'Nothing out'} sub={n ? `Given ${relativeDay(out[0].given, today.value)}` : undefined}>
    {n > 0 && <Button small onClick={() => go('daily/dhobi')}>Tick off</Button>}<Button small onClick={() => openGive()}>Give</Button></Line></Row>;
}
function HelpRow() {
  const t = today.value, any = store.all('helpers'), list = any.filter((h) => worksOn(h, t));
  if (any.length && !list.length) return <Row label="Help" to="daily/help"><Line text="No one expected today" /></Row>;
  if (!list.length) return <Row label="Help" to="daily/help"><Line text="No one added"><Button small onClick={() => openHelperForm()}>Add house help</Button></Line></Row>;
  return <Row label="Help" to="daily/help">{list.map((h) => { const v = leaveOn(h, t);
    return <Line key={h.id} text={`${h.name}: ${v === 1 ? 'on leave' : v ? 'half day' : 'here'}`}><Button small label={v ? `${h.name} is here` : `${h.name} is on leave`} onClick={() => setLeave(h, t, v ? 0 : 1)}>{v ? 'Is here' : 'On leave'}</Button></Line>; })}</Row>;
}
function BillsRow() {
  const all = dues.value.filter((d) => !d.running), near = all.filter((d) => d.month || daysBetween(today.value, d.dueDate) <= 7);
  if (!near.length) return <Row label="Pay" to="payments"><Line text={all.length ? 'Nothing due this week' : 'No bills yet'} sub={all.length ? `Next: ${all[0].label}, ${relativeDay(all[0].dueDate, today.value)}` : undefined}>
    {!all.length && <Button small onClick={() => openBillForm()}>Add a bill</Button>}</Line></Row>;
  return <Row label="Pay" to="payments">{near.slice(0, 3).map((d) => { const w = dueWhen(d);
    return <Line key={d.key} text={`${dueTitle(d)}${d.due === null ? '' : ` ${rupees(d.due)}`}`} sub={w.text} tone={w.late ? 'late' : undefined}><Button small kind="main" label={`Pay ${dueTitle(d)}`} onClick={() => openPay(d)}>Pay</Button></Line>; })}
    {near.length > 3 && <Line text={`${near.length - 3} more to pay`}><Button small onClick={() => go('payments')}>See all</Button></Line>}</Row>;
}
function KitchenRows() {
  const stock = store.all('groceries'), { toBuy } = shopping.value;
  const soon = stock.filter((g) => expiryState(g, today.value)).sort((a, b) => a.expiry!.localeCompare(b.expiry!));
  if (!stock.length && !toBuy.length) return <Row label="Buy" to="kitchen/stock"><Line text="Kitchen is not filled in yet"><Button small onClick={openPickMany}>Add groceries</Button></Line></Row>;
  const ready = ranked.value.filter((m) => m.need === 0), best = ready[0] ?? ranked.value[0];
  return <>
    <Row label="Buy" to="kitchen/shopping"><Line text={toBuy.length ? some(toBuy.map((r) => r.name)) : 'Nothing to buy'}>{toBuy.length > 0 && <Button small onClick={() => go('kitchen/shopping')}>Open list</Button>}</Line></Row>
    {soon.length > 0 && <Row label="Use up" to="kitchen/stock">{soon.slice(0, 3).map((g) => { const x = expiryState(g, today.value) === 'expired'; return <Line key={g.id} text={g.name} sub={`${x ? 'Expired' : 'Use by'} ${relativeDay(g.expiry!, today.value)}`} tone={x ? 'late' : 'low'} />; })}</Row>}
    {stock.length > 0 && best && <Row label="Cook" to="kitchen/recipes"><Line text={best.recipe.name} sub={best.usesSoon.length ? `Uses up ${best.usesSoon.join(', ').toLowerCase()}` : best.need ? `${plural(best.need, 'thing')} to buy first` : ready.length > 1 ? `You have everything, and for ${ready.length - 1} more` : 'You have everything'}>
      <Button small onClick={() => openRecipe(best.recipe)}>See recipe</Button></Line></Row>}
  </>;
}
function ListsRow() {
  const ticks = store.all('ticks'), all = store.all('checklists').map((l) => ({ l, p: progress(l, ticks, today.value) }));
  const active = all.filter(({ l, p }) => p.done < p.total && (l.repeat !== 'none' || p.done > 0));
  return <Row label="To do" to="home/lists">{active.length ? active.slice(0, 4).map(({ l, p }) => <Line key={l.id} text={l.name} sub={`${p.done} of ${p.total} done`}><Button small label={`Open ${l.name}`} onClick={() => openList(l.id)}>Open</Button></Line>)
    : <Line text={all.length ? 'Nothing waiting' : 'No checklists yet'}>{!all.length && <Button small onClick={() => go('home/lists')}>Make a list</Button>}</Line>}</Row>;
}

export function TodayScreen() {
  const t = today.value;
  return <div class="today">
    <h1 class={cx('date-leaf', weekday(t) === 0 && 'sunday')}><span class="date-month">{monthName(monthOf(t))}</span><span class="date-num">{Number(t.slice(8))}</span><span class="date-day">{weekdayName(t)}</span></h1>
    <div class="t-rows">
      {isIos && !installed && location.protocol !== 'file:' && <div class="callout"><h2>Install Ghar first</h2><InstallSteps /></div>}
      <MilkRow /><DhobiRow /><HelpRow /><BillsRow /><KitchenRows /><ListsRow />
      {backupDue() && <Row label="Backup" to="home/backup"><Line text="Save a backup" sub="It has been over 30 days"><Button small onClick={saveBackup}>Save</Button></Line></Row>}
    </div>
  </div>;
}
