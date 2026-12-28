'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-account-field__row-label' });
    const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label {
    max-width: 100%;
    white-space: normal;
    font-size: clamp(12px, 3.4vw, 13px);
    letter-spacing: 0.02em;
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__hint,
  html:lang(de) .dg-login__panel-col .dg-account-form__link {
    align-self: flex-end;
    white-space: nowrap;
  }
}` });
    for (const w of [320, 360, 390, 430, 480, 639]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(30);
      const d = await page.evaluate(() => [...document.querySelectorAll('.dg-account-field__row-label')].map(r => {
        const l = r.querySelector('label'), s = r.querySelector('.dg-account-field__hint, .dg-account-form__link');
        const rr = r.getBoundingClientRect(), lr = l.getBoundingClientRect(), sr = s.getBoundingClientRect();
        const rg = document.createRange(); rg.selectNodeContents(l);
        return {
          label: l.textContent.trim(), side: s.textContent.trim(),
          rowW: Math.round(rr.width), labelLines: new Set([...rg.getClientRects()].map(x=>Math.round(x.top))).size,
          labelW: Math.round(lr.width), labelRightInside: Math.round(rr.right - lr.right),
          sideRightInside: Math.round(rr.right - sr.right),
          rowH: Math.round(rr.height),
          ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      }));
      console.log(w, JSON.stringify(d));
    }
    await tag.evaluate(el => el.remove());
    await done();
  } finally { await browser.close(); }
})();
