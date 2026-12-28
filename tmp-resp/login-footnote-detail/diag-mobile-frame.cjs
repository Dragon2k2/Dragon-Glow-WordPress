'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-login__frame' });
      for (const w of [320, 390, 430]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(40);
        const d = await page.evaluate(() => {
          const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
          const out = [];
          document.querySelectorAll('.dg-login__frame *').forEach(el => {
            const r = el.getBoundingClientRect();
            const over = Math.round((r.right - frame.right)*10)/10;
            if (over > 0.5 && r.width > 0) {
              const txt = (el.textContent || '').trim().replace(/\s+/g,' ').slice(0, 50);
              out.push({ tag: el.tagName.toLowerCase(), cls: typeof el.className === 'string' ? el.className : '', over, txt });
            }
          });
          return { frameRight: frame.right, frameW: frame.width, out: out.slice(0, 15) };
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally { await browser.close(); }
})();
