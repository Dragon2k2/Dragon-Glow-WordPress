'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const OPTIONS = [
  { ls: '0.24em', line: '16px', gap: '4px' },
  { ls: '0.2em', line: '16px', gap: '4px' },
  { ls: '0.16em', line: '16px', gap: '4px' },
  { ls: '0.14em', line: '16px', gap: '4px' },
  { ls: '0.12em', line: '16px', gap: '4px' },
  { ls: '0.1em', line: '16px', gap: '4px' },
  { ls: '0.08em', line: '16px', gap: '4px' },
  { ls: '0.24em', line: '14px', gap: '4px' },
  { ls: '0.2em', line: '14px', gap: '4px' },
  { ls: '0.16em', line: '14px', gap: '4px' },
  { ls: '0.24em', line: '12px', gap: '4px' },
  { ls: '0.2em', line: '12px', gap: '4px' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/?auth=forgot-password', waitFor: '.dg-login__eyebrow-row' });
      for (const o of OPTIONS) {
        const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  .dg-login__eyebrow-row { gap: ${o.gap}; }
  .dg-login__eyebrow-row .dg-account-auth__eyebrow { letter-spacing: ${o.ls}; }
  .dg-login__eyebrow-line { width: ${o.line}; }
}` });
        const rows = [];
        for (const w of [305, 320]) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.waitForTimeout(25);
          const d = await page.evaluate(() => {
            const row = document.querySelector('.dg-login__eyebrow-row');
            const eb = row.querySelector('.dg-account-auth__eyebrow');
            const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
            const rr = row.getBoundingClientRect();
            const rg = document.createRange(); rg.selectNodeContents(eb);
            return {
              w: +rr.width.toFixed(1),
              L: +(rr.left - frame.left).toFixed(1),
              R: +(frame.right - rr.right).toFixed(1),
              lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
            };
          });
          rows.push(`${w}:w${d.w}/L${d.L}/R${d.R}/txt${d.lines}`);
        }
        console.log(`${lang.toUpperCase()} ls=${o.ls} line=${o.line} gap=${o.gap} |`, rows.join(' | '));
        await tag.evaluate(el => el.remove());
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();
