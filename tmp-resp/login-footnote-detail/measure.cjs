'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [1023, 1024, 1100, 1152, 1200, 1279, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__footnote' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(60);
        const d = await page.evaluate(() => {
          const el = document.querySelector('.dg-login__footnote');
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const items = [...el.querySelectorAll('.dg-login__footnote-item')].map(i => {
            const ir = i.getBoundingClientRect();
            const s = getComputedStyle(i.querySelector('span:last-child'));
            return { text: i.textContent.trim(), left: Math.round(ir.left * 10) / 10, right: Math.round(ir.right * 10) / 10, top: Math.round(ir.top * 10) / 10, fs: s.fontSize };
          });
          const dot = el.querySelector('.dg-login__dot');
          const dr = dot.getBoundingClientRect();
          const ds = getComputedStyle(dot);
          const ritual = document.querySelector('.dg-login__ritual');
          const rr = ritual ? ritual.getBoundingClientRect() : null;
          const quote = document.querySelector('.dg-login__quote');
          const qr = quote ? quote.getBoundingClientRect() : null;
          return {
            box: { left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10, top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10, h: Math.round(r.height * 10) / 10 },
            cs: { marginTop: cs.marginTop, paddingTop: cs.paddingTop, alignItems: cs.alignItems, justifyContent: cs.justifyContent, gap: cs.gap, minHeight: cs.minHeight },
            dot: { left: Math.round(dr.left * 10) / 10, top: Math.round(dr.top * 10) / 10, alignSelf: ds.alignSelf, display: ds.display },
            items,
            ritualTop: rr ? Math.round(rr.top * 10) / 10 : null,
            quoteTop: qr ? Math.round(qr.top * 10) / 10 : null,
            panelRect: (() => { const p = document.querySelector('.dg-login__panel-col'); const pr = p.getBoundingClientRect(); return [Math.round(pr.left), Math.round(pr.right), Math.round(pr.bottom)]; })(),
          };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();
