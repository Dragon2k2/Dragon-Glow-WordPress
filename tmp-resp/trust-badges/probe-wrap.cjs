/**
 * Probe natural (unwrapped) width vs available width for each German title /
 * description under the wrap candidate at tablet widths, and save section
 * screenshots for a visual check.
 *
 * Usage: node tmp-resp/trust-badges/probe-wrap.cjs
 */
const { chromium } = require('playwright');

const CB = Date.now();
const URL_DE = `https://dragonglow.freehosting.dev/?dg_lang=de&cb=${CB}`;
const WIDTHS = [768, 834, 900, 960, 1023];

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

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 768, height: 1000 } });
  await page.goto(URL_DE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(800);
  await page.addStyleTag({ content: CANDIDATE });

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(200);
    await page.locator('.dg-trust-badges').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);

    const d = await page.evaluate(() => {
      const rows = [];
      for (const p of document.querySelectorAll('.dg-trust-badges__inner .dg-trust-badges__title, .dg-trust-badges__inner .dg-trust-badges__desc')) {
        const clone = p.cloneNode(true);
        clone.style.cssText =
          'position:absolute;visibility:hidden;white-space:nowrap;width:auto;max-width:none;';
        p.parentElement.appendChild(clone);
        const natural = clone.getBoundingClientRect().width;
        clone.remove();
        rows.push({
          what: p.className.includes('title') ? 'title' : 'desc',
          text: p.textContent.trim().slice(0, 26),
          avail: Math.round(p.getBoundingClientRect().width * 10) / 10,
          natural: Math.round(natural * 10) / 10,
          lines: (() => {
            const r = document.createRange();
            r.selectNodeContents(p);
            return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
          })(),
          font: getComputedStyle(p).fontSize,
        });
      }
      return { rows };
    });
    console.log(`\n=== DE @${w} ===`);
    for (const r of d.rows) {
      const fits = r.natural <= r.avail + 0.5 ? 'FITS' : 'NEEDS WRAP';
      console.log(`  ${r.what.padEnd(5)} ${fits.padEnd(10)} avail ${r.avail} natural ${r.natural} lines ${r.lines} ${r.font} "${r.text}"`);
    }
    const file = `tmp-resp/trust-badges/wrap-${w}.png`;
    await page.locator('.dg-trust-badges').first().screenshot({ path: file });
    console.log(`  saved ${file}`);
  }

  await browser.close();
})();
