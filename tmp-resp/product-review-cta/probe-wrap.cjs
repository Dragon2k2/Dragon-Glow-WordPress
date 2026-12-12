/**
 * Option 2: let the rating row WRAP on mobile so the count drops onto its own
 * line below the stars. The count then owns the full content box (216px at
 * 320px), which is enough for both locales at the stock 14px — no font
 * shrinking, no copy change.
 *
 * Measures, per width and locale:
 *   - how many lines the count span itself occupies (must be 1)
 *   - whether the row overflows the card
 *   - where the stars and the count sit vertically (stacked vs side by side)
 *
 * Usage: node tmp-resp/product-review-cta/probe-wrap.cjs
 */
const { chromium } = require('playwright');

const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const WIDTHS = [320, 360, 375, 390, 414, 480, 639, 767, 768, 1024];

const MOBILE_CSS = `
@media (max-width: 767px) {
  .dg-product-review-card .dg-stars {
    flex-wrap: wrap;
    row-gap: 0.375rem;
  }
  .dg-product-review-card .dg-stars > span:last-child {
    white-space: nowrap;
  }
}`;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    for (const slug of ['blushbloome-petal-blush', 'browluxe-define-brow-mascara']) {
      const page = await ctx.newPage();
      await page.goto(`${HOST}/product/${slug}/?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
        waitUntil: 'domcontentloaded',
        timeout: 90000,
      });
      await page.waitForSelector('#tab-reviews .dg-product-review-card', { state: 'attached', timeout: 90000 });
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.evaluate(() => {
        document.querySelectorAll('#product-tabs .dg-tab-pane').forEach((p) => p.classList.add('hidden'));
        document.getElementById('tab-reviews').classList.remove('hidden');
      });
      await page.addStyleTag({ content: MOBILE_CSS });

      console.log(`\n=== ${lang} / ${slug} ===`);
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 1200 });
        await page.waitForTimeout(120);
        const m = await page.evaluate(() => {
          const card = document.querySelector('#tab-reviews .dg-product-review-card');
          const row = card.querySelector('.dg-stars');
          const label = row.querySelector(':scope > span:last-child');
          const stars = row.querySelector(':scope > span.flex');

          const range = document.createRange();
          range.selectNodeContents(label);
          const tops = new Set();
          for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.top));

          const cs = getComputedStyle(card);
          const contentW =
            card.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
          const labelBox = label.getBoundingClientRect();
          const starsBox = stars.getBoundingClientRect();
          const cardBox = card.getBoundingClientRect();

          return {
            lines: tops.size,
            labelW: Math.round(labelBox.width),
            contentW: Math.round(contentW),
            stacked: Math.round(labelBox.top) >= Math.round(starsBox.bottom) - 1,
            labelOverflow: Math.round((labelBox.right - (cardBox.right - parseFloat(cs.paddingRight))) * 10) / 10,
            rowOverflow: row.scrollWidth - row.clientWidth,
            innerText: label.innerText.replace(/\s+/g, ' ').trim(),
            font: getComputedStyle(label).fontSize,
          };
        });
        console.log(
          `  @${String(w).padEnd(4)} ${m.lines}L label ${m.labelW}/${m.contentW}px stacked=${m.stacked} ` +
            `over ${m.rowOverflow} labelOver ${m.labelOverflow} @${m.font} "${m.innerText}"`
        );
      }
      await page.close();
    }
  }

  await browser.close();
})();
