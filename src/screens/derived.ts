import { computed } from '@preact/signals';
import type { Recipe } from '../data/types';
import { store } from '../data/store';
import { allDues } from '../domain/dues';
import { shoppingList } from '../domain/kitchen';
import { rankRecipes } from '../domain/recipes';
import { RECIPES } from '../domain/recipe-data';
import { today } from '../ui/state';

export const dues = computed(() => allDues({
  supplies: store.all('supplies'), supplyDays: store.all('supplyDays'), batches: store.all('batches'),
  helpers: store.all('helpers'), leaveDays: store.all('leaveDays'), bills: store.all('bills'), payments: store.all('payments'),
}, today.value));
export const shopping = computed(() => shoppingList(store.all('groceries'), store.all('shopping')));
export const recipes = computed<Recipe[]>(() => [...store.all('recipes'), ...RECIPES]);
export const ranked = computed(() => rankRecipes(recipes.value, store.all('groceries'), today.value));
