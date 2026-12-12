/**
 * Why does the strip still scroll after the bar was hidden?
 * Measures, per product/locale/width:
 *   - nav client vs scroll width (overflow amount)
 *   - each tab's border-box width + computed margin-right + nav column-gap
 *   - a simulation of the geometry after the candidate fix
 *     (column-gap: 0, trailing margin removed)
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-overflow.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/';
const SLUGS = ['blushbloome-petal-blush', 'browluxe-pencil', 'lumired-serum'];
const LOCALES = ['en', 'de'];
const WIDTHS = [320, 360, 375, 390, 414, 480, 639, 767];
const CB = Date.now();

const MEASURE = () => {
  const nav = document.querySelector('#product-tabs nav[role="tablist"]');
  if (!nav) return { error: 'tablist not found' };
  const cs = getComputedStyle(nav);
  const tabs = [...nav.querySelectorAll('.dg-tab-btn')].map((b) => {
    const r = b.getBoundingClientRect();
    const tcs = getComputedStyle(b);
    return {
      label: b.textContent.trim().replace(/\s+/g, ' '),
      w: Math.round(r.width * 10) / 10,
      mr: parseFloat(tcs.marginRight),
      fs: tcs.fontSize,
    };
  });
  const gap = parseFloat(cs.columnGap) || 0;
  const trailing = tabs.length ? tabs[tabs.length - 1].mr : 0;
  // Candidate: keep the tab's own margin as the only spacing, drop the extra
  // flex gap and the trailing margin.
  const natural = tabs.reduce((s, t) => s + t.w + t.mr, 0) - trailing;
  return {
    clientW: nav.clientWidth,
    scrollW: nav.scrollWidth,
    over: nav.scrollWidth - nav.clientWidth,
    gap,
    count: tabs.length,
    trailing,
    natural: Math.round(natural * 10) / 10,
    afterFix: Math.round((natural - gap * (tabs.length - 1)) * 10) / 10,
    tabs: tabs.map((t) => `${t.label}=${t.w}`).join(' | '),
    fs: tabs[0] ? tabs[0].fs : '',
  };
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const slug of SLUGS) {
    for (const loc of LOCALES) {
      const url = `${BASE}${slug}/?${loc === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`;
      const page = await ctx.newPage();
      let ok = true;
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
        await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 45000 });
      } catch (e) {
        console.log(`${slug} ${loc}: SKIP (${e.message.split('\n')[0]})`);
        ok = false;
      }
      if (!ok) {
        await page.close();
        continue;
      }
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(120);
        const m = await page.evaluate(MEASURE);
        if (m.error) {
          console.log(`${slug} ${loc}@${w}: ${m.error}`);
          continue;
        }
        console.log(
          `${slug.slice(0, 10)} ${loc}@${w}: client ${m.clientW} over ${m.over} ` +
            `| gap ${m.gap} trailing ${m.trailing} | natural ${m.natural} -> afterFix ${m.afterFix} ` +
            `${m.afterFix <= m.clientW ? 'FITS' : 'STILL OVER'} | ${m.tabs}`
        );
      }
      await page.close();
    }
  }
  await browser.close();
})();
