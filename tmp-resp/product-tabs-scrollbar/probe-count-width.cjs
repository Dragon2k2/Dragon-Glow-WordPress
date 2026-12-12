/**
 * Width budget for the review count at the narrowest widths.
 *
 * Splits the German/English tab label into "word" + "(count)" and reports the
 * width of each part, so a mobile format can be chosen that fits inside the
 * 280px content box WITHOUT changing the 32px gap between tabs.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-count-width.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/browluxe-define-brow-mascara/';
const CB = Date.now();
const WIDTHS = [320, 360, 390];

const VARIANTS = {
  en: [
    { id: 'word+fullcount', word: 'Reviews', count: ' (2,431,908)' },
    { id: 'word+2.4M', word: 'Reviews', count: ' (2.4M)' },
    { id: 'word+2.4M@0.85', word: 'Reviews', count: ' (2.4M)', countScale: 0.85 },
  ],
  de: [
    { id: 'word+fullcount', word: 'Bewertungen', count: ' (2.431.908)' },
    { id: 'word+2,4M', word: 'Bewertungen', count: ' (2,4M)' },
    { id: 'word+2,4M@0.9', word: 'Bewertungen', count: ' (2,4M)', countScale: 0.9 },
    { id: 'word+2,4M@0.85', word: 'Bewertungen', count: ' (2,4M)', countScale: 0.85 },
    { id: 'word+2,4Mio', word: 'Bewertungen', count: ' (2,4 Mio.)', countScale: 0.85 },
  ],
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    const page = await ctx.newPage();
    await page.goto(`${BASE}?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    console.log(`\n===== ${lang.toUpperCase()} =====`);

    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(120);

      const base = await page.evaluate(() => {
        const nav = document.querySelector('#product-tabs nav[role="tablist"]');
        const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
        const first = tabs[0];
        return {
          content: nav.clientWidth,
          firstW: Math.round(first.getBoundingClientRect().width * 10) / 10,
          firstLabel: first.textContent.trim(),
          gap: parseFloat(getComputedStyle(nav).columnGap),
          font: getComputedStyle(tabs[0]).fontSize,
          tabHTML: tabs[tabs.length - 1].innerHTML.trim().slice(0, 60),
        };
      });
      console.log(
        `${lang}@${w}: content ${base.content}, "${base.firstLabel}" ${base.firstW}px, gap ${base.gap}, font ${base.font}`
      );

      for (const v of VARIANTS[lang]) {
        const r = await page.evaluate((v) => {
          const nav = document.querySelector('#product-tabs nav[role="tablist"]');
          const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
          const last = tabs[tabs.length - 1];
          const prev = last.innerHTML;
          const scale = v.countScale || 1;
          last.innerHTML = `${v.word}<span class="dg-test-count"${
            scale !== 1 ? ` style="font-size:${(scale * 100).toFixed(0)}%"` : ''
          }>${v.count}</span>`;
          const labelW = Math.round(last.getBoundingClientRect().width * 10) / 10;
          const countEl = last.querySelector('.dg-test-count');
          const countW = Math.round(countEl.getBoundingClientRect().width * 10) / 10;
          const res = {
            labelW,
            countW,
            fits: nav.clientWidth - tabs[0].getBoundingClientRect().width - labelW - parseFloat(getComputedStyle(nav).columnGap),
          };
          last.innerHTML = prev;
          return res;
        }, v);
        console.log(
          `  ${v.id}: label ${r.labelW}px (count ${r.countW}px) => slack after word+gap = ${Math.round(r.fits * 10) / 10}px ${
            r.fits >= 0 ? 'FITS' : 'OVERFLOWS'
          }`
        );
      }
    }
    await page.close();
  }

  await browser.close();
})();
