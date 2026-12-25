# Ghar: home management web app

Approved in conversation on 2026-12-25. Items marked *(my call)* were filled in by the builder, not stated by the owner.

## Why
One place to replace the milk calendar, the dhobi notebook and scattered bill dates.

## What was decided
- A web app that runs on an iPhone and in a desktop browser, locally, with no internet after the first load.
- Every device keeps its own copy. A backup file moved between devices **merges** both sides. No accounts, no server.
- English, prices in rupees.

## Approaches considered
| Approach | Trade-off | |
|---|---|---|
| Installable web app (PWA) | Offline on both. Needs one load from an https address; no alerts while closed | **Picked** |
| Plain HTML file only | No hosting, but iPhone only previews such files | Kept as an extra for the computer |
| Native app | Alerts work, but needs Apple's developer programme and is not a web app | Ruled out by the owner |
| Web app with online sync | Devices match by themselves, but data lives in an online account | Offered, not chosen |

## What it does
- **Today:** a glance at milk, dhobi, bills, low stock, what you can cook, and checklists, with the common action on each.
- **Milk (daily supplies):** the usual quantity counts every day; only differing days are tapped. Month bill = sum of day quantity x rate. Newspaper and water cans work the same way. Changing the quantity or rate applies from a chosen date, so past bills never move *(my call)*.
- **Dhobi:** clothes given by type, ticked off on return, shows what is missing and what is owed. Missing pieces are not charged *(my call)*.
- **House help:** leave and salary. Leave beyond the paid allowance is deducted at salary / days in month *(my call)*.
- **Payments:** bills with due dates and repeats. Milk, dhobi and salary totals land here by themselves. Part payments carry the balance.
- **Groceries:** stock and expiry. Below the set level goes on the shopping list; ticking it there restocks.
- **Recipes:** about 50 Indian home dishes, sorted by what can be cooked now. Missing items go to shopping. Own recipes can be added. "Cooked it" deducts stock *(my call)*.
- **Inventory:** where it is kept, warranty or expiry date, photo of the bill.
- **Checklists:** reusable; repeating ones reset themselves.
- **Share:** lists go out as plain text (WhatsApp and others) through the phone's share sheet.

## Limits, stated in the app
- No alerts while closed.
- A lost device without a backup file means lost data; the app nudges when the last backup is over 30 days old *(my call)*.
- If the same record was edited on both devices, the later edit wins on merge.
- On iPhone the home-screen icon and the Safari tab keep separate data, so the app asks to be installed first.

## Non-goals
Accounts, sync, push notifications, multiple households, online recipe search.
