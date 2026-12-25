import type { ComponentType } from 'preact';
import { CalendarDays, CookingPot, House, Milk, Wallet } from 'lucide-preact';
import { store } from './data/store';
import { cx, Sheets, Toast } from './ui/kit';
import { route } from './ui/state';
import { BackupScreen } from './screens/backup';
import { DhobiScreen } from './screens/dhobi';
import { HelpScreen } from './screens/help';
import { InventoryScreen } from './screens/inventory';
import { ListsScreen } from './screens/lists';
import { MilkScreen } from './screens/milk';
import { PaymentsScreen } from './screens/payments';
import { RecipesScreen } from './screens/recipes';
import { ShoppingScreen } from './screens/shopping';
import { StockScreen } from './screens/stock';
import { TodayScreen } from './screens/today';

type Section = [path: string, label: string, screen: ComponentType];
const TABS: { id: string; label: string; icon: typeof House; sections: Section[] }[] = [
  { id: 'today', label: 'Today', icon: CalendarDays, sections: [['today', 'Today', TodayScreen]] },
  { id: 'kitchen', label: 'Kitchen', icon: CookingPot, sections: [['kitchen/stock', 'Groceries', StockScreen], ['kitchen/shopping', 'Shopping', ShoppingScreen], ['kitchen/recipes', 'Recipes', RecipesScreen]] },
  { id: 'daily', label: 'Daily', icon: Milk, sections: [['daily/milk', 'Milk', MilkScreen], ['daily/dhobi', 'Dhobi', DhobiScreen], ['daily/help', 'House help', HelpScreen]] },
  { id: 'payments', label: 'Payments', icon: Wallet, sections: [['payments', 'Payments', PaymentsScreen]] },
  { id: 'home', label: 'Home', icon: House, sections: [['home/lists', 'Checklists', ListsScreen], ['home/inventory', 'Inventory', InventoryScreen], ['home/backup', 'Backup', BackupScreen]] },
];

export function App() {
  const here = route.value, tab = TABS.find((t) => t.sections.some(([p]) => p === here))!;
  const Screen = tab.sections.find(([p]) => p === here)![2];
  const trouble = store.problem.value;
  return <>
    <nav class="tabs" aria-label="Main">{TABS.map(({ id, label, icon: Icon, sections }) => <div class="tab-group" key={id}>
      <a class={cx('tab', id === tab.id && 'on')} href={`#/${sections[0][0]}`} aria-current={id === tab.id ? 'page' : undefined}><Icon aria-hidden="true" /><span>{label}</span></a>
      {sections.length > 1 && <div class="side-links">{sections.map(([p, l]) => <a key={p} href={`#/${p}`} aria-current={p === here ? 'page' : undefined}>{l}</a>)}</div>}</div>)}</nav>
    <main>
      {trouble && <div class="trouble" role="alert">{trouble === 'unavailable'
        ? 'This browser is not letting Ghar save anything, so what you enter will be lost when you close it. If this is a private window, open Ghar in a normal one.'
        : 'The last change could not be saved on this device. It may be out of space. Free some up, then make the change again.'}</div>}
      {tab.sections.length > 1 && <nav class="seg" aria-label={tab.label}>{tab.sections.map(([p, l]) => <a key={p} href={`#/${p}`} aria-current={p === here ? 'page' : undefined}>{l}</a>)}</nav>}
      <Screen key={here} />
    </main>
    <Sheets /><Toast />
  </>;
}
