/** Every stored thing. Deletes are kept as tombstones so a merge cannot bring them back. */
export interface Rec { id: string; updatedAt: number; deleted?: boolean }

export type Unit = 'g' | 'kg' | 'ml' | 'L' | 'pcs' | 'dozen' | 'packet' | 'bunch' | 'tsp' | 'tbsp';

/** A usual quantity and rate that applies from a date until the next plan starts. */
export interface SupplyPlan { from: string; qty: number; rate: number }
export interface Supply extends Rec {
  name: string; unit: string; step: number; plans: SupplyPlan[]; endDate?: string;
}
/** id is `${supplyId}:${date}`, so two devices marking the same day agree on one record. */
export interface SupplyDay extends Rec { supplyId: string; date: string; qty: number }

export interface ClothType extends Rec { name: string; rate: number; order: number }
export interface DhobiItem { typeId: string; name: string; rate: number; given: number; returned: number; missing: number }
export interface DhobiBatch extends Rec { given: string; note?: string; items: DhobiItem[] }

export interface HelpPlan { from: string; salary: number; paidLeaves: number }
export interface Helper extends Rec { name: string; role: string; startDate: string; endDate?: string; plans: HelpPlan[] }
/** id is `${helperId}:${date}`. value: 1 = full leave, 0.5 = half day. */
export interface LeaveDay extends Rec { helperId: string; date: string; value: number }

export type Repeat = 'none' | 'weekly' | 'monthly' | '2months' | 'quarterly' | 'halfyearly' | 'yearly';
export interface Bill extends Rec {
  name: string; category: string; amount: number | null; firstDue: string; repeat: Repeat; stopped?: boolean; note?: string;
}
export type DueKind = 'bill' | 'milk' | 'dhobi' | 'help';
export interface Payment extends Rec {
  key: string; label: string; kind: DueKind; amount: number;
  /** How much of the due this clears: the amount, or the whole due when settled in full. */
  covers: number; settles: boolean; paidOn: string; method?: string; skipped?: boolean;
}

export interface Grocery extends Rec {
  name: string; category: string; qty: number; unit: Unit; lowAt: number | null; buyQty: number;
  expiry?: string; noRestock?: boolean;
}
export interface ShoppingItem extends Rec {
  name: string; qty: number | null; unit: Unit; groceryId?: string; boughtOn?: string;
  /** What ticking changed, so unticking can put it back exactly. */
  undo?: { added: number; expiry?: string; created: boolean; auto: boolean };
}

export type Diet = 'veg' | 'egg' | 'nonveg';
export interface Ingredient { item: string; qty: number | null; unit: Unit; optional?: boolean }
export interface Recipe {
  id: string; name: string; category: string; diet: Diet; minutes: number; serves: number;
  ingredients: Ingredient[]; steps: string[];
}
export interface OwnRecipe extends Rec, Omit<Recipe, 'id'> {}

export interface InventoryItem extends Rec {
  name: string; kind: string; place: string; boughtOn?: string; price?: number | null; validTill?: string;
  note?: string; photoIds: string[];
}
export interface Photo extends Rec { data: string }

export type ListRepeat = 'none' | 'daily' | 'weekly' | 'monthly';
export interface Checklist extends Rec { name: string; repeat: ListRepeat; run: number; items: { id: string; text: string }[] }
/** id is `${listId}:${itemId}`. The tick only counts while `period` is the current one. */
export interface Tick extends Rec { period: string }

export interface Collections {
  supplies: Supply; supplyDays: SupplyDay; clothTypes: ClothType; batches: DhobiBatch;
  helpers: Helper; leaveDays: LeaveDay; bills: Bill; payments: Payment;
  groceries: Grocery; shopping: ShoppingItem; recipes: OwnRecipe;
  inventory: InventoryItem; photos: Photo; checklists: Checklist; ticks: Tick;
}
export type Coll = keyof Collections;
export const COLLECTIONS: Coll[] = [
  'supplies', 'supplyDays', 'clothTypes', 'batches', 'helpers', 'leaveDays', 'bills', 'payments',
  'groceries', 'shopping', 'recipes', 'inventory', 'photos', 'checklists', 'ticks',
];
export type Records = { [K in Coll]: Collections[K][] };
export const emptyRecords = (): Records =>
  Object.fromEntries(COLLECTIONS.map((c) => [c, []])) as unknown as Records;
