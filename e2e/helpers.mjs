import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

export const { chromium, devices } = createRequire(import.meta.url)('playwright');
export const root = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

/** Serves the build under /ghar/, the way GitHub Pages does. `state.files` can swap a file to act out an update. */
export async function serve() {
  const state = { files: {} };
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/ghar\//, '') || 'index.html';
    try {
      const body = state.files[path] ?? await readFile(join(root, 'dist', path));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
    } catch { res.writeHead(404).end('not found'); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/ghar/`, state, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) };
}

/** A lived-in household on 25 December 2026. */
export function sample() {
  const at = Date.parse('2026-12-20T10:00:00');
  const rec = (id, o) => ({ id, updatedAt: at, ...o });
  const g = (id, name, category, qty, unit, buyQty, lowAt = null, extra = {}) => rec(id, { name, category, qty, unit, buyQty, lowAt, ...extra });
  const items = (id, list) => list.map((text, i) => ({ id: `${id}${i}`, text }));
  const records = {
    supplies: [rec('milk', { name: 'Milk', unit: 'L', step: 0.5, plans: [{ from: '2026-11-01', qty: 1, rate: 66 }, { from: '2026-12-10', qty: 1.5, rate: 68 }] }),
      rec('paper', { name: 'Newspaper', unit: 'paper', step: 1, plans: [{ from: '2026-12-01', qty: 1, rate: 6 }] })],
    supplyDays: [['2026-12-05', 0], ['2026-12-06', 0], ['2026-12-13', 3], ['2026-12-20', 2]].map(([d, qty]) => rec(`milk:${d}`, { supplyId: 'milk', date: d, qty })),
    clothTypes: [], batches: [
      rec('b1', { given: '2026-12-22', items: [{ typeId: 'cloth-shirt', name: 'Shirt', rate: 10, given: 8, returned: 0, missing: 0 }, { typeId: 'cloth-saree', name: 'Saree', rate: 50, given: 2, returned: 0, missing: 0 }, { typeId: 'cloth-bedsheet', name: 'Bedsheet', rate: 25, given: 4, returned: 0, missing: 0 }] }),
      rec('b2', { given: '2026-12-14', items: [{ typeId: 'cloth-shirt', name: 'Shirt', rate: 10, given: 10, returned: 9, missing: 1 }] })],
    helpers: [rec('sunita', { name: 'Sunita', role: 'Maid', startDate: '2026-12-01', plans: [{ from: '2026-12-01', salary: 3100, paidLeaves: 2 }] })],
    leaveDays: [['2026-12-08', 1], ['2026-12-16', 0.5]].map(([d, value]) => rec(`sunita:${d}`, { helperId: 'sunita', date: d, value })),
    bills: [rec('elec', { name: 'Electricity', category: 'Electricity', amount: 2140, firstDue: '2026-12-27', repeat: 'monthly' }), rec('net', { name: 'Broadband', category: 'Phone & internet', amount: 943, firstDue: '2026-12-22', repeat: 'monthly' }), rec('rent', { name: 'Rent', category: 'Rent', amount: 24000, firstDue: '2027-01-05', repeat: 'monthly' })],
    payments: [rec('p1', { key: 'bill:rent:2026-12-05', label: 'Rent', kind: 'bill', amount: 24000, covers: 24000, settles: true, paidOn: '2026-12-05', method: 'Bank' })],
    groceries: [g('atta', 'Atta', 'Grains & flour', 0.5, 'kg', 5, 2), g('rice', 'Basmati rice', 'Grains & flour', 4, 'kg', 5, 1), g('poha', 'Poha', 'Grains & flour', 500, 'g', 500),
      g('rajma', 'Rajma', 'Dals & beans', 500, 'g', 500), g('toor', 'Toor dal', 'Dals & beans', 1, 'kg', 1), g('moong', 'Moong dal', 'Dals & beans', 0.8, 'kg', 1),
      g('pyaz', 'Onions', 'Vegetables', 0, 'kg', 2, 1), g('tam', 'Tomatoes', 'Vegetables', 1, 'kg', 1), g('aloo', 'Potatoes', 'Vegetables', 2, 'kg', 2), g('gar', 'Garlic', 'Vegetables', 150, 'g', 200), g('gin', 'Ginger', 'Vegetables', 80, 'g', 100),
      g('curd', 'Curd', 'Dairy & eggs', 400, 'g', 400, null, { expiry: '2026-12-26' }), g('milk', 'Milk', 'Dairy & eggs', 1, 'L', 1), g('tea', 'Tea', 'Tea, coffee & drinks', 100, 'g', 500, 150), g('ghee', 'Ghee', 'Oils & ghee', 400, 'ml', 500)],
    shopping: [rec('s1', { name: 'Diyas', qty: 24, unit: 'pcs' })], recipes: [], photos: [], ticks: [rec('chores:c0', { period: '2026-12-25' }), rec('chores:c1', { period: '2026-12-25' })],
    inventory: [rec('wm', { name: 'Washing machine', kind: 'Appliance', place: 'Balcony', validTill: '2027-01-20', price: 24500, photoIds: [] }), rec('pp', { name: 'Passport', kind: 'Document', place: 'Bedroom almirah, top shelf', validTill: '2031-04-02', photoIds: [] })],
    checklists: [rec('chores', { name: 'Evening chores', repeat: 'daily', run: 0, items: items('c', ['Fill water bottles', 'Soak dal for tomorrow', 'Lock doors', 'Switch off the gas', 'Take out the garbage']) })],
  };
  return JSON.stringify({ app: 'ghar', version: 1, exportedAt: at, records });
}
export const loadFile = async (page, text) => {
  await page.goto(page.url().replace(/#.*/, '') + '#/home/backup');
  await page.getByTestId('backup-file').setInputFiles({ name: 'ghar.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.getByRole('status').getByText(/Merged|Already up to date/).waitFor();
};
export const NOW = new Date('2026-12-25T18:30:00+05:30');
export async function phone(browser, { url, workers = false, time = NOW, setup, ...opts } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata', serviceWorkers: workers ? 'allow' : 'block', ...opts });
  context.setDefaultTimeout(6000);
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  if (time) await page.clock.setFixedTime(time);
  await setup?.(page);
  if (url) { await page.goto(url); await page.getByRole('navigation', { name: 'Main' }).waitFor(); }
  return page;
}
/** One labelled line of the Today screen. */
export const row = (page, label) => page.locator('.t-row', { has: page.getByRole('heading', { name: label, exact: true }) });
