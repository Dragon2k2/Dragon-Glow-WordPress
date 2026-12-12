/**
 * Which mobile-only combination actually fits "(9.4M verified reviews)" and
 * "(9,4M verifizierte Bewertungen)" on ONE line?
 *
 * The row is: [stars] [gap] [count label], centred inside the card's content
 * box. Measured budget at 320px is 216px while the row needs 245.9px (en) and
 * 304.1px (de). This probe applies each candidate combination to the LIVE card
 * and reports the real line count, so we only ship a combination that works.
 *
 * Usage: node tmp-resp/product-review-cta/probe-fit.cjs
 */
const { chromium } = require('playwright');

const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const SLUG = 'blushbloome-petal-blush';
const WIDTHS = [320, 360, 375, 390, 414, 480, 639];

// Each candidate is mobile-only CSS applied to the rating row.
const COMBOS = [
  {
    id: 'A-12px-no-shrink',
    css: `.dg-product-review-card .dg-stars { flex-wrap: nowrap; column-gap: 8px; }
          .dg-product-review-card .dg-stars > span:last-child { white-space: nowrap; font-size: 12px; line-height: 1.3; }
          .dg-product-review-card .dg-stars .material-symbols-outlined { font-size: 13px; }`,
  },
  {
    id: 'B-12px-tighter-padding',
    css: `.dg-product-review-card { padding: 1.25rem; }
          .dg-product-review-card .dg-stars { flex-wrap: nowrap; column-gap: 6px; }
          .dg-product-review-card .dg-stars > span:last-child { white-space: nowrap; font-size: 12px; line-height: 1.3; }
          .dg-product-review-card .dg-stars .material-symbols-outlined { font-size: 13px; }`,
  },
  {
    id: 'C-13px-tighter-padding',
    css: `.dg-product-review-card { padding: 1.25rem; }
          .dg-product-review-card .dg-stars { flex-wrap: nowrap; column-gap: 8px; }
          .dg-product-review-card .dg-stars > span:last-child { white-space: nowrap; font-size: 13px; line-height: 1.3; }
          .dg-product-review-card .dg-stars .material-symbols-outlined { font-size: 13px; }`,
  },
  {
    id: 'D-12px-stack-stars',
    css: `.dg-product-review-card { padding: 1.25rem; }
          .dg-product-review-card .dg-stars { flex-wrap: nowrap; column-gap: 6px; }
          .dg-product-review-card .dg-stars > span:last-child { white-space: nowrap; font-size: 12px; line-height: 1.3; }
          .dg-product-review-card .dg-stars .material-symbols-outlined { font-size: 12px; }`,
  },
];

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
    for (const combo of COMBOS) {
      const handle = await page.addStyleTag({ content: '@media (max-width: 767px) {' + combo.css + '}' });
      const row = [];
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 1200 });
        await page.waitForTimeout(110);
        const m = await page.evaluate(() => {
          const card = document.querySelector('#tab-reviews .dg-product-review-card');
          const starsRow = card.querySelector('.dg-stars');
          const label = starsRow.querySelector(':scope > span:last-child');
          const stars = starsRow.querySelector(':scope > span.flex');
          const range = document.createRange();
          range.selectNodeContents(label);
          const tops = new Set();
          for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.top));
          const cs = getComputedStyle(card);
          const contentW =
            card.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          const used = stars.getBoundingClientRect().width + parseFloat(getComputedStyle(starsRow).columnGap) +
            label.getBoundingClientRect().width;
          return {
            lines: tops.size,
            need: Math.round((used - contentW) * 10) / 10,
            contentW: Math.round(contentW),
            used: Math.round(used * 10) / 10,
            font: getComputedStyle(label).fontSize,
          };
        });
        row.push(`${w}:${m.lines}L${m.need > 0 ? '(+' + m.need + ')' : ''}`);
      }
      console.log(`  ${combo.id.padEnd(24)} ${row.join('  ')}`);
      await handle.evaluate((el) => el.remove());
    }

    await page.close();
  }

  await browser.close();
})();
