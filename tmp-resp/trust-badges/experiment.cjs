/**
 * Experiment: try a German-only, tablet-only size-down for the trust badges and
 * measure whether the items stop touching / overflowing. CSS is injected, the
 * source files are untouched.
 *
 * Usage: node tmp-resp/trust-badges/experiment.cjs
 */
const { chromium } = require('playwright');

const CB = Date.now();
const URL = `https://dragonglow.freehosting.dev/?dg_lang=de&cb=${CB}`;
const WIDTHS = [768, 800, 834, 900, 933, 960, 1000, 1023];

const CANDIDATE = `
@media (min-width: 768px) and (max-width: 1023px) {
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__item { gap: 6px; }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__icon { font-size: 20px; }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__text { line-height: 1.3; }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__title,
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__desc {
    white-space: normal;
    overflow-wrap: break-word;
    line-height: inherit;
  }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__title {
    font-size: clamp(0.75rem, 1.5vw, 0.875rem);
  }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__desc {
    font-size: clamp(0.625rem, 1.25vw, 0.8125rem);
  }
}
`;

async function collect(page) {
  return page.evaluate(() => {
    const inner = document.querySelector('.dg-trust-badges__inner');
    const items = [...inner.querySelectorAll('.dg-trust-badges__item')];
    const rows = [];
    for (const [i, item] of items.entries()) {
      const b = item.getBoundingClientRect();
      const text = item.querySelector('.dg-trust-badges__text');
      const title = item.querySelector('.dg-trust-badges__title');
      const desc = item.querySelector('.dg-trust-badges__desc');
      const tb = text.getBoundingClientRect();
      const next = items[i + 1];
      const nb = next ? next.getBoundingClientRect() : null;
      // rightmost painted glyph edge of title/desc, per line (want widest line)
      const glyphRight = (el) => {
        const rects = [...document.createRange().getClientRects()];
        return 0;
      };
      const widest = (el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        const rects = [...r.getClientRects()];
        return rects.length ? Math.max(...rects.map((x) => x.right)) : 0;
      };
      const lines = (el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
      };
      rows.push({
        i,
        itemW: Math.round(b.width * 10) / 10,
        itemH: Math.round(b.height * 10) / 10,
        textW: Math.round(tb.width * 10) / 10,
        textOverflow: Math.round((text.scrollWidth - text.clientWidth) * 10) / 10,
        titleRight: Math.round(widest(title) * 10) / 10,
        descRight: Math.round(widest(desc) * 10) / 10,
        titleLines: lines(title),
        descLines: lines(desc),
        nextLeft: nb ? Math.round(nb.left * 10) / 10 : null,
        // real horizontal collision with the next badge on the same row
        collide:
          nb !== null && Math.abs(nb.top - b.top) < 4
            ? Math.max(widest(title), widest(desc)) > nb.left - 4
            : false,
        overlapPx:
          nb !== null && Math.abs(nb.top - b.top) < 4
            ? Math.round((Math.max(widest(title), widest(desc)) - nb.left) * 10) / 10
            : null,
        font: getComputedStyle(title).fontSize + '/' + getComputedStyle(desc).fontSize,
        icon: getComputedStyle(item.querySelector('.dg-trust-badges__icon')).fontSize,
        ws: getComputedStyle(title).whiteSpace,
      });
    }
    return {
      sectionH: Math.round(document.querySelector('.dg-trust-badges').getBoundingClientRect().height * 10) / 10,
      trackW: Math.round(items[0].getBoundingClientRect().width * 10) / 10,
      gap: getComputedStyle(inner).columnGap,
      colGap: getComputedStyle(inner).columnGap,
      rowGap: getComputedStyle(inner).rowGap,
      docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      rows,
    };
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 768, height: 1000 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(900);

  const style = await page.addStyleTag({ content: CANDIDATE });

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(200);
    const d = await collect(page);
    console.log(`\n=== DE @${w}: section ${d.sectionH}px, track ${d.trackW}, colGap ${d.colGap}, rowGap ${d.rowGap}, docOv ${d.docOverflow} ===`);
    for (const r of d.rows) {
      console.log(
        `  #${r.i} ${r.itemW}x${r.itemH} text ${r.textW} ov ${r.textOverflow} | glyph right t ${r.titleRight} d ${r.descRight}` +
          ` | lines t${r.titleLines} d${r.descLines} | next ${r.nextLeft} collide ${r.collide}${r.overlapPx !== null ? ` (${r.overlapPx})` : ''} | ${r.font} icon ${r.icon} ws ${r.ws}`
      );
    }
  }

  // sanity: EN must be untouched
  await page.goto(`https://dragonglow.freehosting.dev/?cb=${CB}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: 834, height: 1000 });
  await page.waitForTimeout(250);
  const e = await collect(page);
  console.log(`\n=== EN @834 (expect untouched): section ${e.sectionH}, icon ${e.rows[0].icon}, font ${e.rows[0].font}, ws ${e.rows[0].ws} ===`);

  console.log('\npageerrors:', errs.length ? errs : 'none');
  await page.setViewportSize({ width: 933, height: 1000 });
});
