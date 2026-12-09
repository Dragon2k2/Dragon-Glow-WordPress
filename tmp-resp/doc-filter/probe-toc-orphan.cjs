// RED repro: when the empty-state card is shown, the TOC container must be gone
// too — not just its links. Measures the sidebar / nav / label on all four
// legal pages at 3 breakpoints, on the harness built from the real templates.
const { chromium } = require('playwright');
const path = require('path');

const dir = __dirname;
const PAGES = [
  { key: 'terms', input: '#dg-terms-search', empty: 'dg-terms-search-empty', nav: '.dg-terms-nav', label: '.dg-terms-nav-label', sidebar: '.dg-terms-sidebar' },
  { key: 'cookie', input: '#dg-cookie-search', empty: 'dg-cookie-search-empty', nav: '.dg-cookie-nav', label: '.dg-cookie-nav-label', sidebar: '.dg-cookie-sidebar' },
  { key: 'privacy', input: '#dg-privacy-search', empty: 'dg-privacy-search-empty', nav: '.dg-privacy-nav', label: '.dg-privacy-nav-label', sidebar: '.dg-privacy-sidebar' },
  { key: 'a11y', input: '#dg-a11y-search', empty: 'dg-a11y-search-empty', nav: '.dg-accessibility-nav', label: '.dg-accessibility-nav-label', sidebar: '.dg-accessibility-sidebar' },
];
const VIEWPORTS = [390, 768, 1280];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const width of VIEWPORTS) {
    for (const pg of PAGES) {
      const file = 'file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/');
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      await page.goto(file, { waitUntil: 'load' });
      await page.fill(pg.input, 'zzzz-not-here');
      await page.waitForTimeout(400);

      const m = await page.evaluate((sel) => {
        const card = document.getElementById(sel.empty);
        const nav = document.querySelector(sel.nav);
        const label = document.querySelector(sel.label);
        const sidebar = document.querySelector(sel.sidebar);
        const box = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { w: Math.round(r.width), h: Math.round(r.height), display: cs.display, vis: cs.visibility };
        };
        return {
          cardVisible: !card.hidden,
          nav: box(nav),
          label: box(label),
          sidebar: box(sidebar),
          // Orphaned rule: the nav still paints its right border while empty.
          navBorderRight: nav ? getComputedStyle(nav).borderRightWidth : null,
          contentX: Math.round(document.querySelector('.dg-' + sel.key + '-content').getBoundingClientRect().left),
        };
      }, { ...pg, key: pg.key });

      const tag = `${pg.key}@${width}`;
      console.log(JSON.stringify({ tag, ...m }));
      await context.close();
    }
  }
  await browser.close();
})();
