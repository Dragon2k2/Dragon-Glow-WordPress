/**
 * Find display strings that actually fit, per locale and width.
 *
 * Injects candidate (header, tab) pairs and measures:
 *   - header: lines, width, whether it overflows its flex row
 *   - tab: strip overflow + whether the last tab is clipped
 * Also reports the BASELINE (current 12-89 numbers) so we can tell a
 * regression from pre-existing behaviour.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-candidates.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/browluxe-define-brow-mascara/';
const CB = Date.now();
const WIDTHS = [320, 360, 375, 390, 414, 480, 639, 767, 768];

const CANDS = {
  en: [
    { tag: 'baseline', header: null, tab: null },
    { tag: 'abbr-2.4M', header: '(2.4M verified reviews)', tab: 'Reviews (2.4M)' },
    { tag: 'abbr-2.4M-tight', header: '(2.4M verified reviews)', tab: 'Reviews (2.4M)' },
    { tag: 'full', header: '(2,431,908 verified reviews)', tab: 'Reviews (2,431,908)' },
  ],
  de: [
    { tag: 'baseline', header: null, tab: null },
    { tag: 'abbr-Mio', header: '(2,4 Mio. verifizierte Bewertungen)', tab: 'Bewertungen (2,4 Mio.)' },
    { tag: 'abbr-Mio-nodot', header: '(2,4 Mio. verifizierte Bewertungen)', tab: 'Bewertungen (2,4 Mio)' },
    { tag: 'abbr-short', header: '(2,4 Mio. verifiziert)', tab: 'Bewertungen (2,4M)' },
    { tag: 'full', header: '(2.431.908 verifizierte Bewertungen)', tab: 'Bewertungen (2.431.908)' },
  ],
};

async function run(page, cand, gapPx) {
  return page.evaluate(
    ({ cand, gapPx }) => {
      const a = document.querySelector('#product-info a[href="#product-tabs"]');
      const nav = document.querySelector('#product-tabs nav[role="tablist"]');
      const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
      const last = tabs[tabs.length - 1];

      const prevA = a.textContent;
      const prevT = last.textContent;
      const prevGap = nav.style.columnGap;
      if (cand.header) a.textContent = cand.header;
      if (cand.tab) last.textContent = cand.tab;
      if (gapPx != null) nav.style.columnGap = gapPx + 'px';

      const range = document.createRange();
      range.selectNodeContents(a);
      const tops = new Set();
      for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.top));
      const ar = a.getBoundingClientRect();
      const row = a.parentElement.getBoundingClientRect();

      const navBox = nav.getBoundingClientRect();
      const lastR = last.getBoundingClientRect();
      const tabRange = document.createRange();
      tabRange.selectNodeContents(last);
      const tabTops = new Set();
      for (const r of tabRange.getClientRects()) if (r.width > 1) tabTops.add(Math.round(r.top));

      const res = {
        headerText: a.textContent.trim(),
        headerLines: tops.size,
        headerW: Math.round(ar.width),
        headerRight: Math.round(ar.right),
        rowRight: Math.round(row.right),
        headerFit: ar.right <= row.right + 1,
        tabText: last.textContent.trim(),
        tabW: Math.round(lastR.width),
        tabLines: tabTops.size,
        over: nav.scrollWidth - nav.clientWidth,
        lastRight: Math.round(lastR.right),
        boxRight: Math.round(navBox.right),
        tabFit: lastR.right <= navBox.right + 1,
        contentW: nav.clientWidth,
        firstW: Math.round(tabs[0].getBoundingClientRect().width),
        gap: getComputedStyle(nav).columnGap,
      };

      // restore
      a.textContent = prevA;
      last.textContent = prevT;
      nav.style.columnGap = prevGap;
      return res;
    },
    { cand, gapPx }
  );
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    const page = await ctx.newPage();
    const url = `${BASE}?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    console.log(`\n===== ${lang.toUpperCase()} =====`);

    for (const cand of CANDS[lang]) {
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(100);
        const m = await run(page, cand, null);
        console.log(
          `${lang} ${cand.tag}@${w}: header "${m.headerText}" ${m.headerLines}L ${m.headerW}px fit=${m.headerFit} | ` +
            `tab "${m.tabText}" ${m.tabW}px ${m.tabLines}L over ${m.over} fit=${m.tabFit} ` +
            `(content ${m.contentW}, first ${m.firstW}, gap ${m.gap})`
        );
      }
    }

    // What gap would the abbreviated label need to fit at the narrowest widths?
    const tight = CANDS[lang].find((c) => c.tag.startsWith('abbr-short') || c.tag.startsWith('abbr-2.4M'));
    for (const w of [320, 360]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(100);
      const need = await page.evaluate((cand) => {
        const nav = document.querySelector('#product-tabs nav[role="tablist"]');
        const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
        const last = tabs[tabs.length - 1];
        const prev = last.textContent;
        last.textContent = cand.tab;
        const content = nav.clientWidth;
        const first = tabs[0].getBoundingClientRect().width;
        const lw = last.getBoundingClientRect().width;
        last.textContent = prev;
        return { content, first, lastW: Math.round(lw), maxGap: Math.round((content - first - lw) * 10) / 10 };
      }, tight);
      console.log(`${lang} @${w} ${tight.tag}: first ${need.first} + last ${need.lastW} in ${need.content} => max gap ${need.maxGap}px`);
    }

    await page.close();
  }

  await browser.close();
})();
