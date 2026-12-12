/**
 * Minimal variant: only allow the rating row to wrap on mobile (`flex-wrap:
 * wrap` + a small row-gap). No `white-space: nowrap`, no font-size change.
 *
 * Rationale: once the label is allowed onto its own line it gets the full
 * content box (216px at 320px) and fits on ONE line by itself — German needs
 * 204px. If some future locale is longer than the box, the label wraps
 * gracefully to two lines instead of overflowing horizontally, so this
 * degrades safely where `nowrap` would clip.
 *
 * Usage: node tmp-resp/product-review-cta/probe-wrap-minimal.cjs
 */
const { chromium } = require('playwright');

const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const WIDTHS = [320, 360, 375, 390, 414, 480, 639, 767, 768, 1024];

const CSS = `
@media (max-width: 767px) {
  .dg-product-review-card .dg-stars {
    flex-wrap: wrap;
    row-gap: 0.25rem;
  }
}`;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    for (const slug of ['blushbloome-petal-blush']) {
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
      await page.addStyleTag({ content: CSS });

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
          const cardBox = card.getBoundingClientRect();
          const padR = parseFloat(cs.paddingRight);
          const contentW = cardBox.width - parseFloat(cs.paddingLeft) - padR;
          const labelBox = label.getBoundingClientRect();
          const starsBox = stars.getBoundingClientRect();

          return {
            lines: tops.size,
            labelW: Math.round(labelBox.width),
            contentW: Math.round(contentW),
            stacked: Math.round(labelBox.top) >= Math.round(starsBox.bottom) - 1,
            labelOver: Math.round((labelBox.right - (cardBox.right - padR)) * 10) / 10,
            docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            innerText: label.innerText.replace(/\s+/g, ' ').trim(),
          };
        });
        console.log(
          `  @${String(w).padEnd(4)} ${m.lines}L label ${m.labelW}/${m.contentW}px stacked=${String(m.stacked).padEnd(5)} ` +
            `labelOver ${m.labelOver} docOver ${m.docOver} "${m.innerText}"`
        );
      }
      await page.close();
    }
  }

  await browser.close();
})();
