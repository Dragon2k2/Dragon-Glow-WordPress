/**
 * Measure the trust badges row on the live home page at tablet widths, German.
 *
 * Reports per item: box width, overflow of the text block past its own box,
 * horizontal collision with the neighbouring item, and whether any title /
 * description is clipped by the viewport or by the grid.
 *
 * Usage: node tmp-resp/trust-badges/measure-tablet.cjs [tag]
 */
const { chromium } = require('playwright');

const CB = Date.now();
const TAGS = {
  de: `https://dragonglow.freehosting.dev/?dg_lang=de&cb=${CB}`,
  en: `https://dragonglow.freehosting.dev/?cb=${CB}`,
};
const TAG = process.argv[2] || 'de';
const WIDTHS = [768, 800, 834, 900, 960, 1000, 1023];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 768, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(TAGS[TAG], { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(800);

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(250);
    await page.locator('.dg-trust-badges').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);

    const data = await page.evaluate(() => {
      const inner = document.querySelector('.dg-trust-badges__inner');
      const items = Array.from(inner.querySelectorAll('.dg-trust-badges__item'));
      const innerBox = inner.getBoundingClientRect();
      const rows = [];
      for (const [i, item] of items.entries()) {
        const b = item.getBoundingClientRect();
        const icon = item.querySelector('.dg-trust-badges__icon');
        const text = item.querySelector('.dg-trust-badges__text');
        const title = item.querySelector('.dg-trust-badges__title');
        const desc = item.querySelector('.dg-trust-badges__desc');
        const ib = icon.getBoundingClientRect();
        const tb = text.getBoundingClientRect();
        const next = items[i + 1];
        const nx = next ? next.getBoundingClientRect().left : null;
        const titleBox = title.getBoundingClientRect();
        const descBox = desc.getBoundingClientRect();
        rows.push({
          idx: i,
          itemW: Math.round(b.width * 10) / 10,
          iconW: Math.round(ib.width * 10) / 10,
          textW: Math.round(tb.width * 10) / 10,
          titleW: Math.round(titleBox.width * 10) / 10,
          descW: Math.round(descBox.width * 10) / 10,
          // overflow of text content past the text box (scrollWidth > clientWidth)
          titleOverflow: Math.round((title.scrollWidth - title.clientWidth) * 10) / 10,
          descOverflow: Math.round((desc.scrollWidth - desc.clientWidth) * 10) / 10,
          // does the rendered text reach into the next item's box?
          titleRight: Math.round(titleBox.right * 10) / 10,
          nextLeft: nx === null ? null : Math.round(nx * 10) / 10,
          collide: nx === null ? false : titleBox.right > nx || descBox.right > nx,
          // rendered title/desc glyph bounding via Range (nowrap overflow shows up here)
          titleGlyphW: (() => {
            const r = document.createRange();
            r.selectNodeContents(title);
            return Math.round(r.getBoundingClientRect().width * 10) / 10;
          })(),
          descGlyphW: (() => {
            const r = document.createRange();
            r.selectNodeContents(desc);
            return Math.round(r.getBoundingClientRect().width * 10) / 10;
          })(),
          iconTextGap: Math.round((tb.left - ib.right) * 10) / 10,
          whiteSpace: getComputedStyle(title).whiteSpace,
          titleFont: getComputedStyle(title).fontSize,
          descFont: getComputedStyle(desc).fontSize,
        });
      }
      return {
        innerW: Math.round(innerBox.width * 10) / 10,
        cols: getComputedStyle(inner).gridTemplateColumns,
        colGap: getComputedStyle(inner).columnGap,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        rows,
      };
    });

    const bad = data.rows.filter((r) => r.collide || r.titleOverflow > 0.5 || r.descOverflow > 0.5);
    console.log(`\n=== ${TAG} @${w} — inner ${data.innerW}px, cols ${data.cols}, gap ${data.colGap}, docOverflow ${data.docOverflow} ===`);
    for (const r of data.rows) {
      console.log(
        `  #${r.idx} item ${r.itemW} | icon ${r.iconW} | text ${r.textW} | glyph title ${r.titleGlyphW} desc ${r.descGlyphW}` +
          ` | overflow t ${r.titleOverflow} d ${r.descOverflow} | collide ${r.collide}` +
          ` | ws ${r.whiteSpace} | font ${r.titleFont}/${r.descFont}`
      );
    }
    console.log(`  COLLISIONS/OVERFLOW: ${bad.length}`);
  }

  console.log('\npageerrors:', errors.length ? errors : 'none');
  await browser.close();
})();
