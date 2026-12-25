# Ghar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline web app for running a household on an iPhone and a desktop browser.

**Architecture:** Pure domain functions over plain records; a thin store keeps all records in memory (Preact signals) and writes through to IndexedDB. Totals and dues are always derived, never stored. The UI reads signals and calls domain functions.

**Tech Stack:** Vite, TypeScript, Preact, @preact/signals, lucide-preact, self-hosted Anek Latin, Vitest, Playwright (preinstalled Chromium).

**Spec:** docs/superpowers/specs/2026-12-25-ghar-home-app-design.md

## Global Constraints
- No network request at runtime after the first load; fonts and icons are bundled.
- Relative asset paths (`base: './'`) so it works under any GitHub Pages path; hash routing.
- Dates are local `YYYY-MM-DD` strings; never `toISOString()` for a calendar date.
- Money is rounded to 2 decimals, shown with en-IN grouping and ₹.
- Every record: `{ id, updatedAt, deleted? }`. Deletes are tombstones so merges do not resurrect.
- Touch targets at least 44px; text inputs at least 16px (iOS zooms below that).
- Works under `prefers-color-scheme: dark` and `prefers-reduced-motion`.

## Review Focus
1. App left open overnight on the phone: "today" must move on without a reload. (Task 5)
2. A bill due on the 31st: must fall on the last day of shorter months and return to the 31st. (Task 2)
3. Rate or quantity changed mid-month: earlier days keep the old rate. (Task 2)
4. Importing the same backup twice, or an older one: nothing duplicated, newer edits kept, deleted items stay deleted. (Task 1)
5. Storage refused (private tab, full disk): the user is told, not silently losing data. (Task 5)

## Files
```
src/lib/       dates.ts units.ts format.ts
src/data/      types.ts db.ts store.ts backup.ts
src/domain/    supplies.ts dhobi.ts help.ts bills.ts dues.ts kitchen.ts
               ingredients.ts recipes.ts recipe-data.ts checklists.ts share.ts
src/ui/        shared pieces (sheet, fields, stepper, toast, layout)
src/screens/   one file per section
scripts/       service worker + single-file build
e2e/           browser tests against the built app
```

### Task 1: Records, storage, backup
**Files:** src/lib/*, src/data/*; tests alongside in `tests/`.
**Produces:** `today(): string`, `addDays(d,n)`, `addMonths(anchor,n)`, `monthOf(d)`, `daysInMonth(m)`, `convert(qty,from,to): number|null`, `rupees(n)`; `store.all(coll)`, `store.get(coll,id)`, `store.put(coll,rec)`, `store.remove(coll,id)`; `mergeRecords(local,incoming): {changed, added, updated}`, `parseBackup(text)`, `buildBackup(records)`.
- [ ] Tests: month clamp 31 Jan -> 28 Feb -> 31 Mar; `convert(1,'kg','g')===1000`, `convert(1,'packet','g')===null`; `rupees(123456.5)==='₹1,23,456.50'`
- [ ] Tests: merge is idempotent, commutative, keeps newer, keeps tombstones; `parseBackup` rejects non-JSON, foreign JSON, newer versions with a plain-language message
- [ ] Implement, run, commit

### Task 2: Money domains
**Files:** src/domain/supplies.ts dhobi.ts help.ts bills.ts dues.ts
**Produces:** `qtyOn(s,days,date)`, `supplyMonth(s,days,month,today): {qty,amount,days}`; `batchTotals(b)`; `salaryFor(h,days,month,today)`; `occurrences(bill,until)`; `allDues(state,today): Due[]` where `Due = {key,label,kind,total,paid,due,dueDate,running}`; `paymentFor(due,amount,settle,today)`.
- [ ] Tests: usual x days; skip and extra; mid-month rate change; start mid-month; future days not counted
- [ ] Tests: dhobi missing pieces not charged; leave beyond allowance deducted, half day = 0.5; joining mid-month pro-rated
- [ ] Tests: monthly bill unpaid 3 months lists 3; part payment leaves the balance; rounding down with "settle" clears it; later correction re-opens only the difference
- [ ] Implement, run, commit

### Task 3: Kitchen, recipes, checklists
**Files:** src/domain/kitchen.ts ingredients.ts recipes.ts recipe-data.ts checklists.ts share.ts
**Produces:** `isLow(g)`, `shoppingList(groceries,shopping)`, `ingredientKey(name)`, `matchRecipe(r,groceries,today,serves)`, `rankRecipes(...)`, `cookPlan(...)`, `periodOf(repeat,today)`, share text builders.
- [ ] Tests: "Coconut milk" is not milk; "Pyaz" is onion; expired stock does not count; 500 g against 1 kg is "short"; basics are not reported missing unless tracked as empty
- [ ] Tests: every built-in recipe ingredient exists in the catalogue; ids unique; at least 50 recipes; units convertible to the catalogue's unit
- [ ] Tests: daily list resets next day, weekly on Monday, monthly on the 1st
- [ ] Implement, run, commit

### Task 4: Interface
**Files:** src/ui/*, src/screens/*, src/app.tsx, src/styles.css
- [ ] Shell: bottom tabs on phone, sidebar on desktop; sheets, undo toasts
- [ ] Ten screens as in the spec; screenshots at 390px and 1280px, light and dark; fix what looks wrong; commit

### Task 5: Offline, install, resilience
**Files:** scripts/*, public/*, src/main.tsx
- [ ] Service worker precaches the build; update prompt; manifest and icons
- [ ] `ghar.html` single file that runs by double-click
- [ ] e2e: load, go offline, reload, add milk skip, data survives; `file://` run persists; clock moves past midnight and Today follows; storage failure shows a warning; backup from one browser merges into another
- [ ] README, GitHub Pages workflow, commit
