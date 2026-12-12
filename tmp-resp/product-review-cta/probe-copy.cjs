/**
 * What does the ONE-LINE requirement actually cost at 320px, and how do we pay
 * for it without clipping?
 *
 * At 320px the card content box is 216px. The row is [stars 88px][gap][label],
 * so the label has ~120px of budget. German at 14px is 204px — the shortfall is
 * too large for a font-size tweak alone. This probe measures:
 *   A. label font-size needed to fit, copy unchanged
 *   B. copy variants at a few font sizes
 *   C. card padding reductions (they buy horizontal room for free)
 *
 * Usage: node tmp-resp/product-review-cta/probe-copy.cjs
 */
const { chromium } = require('playwright');

const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const SLUG = 'blushbloome-petal-blush';
const WIDTHS = [320, 360, 375, 390, 414];

const COPY = {
  en: ['(9.4M verified reviews)', '(9.4M reviews)', '(9.4M)'],
  de: ['(9,4M verifizierte Bewertungen)', '(9,4M Bewertungen)', '(9,4M)'],
};
const SIZES = [14, 13, 12.5, 12, 11.5, 11];
const PADDINGS = ['2rem', '1.5rem', '1.25rem'];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    const page = await ctx.newPage();
    await page.goto(`${HOST}/product/${SLUG}/?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
    await page.waitForSelector('#tab-reviews .dg-product-review-card', { state: 'attached', timeout: 90000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.evaluate(() => {
      document.querySelectorAll('#product-tabs .dg-tab-pane').forEach((p) => p.classList.add('hidden'));
      document.getElementById('tab-reviews').classList.remove('hidden');
    });

    console.log(`\n===== ${lang.toUpperCase()} =====`);
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 1200 });
      await page.waitForTimeout(120);

      for (const pad of PADDINGS) {
        const out = await page.evaluate(
          ({ pad, copyList, sizes }) => {
            const card = document.querySelector('#tab-reviews .dg-product-review-card');
            const row = card.querySelector('.dg-stars');
            const label = row.querySelector(':scope > span:last-child');
            const stars = row.querySelector(':scope > span.flex');

            const prevPad = card.style.padding;
            card.style.padding = pad;
            const cs = getComputedStyle(card);
            const contentW =
              card.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);

            const starsW = stars.getBoundingClientRect().width;
            const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
            const budget = Math.round((contentW - starsW - gap) * 10) / 10;

            const prevHTML = label.innerHTML;
            const prevStyle = label.getAttribute('style') || '';
            const results = [];

            for (const text of copyList) {
              label.textContent = text;
              let best = null;
              for (const size of sizes) {
                label.style.whiteSpace = 'nowrap';
                label.style.fontSize = size + 'px';
                const lw = label.getBoundingClientRect().width;
                if (lw <= budget + 0.5) {
                  best = `${size}px (${Math.round(lw)}px)`;
                  break;
                }
                best = null;
              }
              results.push(`${text} -> ${best || 'NONE'}`);
            }

            label.innerHTML = prevHTML;
            label.setAttribute('style', prevStyle);
            card.style.padding = prevPad;
            return { contentW: Math.round(contentW), budget, starsW: Math.round(starsW), results };
          },
          { pad, copyList: COPY[lang], sizes: SIZES }
        );
        console.log(`  @${w} pad ${pad.padEnd(7)} content ${out.contentW} - stars ${out.starsW} - gap => label budget ${out.budget}px`);
        out.results.forEach((r) => console.log(`       ${r}`));
      }
    }

    await page.close();
  }

  await browser.close();
})();
