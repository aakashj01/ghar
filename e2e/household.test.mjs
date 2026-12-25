import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { chromium, loadFile, phone, row, sample, serve } from './helpers.mjs';

let browser, s;
before(async () => { [browser, s] = await Promise.all([chromium.launch(), serve()]); });
after(() => Promise.all([browser.close(), s.close()]));
const open = async (page, to) => { await page.goto(`${s.url}#/${to}`); };
const lived = async (to, opts) => { const page = await phone(browser, { url: s.url, ...opts }); await loadFile(page, sample()); await open(page, to); return page; };
const line = (page, text) => page.locator('li', { hasText: text });

test('milk: change a day, see the bill move, pay it', async () => {
  const page = await lived('daily/milk');
  await page.getByText('₹2,230', { exact: true }).waitFor();
  await page.getByRole('button', { name: /^24 December/ }).click();
  await page.getByRole('button', { name: 'Not taken', exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText('₹2,128', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Pay ₹2,128' }).click();
  await page.getByLabel('Amount paid').fill('2,100');
  await page.getByRole('button', { name: 'Save payment' }).click();
  await page.locator('.paid-mark').waitFor();
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Pay ₹2,128' }).waitFor();
  assert.deepEqual(page.errors, []);
});
test('milk: a new rate leaves earlier days alone', async () => {
  const page = await lived('daily/milk');
  await page.getByRole('button', { name: 'Edit Milk' }).click();
  await page.getByLabel(/Rate for 1 L/).fill('70');
  await page.getByLabel('New quantity or rate starts on').fill('2026-12-25');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByText('₹2,233', { exact: true }).waitFor(); // one day of 1.5 L at ₹2 more
});
test('dhobi: give clothes, set a rate afterwards, find one missing', async () => {
  const page = await phone(browser, { url: s.url });
  await row(page, 'Dhobi').getByRole('button', { name: 'Give' }).click();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'More Shirt', exact: true }).click();
  await page.getByRole('button', { name: 'Save 3 clothes' }).click();
  await row(page, 'Dhobi').getByText('3 clothes out').waitFor();
  await open(page, 'daily/dhobi');
  await page.getByText('Some clothes have no rate yet').waitFor();
  await page.getByRole('button', { name: 'Clothes and rates' }).click();
  await page.getByLabel('Shirt', { exact: true }).fill('12');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Pay ₹36' }).waitFor();
  await line(page, '3 of 3 still out').getByRole('button').click();
  await page.getByRole('button', { name: 'More Shirt back' }).click();
  await page.getByRole('button', { name: 'Rest is missing' }).click();
  await page.getByText('2 clothes missing, not charged.').waitFor();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Pay ₹12' }).waitFor();
});
test('bills: pay one, the next month appears', async () => {
  const page = await lived('payments');
  await page.getByRole('button', { name: 'Pay Electricity' }).first().click();
  await page.getByRole('button', { name: 'Save payment' }).click();
  await line(page, 'Electricity').getByText('Due 27 Jan 2027').waitFor();
  await line(page, 'Electricity').getByText('25 Dec, UPI').waitFor();
});
test('bills: a typed form survives a tap outside', async () => {
  const page = await lived('payments');
  await page.getByRole('button', { name: 'Add bill' }).click();
  await page.getByLabel('Name').fill('Gas');
  await page.mouse.click(200, 20);
  assert.equal(await page.getByLabel('Name').inputValue(), 'Gas');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
});
test('shopping: ticking restocks, unticking puts it back', async () => {
  const page = await lived('kitchen/shopping');
  await page.getByLabel('Add to shopping list').fill('paneer 200 g');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Bought Paneer' }).click();
  await page.getByRole('checkbox', { name: 'Bought Atta' }).click();
  await open(page, 'kitchen/stock');
  await line(page, 'Atta').getByText('5.5 kg').waitFor();
  await line(page, 'Paneer').getByText('200 g').waitFor();
  await open(page, 'kitchen/shopping');
  await page.getByRole('checkbox', { name: 'Put Atta back on the list' }).click();
  await page.getByRole('checkbox', { name: 'Put Paneer back on the list' }).click();
  await page.getByRole('checkbox', { name: 'Bought Atta' }).waitFor();
  await open(page, 'kitchen/stock');
  await line(page, 'Atta').getByText('500 g').waitFor();
  assert.equal(await line(page, 'Paneer').count(), 0);
});
test('recipes: buy what is missing, then cook and use up stock', async () => {
  const page = await lived('kitchen/recipes');
  await page.getByLabel('Search recipes').fill('rajma');
  await page.getByRole('button', { name: /Rajma masala/ }).click();
  await page.getByRole('button', { name: 'Add 1 item to shopping list' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await open(page, 'kitchen/shopping');
  await page.getByRole('checkbox', { name: 'Bought Onions' }).click();
  await open(page, 'kitchen/recipes');
  await page.getByRole('button', { name: /Rajma masala/ }).click();
  await page.getByRole('button', { name: 'Cooked it' }).click();
  await open(page, 'kitchen/stock');
  await line(page, 'Rajma').getByText('250 g').waitFor();
  await line(page, 'Onions').getByText('1.8 kg').waitFor();
  assert.deepEqual(page.errors, []);
});
test('own recipe, inventory photo and checklist are kept', async () => {
  const page = await phone(browser, { url: `${s.url}#/kitchen/recipes` });
  await page.getByRole('button', { name: 'Add yours' }).click();
  await page.getByLabel('Name').fill('Nani ki kadhi');
  await page.getByLabel('Ingredient 1', { exact: true }).fill('Dahi');
  await page.getByLabel('Method').fill('Whisk\n\nBoil');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await page.getByText('Nani ki kadhi').waitFor();
  await open(page, 'home/inventory');
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill('Fridge');
  await page.locator('input[type=file]').setInputFiles('public/icon-512.png');
  await page.getByRole('button', { name: 'View photo' }).waitFor();
  await page.getByRole('dialog').getByRole('button', { name: 'Add item' }).click();
  await open(page, 'home/lists');
  await page.getByRole('button', { name: 'Packing for a trip' }).click();
  await page.getByText('0 of 7').click();
  await page.getByRole('checkbox', { name: 'Medicines' }).click();
  await page.reload();
  await page.getByText('1 of 7').waitFor();
  await open(page, 'home/inventory');
  await page.locator('.thumb').waitFor();
  await page.getByText('Fridge').click();
  await page.getByRole('button', { name: 'View photo' }).waitFor();
  assert.deepEqual(page.errors, []);
});
test('house help: leave cycles and the allowance is applied', async () => {
  const page = await lived('daily/help');
  await page.getByText('₹2,500', { exact: true }).waitFor();
  await page.getByRole('button', { name: /^10 December/ }).click();
  await page.getByText('₹2,450', { exact: true }).waitFor(); // 2.5 days against 2 paid
  await page.getByRole('button', { name: /^10 December/ }).click();
  await page.getByRole('button', { name: '10 December 2026: half day' }).waitFor();
});
test('phone and computer merge both ways through a file', async () => {
  const [a, b] = await Promise.all([lived('home/lists'), lived('home/lists')]);
  await open(a, 'today');
  await row(a, 'Milk').getByRole('button', { name: 'Milk not taken today' }).click();
  await open(b, 'kitchen/stock');
  await line(b, 'Rajma').getByRole('button', { name: 'Rajma' }).first().click();
  await b.getByRole('button', { name: 'Delete' }).click();
  const save = async (p) => { await open(p, 'home/backup'); const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save backup' }).click()]); assert.equal(d.suggestedFilename(), 'ghar-backup-2026-12-25.json'); return readFile(await d.path(), 'utf8'); };
  const [fa, fb] = [await save(a), await save(b)];
  await Promise.all([loadFile(a, fb), loadFile(b, fa)]);
  for (const p of [a, b]) {
    await open(p, 'today');
    await row(p, 'Milk').getByText('Milk: not taken').waitFor();
    await open(p, 'kitchen/stock');
    await line(p, 'Atta').waitFor();
    assert.equal(await line(p, 'Rajma').count(), 0);
  }
  await open(a, 'home/backup');
  await a.getByRole('button', { name: 'Load a backup file' }).waitFor();
  await loadFile(a, await save(b));
  await a.getByText('Already up to date').waitFor();
  await a.getByTestId('backup-file').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
  await a.getByText('This is not a Ghar backup file').waitFor();
});
test('two tabs on one computer stay in step', async () => {
  const page = await lived('daily/milk'), two = await page.context().newPage();
  await two.clock.setFixedTime(new Date('2026-12-25T18:30:00+05:30'));
  await two.goto(`${s.url}#/today`);
  await two.getByRole('button', { name: 'Milk not taken today' }).click();
  await page.getByRole('button', { name: '25 December 2026: not taken' }).waitFor();
});

const SCREENS = ['today', 'kitchen/stock', 'kitchen/shopping', 'kitchen/recipes', 'daily/milk', 'daily/dhobi', 'daily/help', 'payments', 'home/lists', 'home/inventory', 'home/backup'];
test('small phones and large text: nothing runs off the side, every control is named', async () => {
  const [full, empty] = await Promise.all([lived('today', { viewport: { width: 320, height: 568 } }), phone(browser, { url: s.url, viewport: { width: 320, height: 568 } })]);
  for (const page of [full, empty]) for (const to of SCREENS) {
    await open(page, to);
    await page.locator('h1').waitFor();
    const bad = await page.evaluate(() => ({
      over: document.documentElement.scrollWidth - innerWidth,
      unnamed: [...document.querySelectorAll('button,a,input:not([hidden]),select')].filter((e) => !(e.ariaLabel || e.textContent.trim() || e.labels?.length)).map((e) => e.outerHTML.slice(0, 80)),
      small: [...document.querySelectorAll('main button, .tabs > * > .tab')].filter((e) => { const r = e.getBoundingClientRect(); return r.height && r.height < 44 && !e.classList.contains('link'); }).map((e) => e.outerHTML.slice(0, 80)),
      // A squeezed label shows up as text wrapping letter by letter.
      squeezed: [...document.querySelectorAll('.line-main, .t-line p')].filter((e) => e.getBoundingClientRect().width < 70).map((e) => e.textContent),
    }));
    assert.deepEqual(bad, { over: 0, unnamed: [], small: [], squeezed: [] }, to);
  }
});
