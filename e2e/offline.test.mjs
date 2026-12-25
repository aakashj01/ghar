import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { chromium, phone, root, row, serve } from './helpers.mjs';

let browser;
before(async () => { browser = await chromium.launch(); });
after(() => browser.close());
const setUpMilk = async (page) => {
  await page.getByRole('button', { name: 'Set up milk' }).click();
  await page.getByLabel(/Rate for 1 L/).fill('66');
  await page.getByRole('button', { name: 'Add Milk' }).click();
  await row(page, 'Milk').getByText('1 L today').waitFor();
};

test('after one visit it opens, saves and reopens with the server gone', async () => {
  const s = await serve(), page = await phone(browser, { url: s.url, workers: true });
  await page.goto(`${s.url}#/home/backup`);
  await page.getByText('opens on this device with no internet').waitFor();
  const outside = [];
  page.on('request', (r) => { if (!r.url().startsWith(s.url) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await s.close();
  await page.context().setOffline(true);
  await page.goto(s.url); await page.reload();
  await setUpMilk(page);
  await page.getByRole('button', { name: 'Milk not taken today' }).click();
  await row(page, 'Milk').getByText('Not taken today').waitFor();
  await page.reload();
  await row(page, 'Milk').getByText('Not taken today').waitFor();
  assert.ok(await page.evaluate(async () => { await document.fonts.load('600 20px Anek', '₹'); return document.fonts.check('600 20px Anek', '₹'); }), 'font works offline');
  assert.deepEqual(outside, []);
  assert.deepEqual(page.errors, []);
});

test('a new version is offered and applied without losing data', async () => {
  const s = await serve(), page = await phone(browser, { url: s.url, workers: true });
  await setUpMilk(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.reload();
  const { readFile } = await import('node:fs/promises');
  const swap = async (f, from, to) => { s.state.files[f] = (await readFile(`${root}dist/${f}`, 'utf8')).replace(from, to); };
  await swap('index.html', '<title>Ghar</title>', '<title>Ghar 2</title>');
  await swap('sw.js', /ghar-[0-9a-f]{12}/, 'ghar-next');
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await page.getByText('A new version of Ghar is ready.').waitFor();
  assert.equal(await page.title(), 'Ghar');
  await page.getByRole('button', { name: 'Update' }).click();
  await page.waitForFunction(() => document.title === 'Ghar 2');
  await row(page, 'Milk').getByText('1 L today').waitFor();
  assert.deepEqual(await page.evaluate(() => caches.keys()), ['ghar-next']);
  await s.close();
});

test('the single file runs by double-click and remembers', async () => {
  const url = pathToFileURL(`${root}release/ghar.html`).href, page = await phone(browser, { url });
  await setUpMilk(page);
  await page.goto(`${url}#/kitchen/recipes`);
  await page.getByRole('heading', { name: 'Recipes' }).waitFor();
  await page.close({ runBeforeUnload: false });
  const again = await page.context().newPage();
  await again.clock.setFixedTime(new Date('2026-12-25T19:00:00+05:30'));
  await again.goto(url);
  await row(again, 'Milk').getByText('1 L today').waitFor();
  assert.deepEqual(page.errors, []);
});

test('left open past midnight, it moves to the new day', async () => {
  const s = await serve();
  const page = await phone(browser, { time: null, setup: (p) => p.clock.install({ time: new Date('2026-12-26T23:58:00+05:30') }), url: s.url });
  await setUpMilk(page);
  await page.getByRole('button', { name: 'Milk not taken today' }).click();
  await row(page, 'Milk').getByText('Not taken today').waitFor();
  assert.match(await page.locator('h1').innerText(), /26\s*Saturday/);
  await page.clock.runFor('03:00');
  await page.locator('h1').getByText('Sunday').waitFor();
  assert.match(await page.locator('h1').innerText(), /27\s*Sunday/);
  await row(page, 'Milk').getByText('1 L today').waitFor();
  await s.close();
});

test('when the browser refuses to store anything, it says so', async () => {
  const s = await serve();
  const page = await phone(browser, { url: s.url, setup: (p) => p.addInitScript(() => { IDBFactory.prototype.open = () => { throw new DOMException('no', 'SecurityError'); }; }) });
  await page.getByRole('alert').getByText('will be lost when you close it').waitFor();
  await setUpMilk(page);
  await s.close();
});
