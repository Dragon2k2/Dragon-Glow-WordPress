/**
 * Product tabs strip — painted scrollbar must be gone at mobile (<=767px),
 * the strip must stay swipeable when content genuinely overflows, and
 * tablet/desktop must be byte-for-byte unchanged.
 *
 * Companion to verify-no-scroll.cjs: that one proves the strip no longer
 * travels sideways on the real products; this one proves the escape hatch
 * still works (bar hidden, overflow functional) and that nothing leaks into
 * tablet/desktop.
 *
 * What "bar gone" means: scrollbar-width computes to `none`. `display` on
 * ::-webkit-scrollbar was measured too, but Blink on Windows reports the
 * pseudo-element's display as `block` even when `scrollbar-width: none` has
 * suppressed the bar, so it is recorded as evidence rather than asserted on.
 * The authoritative signal is scrollbar-width plus the theme's `-ms-overflow-style`.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/verify-tabs-nav.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/';
// `cb` busts the host's full-page cache: the query-less URL keeps serving a
// cached HTML snapshot from before the template change.
const CB = `cb=${Date.now()}`;
const URLS = [
  { tag: 'en', url: `${BASE}?${CB}` },
  { tag: 'de', url: `${BASE}?dg_lang=de&${CB}` },
];
const WIDTHS = [320, 360, 375, 390, 414, 480, 639, 767, 768, 1024, 1280];

const MEASURE = () => {
  const nav = document.querySelector('#product-tabs nav[role="tablist"]');
  if (!nav) return { error: 'tablist not found' };
  const bar = getComputedStyle(nav, '::-webkit-scrollbar');
  const cs = getComputedStyle(nav);
  return {
    cls: nav.className,
    wDisplay: bar.display,
    scrollbarWidth: cs.scrollbarWidth,
    msOverflow: cs.getPropertyValue('-ms-overflow-style'), // '' in Chromium: unknown property is dropped at parse time
    overflowX: cs.overflowX,
    barSpace: nav.offsetHeight - nav.clientHeight,
    over: nav.scrollWidth - nav.clientWidth,
    inlineGap: cs.columnGap,
    docOverflow: document.documentElement.scrollWidth > window.innerWidth,
  };
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  const errors = [];
  const rows = [];
  let fail = 0;

  for (const { tag, url } of URLS) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });

    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(160);
      const m = await page.evaluate(MEASURE);
      if (m.error) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: ${m.error}`);
        continue;
      }
      rows.push({
        lang: tag,
        w,
        sw: m.scrollbarWidth,
        ms: m.msOverflow,
        barSpace: m.barSpace,
        over: m.over,
        gap: m.inlineGap,
      });

      if (m.cls.indexOf('dg-tab-nav') < 0) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: .dg-tab-nav missing from class="${m.cls}"`);
      }
      if (m.overflowX !== 'auto') {
        fail++;
        console.log(`  FAIL ${tag}@${w}: overflow-x is ${m.overflowX} — strip must stay scrollable`);
      }
      if (m.docOverflow) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: document overflows horizontally`);
      }

      if (w <= 767) {
        if (m.scrollbarWidth !== 'none') {
          fail++;
          console.log(`  FAIL ${tag}@${w}: scrollbar-width=${m.scrollbarWidth} (bar still reserved)`);
        }
        if (m.barSpace !== 0) {
          fail++;
          console.log(`  FAIL ${tag}@${w}: bar reserves ${m.barSpace}px of height`);
        }
        if (m.over !== 0) {
          fail++;
          console.log(`  FAIL ${tag}@${w}: labels still overflow by ${m.over}px — tabs must fit`);
        }
      } else {
        if (m.scrollbarWidth === 'none') {
          fail++;
          console.log(`  FAIL ${tag}@${w}: non-mobile lost the branded scrollbar`);
        }
      }
    }
    await page.close();
  }

  // Escape hatch: genuinely overflowing content must still travel.
  const page = await ctx.newPage();
  await page.goto(URLS[1].url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.waitForTimeout(150);
  const hatch = await page.evaluate(() => {
    const nav = document.querySelector('#product-tabs nav[role="tablist"]');
    const last = nav.querySelector('.dg-tab-btn:last-of-type');
    for (const label of ['Ingredienzien und Wirkstoffe', 'Anwendung und Pflege']) {
      const b = last.cloneNode(true);
      b.textContent = label;
      nav.appendChild(b);
    }
    const sw = getComputedStyle(nav).scrollbarWidth;
    nav.scrollLeft = 9999;
    const travelled = Math.round(nav.scrollLeft);
    const box = nav.getBoundingClientRect();
    const tail = nav.querySelector('.dg-tab-btn:last-of-type').getBoundingClientRect();
    return {
      sw,
      travelled,
      reachable: tail.right <= box.right + 1,
      barSpace: nav.offsetHeight - nav.clientHeight,
    };
  });
  if (hatch.sw !== 'none' || hatch.barSpace !== 0) {
    fail++;
    console.log(`  FAIL escape hatch: bar reappeared (scrollbar-width=${hatch.sw}, space ${hatch.barSpace})`);
  }
  if (hatch.travelled <= 0 || !hatch.reachable) {
    fail++;
    console.log(`  FAIL escape hatch: strip not swipeable (travelled ${hatch.travelled})`, hatch);
  }
  await page.close();

  console.table(rows);
  console.log(
    `escape hatch @320px: travelled ${hatch.travelled}px, last tab reachable=${hatch.reachable}, bar hidden=${hatch.barSpace === 0}`
  );

  // -ms-overflow-style is dropped by Chromium at parse time (legacy Edge only),
  // so it cannot be asserted on the live computed style. Check the source file
  // instead: the mobile block must declare it next to scrollbar-width.
  const css = require('fs').readFileSync(
    require('path').join(__dirname, '../../wp-content/themes/dragon-glow/assets/css/product.css'),
    'utf8'
  );
  const block = css.slice(css.indexOf('@media (max-width: 767px)'));
  const cut = block.slice(0, block.indexOf('.dg-tab-nav > .dg-tab-btn'));
  if (!/scrollbar-width:\s*none/.test(cut) || !/-ms-overflow-style:\s*none/.test(cut)) {
    fail++;
    console.log('  FAIL source: mobile block lost the scrollbar-width / -ms-overflow-style pair');
  }
  if (!/\.dg-tab-nav > \.dg-tab-btn \{\s*margin-right: 0/.test(css)) {
    fail++;
    console.log('  FAIL source: .dg-tab-btn margin-right override missing or not scoped to the strip');
  }
  // Non-mobile must not be touched: the base .dg-tab-btn rule keeps its margin.
  if (!/\.dg-tab-btn \{[^}]*margin-right: 2rem/s.test(css)) {
    fail++;
    console.log('  FAIL source: base .dg-tab-btn margin-right changed (tablet/desktop must keep 2rem)');
  }

  console.log(errors.length ? 'pageerror: ' + [...new Set(errors)].slice(0, 3).join(' | ') : 'no pageerror');
  console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
