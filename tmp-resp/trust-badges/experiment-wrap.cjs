/**
 * Candidate B (German + tablet only): allow the DE title/description to wrap
 * like the mobile DE block already does, tighten icon/item/column gaps and step
 * the type down one notch. Measures real glyph collision with the next badge.
 *
 * Usage: node tmp-resp/trust-badges/experiment-wrap.cjs
 */
const { chromium } = require('playwright');

const CB = Date.now();
const URL_DE = `https://dragonglow.freehosting.dev/?dg_lang=de&cb=${CB}`;
const URL_EN = `https://dragonglow.freehosting.dev/?cb=${CB}`;
const WIDTHS = [768, 800, 834, 900, 933, 960, 1000, 1023];

const CANDIDATE = `
@media (min-width: 768px) and (max-width: 1023px) {
  html:lang(de) .dg-trust-badges__inner { column-gap: 0.75rem; }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__item { gap: 0.5rem; }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__icon { font-size: 1.25rem; }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__text { line-height: 1.3; }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__title,
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__desc {
    white-space: normal;
    overflow-wrap: break-word;
    line-height: inherit;
  }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__title {
    font-size: clamp(0.78125rem, 1.65vw, 0.9375rem);
  }
  html:lang(de) .dg-trust-badges__inner .dg-trust-badges__desc {
    font-size: clamp(0.6875rem, 1.32vw, 0.8125rem);
  }
}
`;

async function collect(page) {
  return page.evaluate(() => {
    const inner = document.querySelector('.dg-trust-badges__inner');
    const items = [...inner.querySelectorAll('.dg-trust-badges__item')];
    const widest = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const rects = [...r.getClientRects()];
      return rects.length ? Math.max(...rects.map((x) => x.right)) : el.getBoundingClientRect().right;
    };
    const lines = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
    };
    const rows = items.map((item, i) => {
      const b = item.getBoundingClientRect();
      const text = item.querySelector('.dg-trust-badges__text');
      const title = item.querySelector('.dg-trust-badges__title');
      const desc = item.querySelector('.dg-trust-badges__desc');
      const next = items[i + 1];
      const nb = next ? next.getBoundingClientRect() : null;
      const sameRow = nb && Math.abs(nb.top - b.top) < 4;
      const maxRight = Math.max(widest(title), widest(desc));
      return {
        i,
        itemW: Math.round(b.width * 10) / 10,
        itemH: Math.round(b.height * 10) / 10,
        textW: Math.round(text.getBoundingClientRect().width * 10) / 10,
        textScroll: text.scrollWidth,
        maxRight: Math.round(maxRight * 10) / 10,
        nextLeft: nb ? Math.round(nb.left * 10) / 10 : null,
        overlap: sameRow ? Math.round((maxRight - nb.left + 3) * 10) / 10 : null,
        titleLines: lines(title),
        descLines: lines(desc),
        font: getComputedStyle(title).fontSize + '/' + getComputedStyle(desc).fontSize,
        icon: getComputedStyle(item.querySelector('.dg-trust-badges__icon')).fontSize,
        ws: getComputedStyle(title).whiteSpace,
      };
    });
    const section = document.querySelector('.dg-trust-badges').getBoundingClientRect();
    return {
      sectionH: Math.round(section.height * 10) / 10,
      colGap: getComputedStyle(inner).columnGap,
      rowGap: getComputedStyle(inner).rowGap,
      docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      worstOverlap: Math.max(...rows.map((r) => r.overlap ?? -999)),
      rows,
    };
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 768, height: 1000 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(URL_DE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(800);
  await page.addStyleTag({ content: CANDIDATE });

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(180);
    const d = await collect(page);
    console.log(
      `\n=== DE @${w}: section ${d.sectionH}px | colGap ${d.colGap} rowGap ${d.rowGap} | docOv ${d.docOverflow} | worstOverlap ${d.worstOverlap} ===`
    );
    for (const r of d.rows) {
      console.log(
        `  #${r.i} ${r.itemW}x${r.itemH} text ${r.textW} (scroll ${r.textScroll}) | right ${r.maxRight} next ${r.nextLeft}` +
          ` ov ${r.overlap} | lines t${r.titleLines}/d${r.descLines} | ${r.font} icon ${r.icon} ws ${r.ws}`
      );
    }
  }

  await page.goto(URL_EN, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: 834, height: 1000 });
  await page.waitForTimeout(200);
  const en = await collect(page);
  console.log(`\n=== EN @834 (must be untouched): section ${en.sectionH}, ${en.rows[0].font}, icon ${en.rows[0].icon}, ws ${en.rows[0].ws}, colGap ${en.colGap} ===`);
  console.log('\npageerrors:', errs.length ? errs : 'none');
  await browser.close();
})();
