/**
 * Measure the review summary card's rating row at mobile widths.
 *
 * The screenshot shows "(9.4M verified reviews)" breaking onto two lines inside
 * the stars row. Before writing CSS, measure the actual budget:
 *   - card content box width
 *   - stars block width (5 Material Symbols at their rendered size)
 *   - count text width nowrap at the current 14px (text-sm)
 *   - the row's gap
 * and compute how much a one-line layout would need to save.
 *
 * Usage: node tmp-resp/product-review-cta/probe-rating-row.cjs
 */
const { chromium } = require('playwright');

const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const SLUGS = ['blushbloome-petal-blush', 'browluxe-define-brow-mascara'];
const WIDTHS = [320, 360, 375, 390, 414, 480, 639];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    for (const slug of SLUGS) {
      const page = await ctx.newPage();
      await page.goto(`${HOST}/product/${slug}/?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
        waitUntil: 'domcontentloaded',
        timeout: 90000,
      });
      await page.waitForSelector('#tab-reviews .dg-product-review-card', { state: 'attached', timeout: 90000 });
      await page.evaluate(() => document.fonts && document.fonts.ready);
      // The reviews pane is hidden until its tab is clicked; force it visible so
      // layout is real (display: none gives zero rects).
      await page.evaluate(() => {
        document.querySelectorAll('#product-tabs .dg-tab-pane').forEach((p) => p.classList.add('hidden'));
        document.getElementById('tab-reviews').classList.remove('hidden');
      });

      console.log(`\n=== ${lang} / ${slug} ===`);
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 1200 });
        await page.waitForTimeout(140);

        const m = await page.evaluate(() => {
          const card = document.querySelector('#tab-reviews .dg-product-review-card');
          const row = card.querySelector('.dg-stars');
          const stars = row.querySelector(':scope > span.flex');
          const label = row.querySelector(':scope > span:last-child');
          const count = label.querySelector('.dg-count');

          const cs = getComputedStyle(card);
          const rowCs = getComputedStyle(row);
          const labelCs = getComputedStyle(label);

          const cardBox = card.getBoundingClientRect();
          const contentW =
            cardBox.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);

          // Width the label would occupy on ONE line.
          const probe = label.cloneNode(true);
          probe.style.whiteSpace = 'nowrap';
          probe.style.position = 'absolute';
          probe.style.visibility = 'hidden';
          row.appendChild(probe);
          const labelNowrapW = probe.getBoundingClientRect().width;
          probe.remove();

          const starsW = stars ? stars.getBoundingClientRect().width : 0;
          const gap = parseFloat(rowCs.columnGap) || 0;

          return {
            cardW: Math.round(cardBox.width),
            contentW: Math.round(contentW),
            starsW: Math.round(starsW * 10) / 10,
            labelW: Math.round(label.getBoundingClientRect().width * 10) / 10,
            labelNowrapW: Math.round(labelNowrapW * 10) / 10,
            gap,
            wrap: getComputedStyle(row).flexWrap,
            rowScrollW: row.scrollWidth,
            rowClientW: row.clientWidth,
            labelFont: labelCs.fontSize,
            labelLines: (() => {
              const r = document.createRange();
              r.selectNodeContents(label);
              const tops = new Set();
              for (const rect of r.getClientRects()) if (rect.width > 1) tops.add(Math.round(rect.top));
              return tops.size;
            })(),
            need: Math.round((starsW + gap + labelNowrapW - contentW) * 10) / 10,
            innerText: label.innerText.replace(/\s+/g, ' ').trim(),
          };
        });

        console.log(
          `  @${w}: card ${m.cardW} content ${m.contentW} | stars ${m.starsW} + gap ${m.gap} + label ${m.labelW} (nowrap ${m.labelNowrapW}) ` +
            `=> need ${m.need}px | lines ${m.labelLines} | row ${m.rowClientW}/${m.rowScrollW} wrap ${m.wrap} | "${m.innerText}" @${m.labelFont}`
        );
      }
      await page.close();
    }
  }

  await browser.close();
})();
