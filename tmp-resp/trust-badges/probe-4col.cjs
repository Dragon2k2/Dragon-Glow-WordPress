/**
 * Probe the trust badges row across 640-767px to see which breakpoint really
 * turns on the 4-col layout, and what the live CSS says.
 *
 * Usage: node tmp-resp/trust-badges/probe-4col.cjs
 */
const { chromium } = require('playwright');

const CB = Date.now();
const URL = `https://dragonglow.freehosting.dev/?dg_lang=de&cb=${CB}`;
const WIDTHS = [639, 640, 700, 740, 767, 768];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width: 700, height: 1000 } });
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });

  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(250);
    const d = await page.evaluate(() => {
      const inner = document.querySelector('.dg-trust-badges__inner');
      const items = [...inner.querySelectorAll('.dg-trust-badges__item')];
      const tops = new Set(items.map((i) => Math.round(i.getBoundingClientRect().top)));
      return {
        cols: getComputedStyle(inner).gridTemplateColumns,
        rows: tops.size,
        cellW: Math.round(items[0].getBoundingClientRect().width * 10) / 10,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        css: getComputedStyle(inner).gap,
      };
    });
    console.log(`${w}px -> ${d.rows} row(s), cols="${d.cols}", cell ${d.cellW}, gap ${d.css}, overflow ${d.docOverflow}`);
  }

  const cssHref = await page.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => l.href).filter((h) => /home\.css|style\.css/.test(h)));
  console.log('\nstylesheets:', cssHref);
  await browser.close();
})();
