// Visual proof for the report: the empty state with the TOC frame gone.
const { chromium } = require('playwright');
const path = require('path');

const dir = __dirname;
const PAGES = [
  { key: 'terms', input: '#dg-terms-search' },
  { key: 'cookie', input: '#dg-cookie-search' },
  { key: 'privacy', input: '#dg-privacy-search' },
  { key: 'a11y', input: '#dg-a11y-search' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const [label, width] of [['390', 390], ['1280', 1280]]) {
    for (const pg of PAGES) {
      const ctx = await browser.newContext({ viewport: { width, height: 820 } });
      const page = await ctx.newPage();
      await page.goto('file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });
      await page.fill(pg.input, 'zzzz-not-here');
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(dir, `fixed-${pg.key}-${label}.png`) });
      await ctx.close();
      console.log('shot', `fixed-${pg.key}-${label}.png`);
    }
  }
  await browser.close();
})();
