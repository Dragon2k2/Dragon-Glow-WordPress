/**
 * Deep measurement of the trust badges row between 640 and 767px (DE) where
 * the headless view shot in the report was taken, plus what element is 25px
 * too wide at 640px (horizontal document overflow).
 *
 * Usage: node tmp-resp/trust-badges/measure-band.cjs
 */
const { chromium } = require('playwright');

const CB = Date.now();
const URL = `https://dragonglow.freehosting.dev/?dg_lang=de&cb=${CB}`;
const WIDTHS = [640, 660, 700, 740, 767];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 700, height: 1000 } });
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(600);

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(250);
    await page.locator('.dg-trust-badges').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);

    const d = await page.evaluate(() => {
      const inner = document.querySelector('.dg-trust-badges__inner');
      const items = [...inner.querySelectorAll('.dg-trust-badges__item')];
      const section = document.querySelector('.dg-trust-badges');
      const rows = [];
      for (const [i, item] of items.entries()) {
        const b = item.getBoundingClientRect();
        const icon = item.querySelector('.dg-trust-badges__icon');
        const text = item.querySelector('.dg-trust-badges__text');
        const title = item.querySelector('.dg-trust-badges__title');
        const desc = item.querySelector('.dg-trust-badges__desc');
        const tb = text.getBoundingClientRect();
        const ib = icon.getBoundingClientRect();
        const next = items[i + 1];
        const nx = next ? next.getBoundingClientRect().left : null;
        const glyph = (el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          const g = r.getBoundingClientRect();
          return { w: Math.round(g.width * 10) / 10, right: Math.round(g.right * 10) / 10 };
        };
        const tg = glyph(title);
        const dg = glyph(desc);
        rows.push({
          idx: i,
          itemW: Math.round(b.width * 10) / 10,
          itemH: Math.round(b.height * 10) / 10,
          itemLeft: Math.round(b.left * 10) / 10,
          itemRight: Math.round(b.right * 10) / 10,
          iconTextGap: Math.round((tb.left - ib.right) * 10) / 10,
          textW: Math.round(tb.width * 10) / 10,
          titleGlyph: tg.w,
          descGlyph: dg.w,
          titleOver: Math.round((tg.w - tb.width) * 10) / 10,
          descOver: Math.round((dg.w - tb.width) * 10) / 10,
          nextLeft: nx,
          titleCollides: nx !== null && tg.right > nx,
          whiteSpace: getComputedStyle(title).whiteSpace,
          font: getComputedStyle(title).fontSize + ' / ' + getComputedStyle(desc).fontSize,
        });
      }

      // who is wider than the viewport at 640?
      const vw = document.documentElement.clientWidth;
      const offenders = [];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.right > vw + 1 && r.width > 0) {
          offenders.push({
            tag: el.tagName.toLowerCase(),
            cls: (el.className || '').toString().slice(0, 60),
            right: Math.round(r.right * 10) / 10,
            w: Math.round(r.width * 10) / 10,
          });
        }
      }

      return {
        innerW: Math.round(inner.getBoundingClientRect().width * 10) / 10,
        cols: getComputedStyle(inner).gridTemplateColumns,
        gap: getComputedStyle(inner).columnGap + ' / ' + getComputedStyle(inner).rowGap,
        sectionPad: getComputedStyle(section).paddingLeft + ' ' + getComputedStyle(section).paddingRight,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        offenders: offenders.slice(0, 8),
        rows,
      };
    });

    console.log(`\n=== DE @${w} inner ${d.innerW} cols "${d.cols}" gap ${d.gap} overflow ${d.docOverflow} ===`);
    for (const r of d.rows) {
      console.log(
        `  #${r.idx} box ${r.itemW}x${r.itemH} @${r.itemLeft}..${r.itemRight} | icon→text ${r.iconTextGap}` +
          ` | text ${r.textW} | glyph t ${r.titleGlyph} d ${r.descGlyph} | over t ${r.titleOver} d ${r.descOver}` +
          ` | next ${r.nextLeft} collide ${r.titleCollides} | ${r.font}`
      );
    }
    if (d.offenders.length) console.log('  offenders:', d.offenders);
  }

  await browser.close();
})();
