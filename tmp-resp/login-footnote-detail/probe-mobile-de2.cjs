'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/', waitFor: '.dg-login__frame' });
    const candidates = [
      { name: 'stack rows + badge 7.5/4px 4', stack: true, badgeFS: 7.5, badgePad: '4px 4px', labelFS: 'clamp(12px, 3.4vw, 13px)' },
      { name: 'stack rows + badge 8/4px 4', stack: true, badgeFS: 8, badgePad: '4px 4px', labelFS: 'clamp(12px, 3.4vw, 13px)' },
      { name: 'inline label 10 + badge 8', stack: false, badgeFS: 8, badgePad: '4px 4px', labelFS: '10px', sideFS: '10px' },
    ];
    for (const c of candidates) {
      const tag = await page.addStyleTag({ content: `
@media (max-width: 639px) {
  html:lang(de) .dg-login__eyebrow-row { gap: 4px; }
  html:lang(de) .dg-login__title { font-size: clamp(19px, 5.8vw, 26px); }
  html:lang(de) .dg-login__sub { font-size: clamp(8px, 2.2vw, 9.5px); }
  html:lang(de) .dg-login__member-badge {
    padding:${c.badgePad}; gap:4px; font-size:${c.badgeFS}px; letter-spacing:0.01em; white-space:nowrap;
  }
  html:lang(de) .dg-login__alt-access-text {
    font-size:clamp(9px, 2.2vw, 11px); letter-spacing:0.08em; gap:4px;
  }
  html:lang(de) .dg-login__alt-access-line { min-width:8px; }
  html:lang(de) .dg-login__alt-access-header { gap:6px; }
  ${c.stack ? `
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label {
    flex-direction: column; align-items: flex-start; gap: 2px;
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label {
    max-width:100%; white-space:normal; font-size:${c.labelFS}; letter-spacing:0.02em;
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__hint,
  html:lang(de) .dg-login__panel-col .dg-account-form__link {
    align-self:flex-end; white-space:nowrap;
  }` : `
  html:lang(de) .dg-login__panel-col .dg-account-field__row-label > label {
    font-size:${c.labelFS}; letter-spacing:0.02em;
  }
  html:lang(de) .dg-login__panel-col .dg-account-field__hint,
  html:lang(de) .dg-login__panel-col .dg-account-form__link { font-size:${c.sideFS}; }`}
}` });
      const rows = [];
      for (const w of [320, 360, 390, 430]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(30);
        rows.push(await page.evaluate(() => {
          const frame = document.querySelector('.dg-login__frame').getBoundingClientRect();
          const out = [];
          document.querySelectorAll('.dg-login__frame *').forEach(el => {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.right - frame.right > 0.5) out.push(typeof el.className==='string'?el.className:el.tagName);
          });
          return { out, ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        }));
      }
      await tag.evaluate(el => el.remove());
      console.log(c.name, JSON.stringify(rows));
    }
    await done();
  } finally { await browser.close(); }
})();
