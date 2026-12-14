/**
 * Baseline: DE trust badges at desktop widths (1024/1280/1440) — must stay
 * byte-identical after the tablet-only fix.
 *
 * Usage: node tmp-resp/trust-badges/measure-desktop.cjs
 */
const { chromium } = require('playwright');

const CB = Date.now();
const URL_DE = `https://dragonglow.freehosting.dev/?dg_lang=de&cb=${CB}`;
const WIDTHS = [1024, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(URL_DE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(700);

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(200);
    const d = await page.evaluate(() => {
      const inner = document.querySelector('.dg-trust-badges__inner');
      const items = [...inner.querySelectorAll('.dg-trust-badges__item')];
      const widest = (el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        const rects = [...r.getClientRects()];
        return rects.length ? Math.max(...rects.map((x) => x.right)) : 0;
      };
      const nexts = items.map((it, i) => items[i + 1]?.getBoundingClientRect().left ?? null);
      const rows = items.map((it, i) => {
        const b = it.getBoundingClientRect();
        const title = it.querySelector('.dg-trust-badges__title');
        const desc = it.querySelector('.dg-trust-badges__desc');
        const maxRight = Math.max(widest(title), widest(desc));
        return {
          w: Math.round(b.width * 10) / 10,
          h: Math.round(b.height * 10) / 10,
          maxRight: Math.round(maxRight * 10) / 10,
          nextLeft: nexts[i] === null ? null : Math.round(nexts[i] * 10) / 10,
          // horizontal clearance to the next badge (negative = painted into it)
          clear: nexts[i] === null ? null : Math.round((nexts[i] - maxRight) * 10) / 10,
          font: getComputedStyle(title).fontSize + '/' + getComputedStyle(desc).fontSize,
          icon: getComputedStyle(it.querySelector('.dg-trust-badges__icon')).fontSize,
          ws: getComputedStyle(title).whiteSpace,
        };
      });
      return {
        display: getComputedStyle(inner).display,
        sectionH: Math.round(document.querySelector('.dg-trust-badges').getBoundingClientRect().height * 10) / 10,
        rows,
      };
    });
    console.log(`\n=== DE @${w}: ${d.display}, section ${d.sectionH} ===`);
    for (const r of d.rows) {
      console.log(`  ${r.w}x${r.h} right ${r.maxRight} next ${r.nextLeft} clear ${r.clear} | ${r.font} icon ${r.icon} ws ${r.ws}`);
    }
  }
  await browser.close();
})();
