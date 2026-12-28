'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [305, 320, 340, 360, 390, 414, 430, 480, 560, 639, 640, 768, 1024, 1279, 1280];

async function reachCheckEmail(browser, lang) {
  const { page, done } = await openPage(browser, { lang, path: '/login/?auth=forgot-password', waitFor: 'input[name="user_login"]' });
  await page.fill('input[name="user_login"]', 'test@example.com');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }),
    page.click('button.dg-login__submit'),
  ]);
  await page.waitForSelector('.dg-recovery__resend-button');
  return { page, done };
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await reachCheckEmail(browser, lang);
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.addStyleTag({ content: '.dg-login__submit { transition: none !important; }' });
        await page.waitForTimeout(35);
        const d = await page.evaluate(() => {
          const btn = document.querySelector('.dg-recovery__resend-button');
          const form = btn.closest('form');
          const txt = btn.querySelector('[data-dg-loading-text]');
          const ico = btn.querySelector('.material-symbols-outlined');
          const br = btn.getBoundingClientRect(), tr = txt.getBoundingClientRect(), ir = ico.getBoundingClientRect();
          const cs = getComputedStyle(btn);
          return {
            text: txt.textContent.trim(),
            btn: `${br.width.toFixed(1)}x${br.height.toFixed(1)}`,
            formH: +form.getBoundingClientRect().height.toFixed(1),
            dir: cs.flexDirection, fs: cs.fontSize, ls: cs.letterSpacing,
            h: cs.height, minH: cs.minHeight, pad: cs.padding, align: cs.alignItems,
            txtW: +tr.width.toFixed(1), txtH: +tr.height.toFixed(1),
            gap: +(tr.left - ir.right).toFixed(1),
            docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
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
