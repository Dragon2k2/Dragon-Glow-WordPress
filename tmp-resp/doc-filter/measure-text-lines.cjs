const { chromium } = require('playwright');
const path = require('path');
const PAGES = [
  ['terms', '#dg-terms-search', 'dg-terms-search-empty'],
  ['cookie', '#dg-cookie-search', 'dg-cookie-search-empty'],
  ['privacy', '#dg-privacy-search', 'dg-privacy-search-empty'],
  ['a11y', '#dg-a11y-search', 'dg-a11y-search-empty'],
];
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  for (const w of [320, 390]) {
    for (const [k, input, id] of PAGES) {
      const c = await b.newContext({ viewport: { width: w, height: 900 } });
      const p = await c.newPage();
      await p.goto('file:///' + path.join(__dirname, `page-${k}.html`).replace(/\\/g, '/'));
      await p.fill(input, 'zzzz-not-here');
      await p.waitForTimeout(350);
      const r = await p.evaluate((id) => {
        const card = document.getElementById(id);
        const t = card.querySelector('.dg-search-empty__text');
        const rg = document.createRange(); rg.selectNodeContents(t);
        const tops = new Set(Array.from(rg.getClientRects()).filter(x => x.height > 0).map(x => Math.round(x.top)));
        return { textLines: tops.size, cardH: Math.round(card.getBoundingClientRect().height),
                 oldCarH: null, txt: Math.round(t.getBoundingClientRect().height) };
      }, id);
      console.log(`${k}@${w}`, JSON.stringify(r));
      await c.close();
    }
  }
  await b.close();
})();
