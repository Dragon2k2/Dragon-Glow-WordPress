// Screenshot the zero-result card for each page at 390px and 1280px.
const { chromium } = require('playwright');
const path = require('path');

const dir = __dirname;
const PAGES = [
  { key: 'terms', input: '#dg-terms-search', empty: 'dg-terms-search-empty' },
  { key: 'cookie', input: '#dg-cookie-search', empty: 'dg-cookie-search-empty' },
  { key: 'privacy', input: '#dg-privacy-search', empty: 'dg-privacy-search-empty' },
  { key: 'a11y', input: '#dg-a11y-search', empty: 'dg-a11y-search-empty' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const width of [390, 1280]) {
    for (const pg of PAGES) {
      const file = 'file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/');
      const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
      const page = await context.newPage();
      await page.goto(file, { waitUntil: 'load' });
      await page.fill(pg.input, 'zzzz-not-here');
      await page.waitForTimeout(400);

      const card = page.locator('#' + pg.empty);
      const box = await card.boundingBox();
      const label = await page.evaluate((id) => {
        const el = document.getElementById(id);
        const a = el.querySelector('.dg-search-empty__action');
        return { text: a.textContent.trim(), href: a.getAttribute('href'), h: Math.round(a.getBoundingClientRect().height) };
      }, pg.empty);

      await page.screenshot({
        path: path.join(dir, `empty-${pg.key}-${width}.png`),
        clip: { x: Math.max(0, box.x - 8), y: Math.max(0, box.y - 8), width: Math.min(width, box.width + 16), height: box.height + 16 },
      });
      console.log(`${pg.key}@${width}`, JSON.stringify(label));
      await context.close();
    }
  }
  await browser.close();
})();
