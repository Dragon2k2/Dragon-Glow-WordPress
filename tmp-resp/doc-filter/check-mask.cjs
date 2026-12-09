const { chromium } = require('playwright');
const path = require('path');

const dir = 'C:/du-an-html/Dragon-Glow-WordPress-main/tmp-resp/doc-filter';
const PAGES = [
  { key: 'terms', input: '#dg-terms-search' },
  { key: 'cookie', input: '#dg-cookie-search' },
  { key: 'privacy', input: '#dg-privacy-search' },
  { key: 'a11y', input: '#dg-a11y-search' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const pg of PAGES) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    // The harness does NOT run the page's Motion reveal module — this is
    // exactly the "CDN blocked / module failed" case.
    await page.goto('file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });
    const data = await page.evaluate((p) => {
      const input = document.querySelector(p.input);
      const bar = input.closest('.dg-search-field');
      const header = input.closest('[data-sr]');
      return {
        headerOpacity: header ? getComputedStyle(header).opacity : 'no-header',
        barOpacity: getComputedStyle(bar).opacity,
        barRect: bar.getBoundingClientRect().toJSON(),
        // is the bar actually painted?
        hit: (() => {
          const r = bar.getBoundingClientRect();
          const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return el ? el.className || el.tagName : null;
        })(),
      };
    }, pg);
    console.log(pg.key.padEnd(8), JSON.stringify(data));
    await page.close();
  }

  await browser.close();
})();
