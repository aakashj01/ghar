// Draws public/icon-*.png from icon.svg. Run once after changing the drawing: node scripts/make-icons.cjs
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
(async () => {
  const svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
  const browser = await chromium.launch();
  for (const size of [180, 192, 512]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: path.join(__dirname, '..', 'public', `icon-${size}.png`) });
  }
  await browser.close();
})();
