'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [320, 340, 360, 390, 414, 480, 560, 639, 640];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['en', 'de']) {
      const { page, done } = await openPage(browser, { lang, path: '/login/', waitFor: '.dg-account-field__row-label' });
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(40);
        const d = await page.evaluate(() => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          return [...document.querySelectorAll('.dg-login__panel-col .dg-account-field__row-label')].map(row => {
            const label = row.querySelector('label');
            const side = row.querySelector('.dg-account-field__hint, .dg-account-form__link');
            const lcs = getComputedStyle(label), scs = getComputedStyle(side);
            ctx.font = `${lcs.fontWeight} ${lcs.fontSize} ${lcs.fontFamily}`;
            const rawLabelW = ctx.measureText(label.textContent.trim()).width;
            ctx.font = `${scs.fontWeight} ${scs.fontSize} ${scs.fontFamily}`;
            const rawSideW = ctx.measureText(side.textContent.trim()).width;
            return {
              label: label.textContent.trim(),
              side: side.textContent.trim(),
              rowW: +row.getBoundingClientRect().width.toFixed(1),
              dir: getComputedStyle(row).flexDirection,
              labelFS: lcs.fontSize, labelLS: lcs.letterSpacing,
              sideFS: scs.fontSize, sideLS: scs.letterSpacing,
              rawLabelW: +rawLabelW.toFixed(1), rawSideW: +rawSideW.toFixed(1),
              needWith4Gap: +(rawLabelW + rawSideW + 4 + parseFloat(lcs.letterSpacing) * label.textContent.trim().length + parseFloat(scs.letterSpacing) * side.textContent.trim().length).toFixed(1),
              labelLines: [...new Set([...(() => { const r = document.createRange(); r.selectNodeContents(label); return [...r.getClientRects()]; })()].map(r => Math.round(r.top)))].length,
            };
          });
        });
        console.log(lang.toUpperCase(), w, JSON.stringify(d));
      }
      await done();
    }
  } finally {
    await browser.close();
  }
})();
