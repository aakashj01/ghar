// Packs the built app into one HTML file that runs by double-click, with no server.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const read = (p) => readFileSync(join('dist', p));
let html = read('index.html').toString();
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, p) => {
  const css = read(p).toString().replace(/url\((['"]?)([^)'"]+\.woff2)\1\)/g, (_, __, f) =>
    `url(data:font/woff2;base64,${read(join(dirname(p), f)).toString('base64')})`);
  return `<style>${css}</style>`;
});
// Moved to the end of the body: an inline script does not wait for the page by itself in every browser.
let script = '';
html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, p) => {
  script = `<script type="module">${read(p).toString().replace(/<\/script/gi, '<\\/script')}</script>`;
  return '';
});
if (!script || !html.includes('<style>')) throw new Error('Could not find the built script and styles');
html = html.replace(/<link rel="manifest"[^>]*>\s*/, '').replace(/<link rel="apple-touch-icon"[^>]*>\s*/, '')
  .replace(/href="\.\/icon-192\.png"/, () => `href="data:image/png;base64,${read('icon-192.png').toString('base64')}"`)
  .replace('</body>', () => `${script}</body>`);
if (/(src|href)="\.\//.test(html)) throw new Error('Something still points outside the file');
mkdirSync('release', { recursive: true });
writeFileSync('release/ghar.html', html);
console.log(`release/ghar.html ${(html.length / 1024).toFixed(0)} kB`);
