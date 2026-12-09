// Layout check for the per-page empty-state card: label must stay on one line
// at every breakpoint, card must fit the measure, and nothing may overflow.
const { chromium } = require('playwright');
const path = require('path');

const dir = __dirname;
const PAGES = [
  { key: 'terms', input: '#dg-terms-search', empty: 'dg-terms-search-empty' },
  { key: 'cookie', input: '#dg-cookie-search', empty: 'dg-cookie-search-empty' },
  { key: 'privacy', input: '#dg-privacy-search', empty: 'dg-privacy-search-empty' },
  { key: 'a11y', input: '#dg-a11y-search', empty: 'dg-a11y-search-empty' },
];
const VIEWPORTS = [320, 390, 640, 768, 1024, 1280, 1440];

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === undefined ? '' : '  →  ' + JSON.stringify(detail)}`);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  for (const width of VIEWPORTS) {
    for (const pg of PAGES) {
      const file = 'file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/');
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(file, { waitUntil: 'load' });
      await page.fill(pg.input, 'zzzz-not-here');
      await page.waitForTimeout(400);

      const m = await page.evaluate((id) => {
        const card = document.getElementById(id);
        const text = card.querySelector('.dg-search-empty__text');
        const action = card.querySelector('.dg-search-empty__action');
        const cs = getComputedStyle(card);
        const lineCount = (el) => {
          // Count real text line boxes, not box height: the action is a padded
          // flex button with min-height, so height/line-height is meaningless.
          const range = document.createRange();
          range.selectNodeContents(el);
          const rects = Array.from(range.getClientRects()).filter((r) => r.height > 0);
          const tops = new Set(rects.map((r) => Math.round(r.top)));
          return tops.size || 1;
        };
        const cr = card.getBoundingClientRect();
        return {
          hidden: card.hidden,
          display: cs.display,
          cardW: Math.round(cr.width),
          textLines: lineCount(text),
          actionLines: lineCount(action),
          actionH: Math.round(action.getBoundingClientRect().height),
          actionW: Math.round(action.getBoundingClientRect().width),
          cardBottom: Math.round(cr.bottom),
          docW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
          textOverflow: text.scrollWidth > text.clientWidth + 1,
        };
      }, pg.empty);

      const tag = `${pg.key}@${width}`;
      check(`${tag} card visible`, m.hidden === false && m.display !== 'none', m.display);
      check(`${tag} card inside viewport`, m.cardW <= width, [m.cardW, width]);
      check(`${tag} label one line`, m.actionLines === 1, m.actionLines);
      check(`${tag} label no clip`, !m.textOverflow && m.actionW <= m.cardW, [m.actionW, m.cardW]);
      check(`${tag} tap target ≥44`, m.actionH >= 44, m.actionH);
      check(`${tag} no horizontal overflow`, m.docW <= m.innerW + 1, [m.docW, m.innerW]);
      check(`${tag} no pageerror`, errors.length === 0, errors[0]);

      await context.close();
    }
  }
  await browser.close();
  console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})();
