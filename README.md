# Ghar

A home management web app: milk and other daily deliveries, dhobi, house help, payments, groceries, shopping, recipes, checklists and inventory. It runs on an iPhone and in a desktop browser with no internet, and keeps all data on the device.

## Use it

**iPhone:** open the published address in Safari, tap Share, then Add to Home Screen. Open it from the new icon before entering anything, because the icon and the Safari page keep separate data.

**Computer:** open the same address, or double-click `release/ghar.html` after a build. The address and the file also keep separate data, so pick one.

**Both together:** each device has its own copy. In Home > Backup, save a backup on one device and load it on the other. The two are merged, and if the same entry changed on both, the later change is kept.

Ghar cannot send alerts while it is closed.

## Work on it

```bash
npm install
npm run dev        # local copy that reloads as you edit
npm test           # rules: bills, dates, stock, recipes, merging
npm run e2e        # builds, then tests in a real browser (needs Playwright with Chromium)
npm run build      # dist/ for hosting, release/ghar.html for double-clicking
```

- `src/domain` holds the rules as plain functions. Totals and dues are always worked out from entries, never stored.
- `src/data` holds storage and backup merging. Deleted entries leave a marker so a merge cannot bring them back.
- `src/domain/recipe-data.ts` and `ingredients.ts` hold the built-in recipes and the names each ingredient goes by.
- Pushing to `main` tests and publishes to GitHub Pages (`.github/workflows/pages.yml`).

Design and plan: `docs/superpowers`.
