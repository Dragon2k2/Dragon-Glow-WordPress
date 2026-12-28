'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__frame' });
    const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__eyebrow-row { gap: 4px; }
  html:lang(de) .dg-login__title { font-size: clamp(19px, 5.8vw, 26px); }
  html:lang(de) .dg-login__sub { font-size: clamp(8px, 2.2vw, 9.5px); }
  html:lang(de) .dg-login__member-badge {
    padding: 4px 6px 4px 6px; gap: 4px;
    font-size: 8px; letter-spacing: 0.01em; white-space: nowrap;
  }
  html:lang(de) .dg-login__alt-access-text {
    font-size: clamp(9px, 2.2vw, 11px); letter-spacing: 0.08em; gap: 4px;
  }
  html:lang(de) .dg-login__alt-access-line { min-width: 8px; }
  html:lang(de) .dg-login__alt-access-header { gap: 6px; }
}` });
    for (const w of [320, 360, 390, 430, 480, 639]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(40);
      const d = await page.evaluate(() => {
        const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
        const out = [];
        document.querySelectorAll('.dg-login__frame *').forEach(el => {
          const r = el.getBoundingClientRect();
          const over = Math.round((r.right - frame.right)*10)/10;
          if (over > 0.5 && r.width > 0) out.push({ cls: typeof el.className==='string'?el.className:'', over, txt:(el.textContent||'').trim().replace(/\s+/g,' ').slice(0,35) });
        });
        const title = document.querySelector('.dg-login__title');
        return { ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth, out: out.slice(0,10), titleFS: getComputedStyle(title).fontSize, titleLines: Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)) };
      });
      console.log(w, JSON.stringify(d));
    }
    await tag.evaluate(el => el.remove());
    await done();
  } finally { await browser.close(); }
})();
