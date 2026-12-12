/**
 * Probe: what happens to the layout if the review count becomes millions?
 *
 * Injects candidate strings into the two places that render the count
 * (header link under the title, and the "Reviews (n)" tab) and measures:
 *   - header link: does it wrap, clip, or push the stars row?
 *   - tab strip: does it overflow again (the state we just fixed)?
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-millions.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/browluxe-define-brow-mascara/';
const CB = Date.now();
const WIDTHS = [320, 390, 767, 768, 1024, 1280];
const CANDIDATES = [
  { tag: 'full-en', header: '(2,431,908 verified reviews)', tab: 'Reviews (2,431,908)' },
  { tag: 'full-de', header: '(2.431.908 verifizierte Bewertungen)', tab: 'Bewertungen (2.431.908)' },
  { tag: 'abbr-en', header: '(2.4M verified reviews)', tab: 'Reviews (2.4M)' },
  { tag: 'abbr-de', header: '(2,4 Mio. verifizierte Bewertungen)', tab: 'Bewertungen (2,4 Mio.)' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}?dg_lang=de&cb=${CB}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
  await page.evaluate(() => document.fonts && document.fonts.ready);

  const baseline = await page.evaluate(() => {
    const a = document.querySelector('#product-info a[href="#product-tabs"]');
    const nav = document.querySelector('#product-tabs nav[role="tablist"]');
    return { header: a ? a.textContent.trim() : null, tabLabels: [...nav.querySelectorAll('.dg-tab-btn')].map((b) => b.textContent.trim()) };
  });
  console.log('baseline:', JSON.stringify(baseline));

  for (const cand of CANDIDATES) {
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(120);
      const m = await page.evaluate(
        ({ cand }) => {
          const a = document.querySelector('#product-info a[href="#product-tabs"]');
          const nav = document.querySelector('#product-tabs nav[role="tablist"]');
          const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
          const reviewsTab = tabs[tabs.length - 1];
          const original = { a: a.textContent, last: reviewsTab.textContent };
          a.textContent = cand.header;
          reviewsTab.textContent = cand.tab;

          const range = document.createRange();
          range.selectNodeContents(a);
          const tops = new Set();
          for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.top));
          const ar = a.getBoundingClientRect();
          const row = a.parentElement.getBoundingClientRect();
          const navBox = nav.getBoundingClientRect();
          const lastR = reviewsTab.getBoundingClientRect();

          const out = {
            headerLines: tops.size,
            headerW: Math.round(ar.width),
            headerRight: Math.round(ar.right),
            rowRight: Math.round(row.right),
            headerClipped: ar.right > row.right + 1,
            tabOver: nav.scrollWidth - nav.clientWidth,
            tabTravel: (() => {
              const b = nav.scrollLeft;
              nav.scrollLeft = 9999;
              const t = nav.scrollLeft;
              nav.scrollLeft = b;
              return Math.round(t);
            })(),
            lastTabW: Math.round(lastR.width),
            lastClipped: lastR.right > navBox.right + 1,
            tabLines: (() => {
              const r2 = document.createRange();
              r2.selectNodeContents(reviewsTab);
              const s = new Set();
              for (const rr of r2.getClientRects()) if (rr.width > 1) s.add(Math.round(rr.top));
              return s.size;
            })(),
          };
          a.textContent = original.a;
          reviewsTab.textContent = original.last;
          return out;
        },
        { cand }
      );
      console.log(
        `${cand.tag}@${w}: header ${m.headerLines}L ${m.headerW}px clipped=${m.headerClipped} | ` +
          `tab ${m.lastTabW}px ${m.tabLines}L over ${m.tabOver} travel ${m.tabTravel} clipped=${m.lastClipped}`
      );
    }
  }

  await browser.close();
})();
