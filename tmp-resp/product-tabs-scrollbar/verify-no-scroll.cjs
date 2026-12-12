/**
 * Mobile tab strip must not scroll horizontally when the labels fit.
 *
 * Assertions (desired behaviour — this suite must FAIL before the fix):
 *   mobile 320..767px
 *     - nav.scrollWidth <= nav.clientWidth   (no horizontal travel at all)
 *     - the strip is not draggable: setting scrollLeft is a no-op
 *   tablet/desktop 768px+
 *     - spacing untouched: computed column-gap 32px, tab margin-right 32px
 *   any width
 *     - every tab fully inside the visible box (nothing clipped)
 *     - no document-level horizontal overflow
 *   a11y fallback: with fake extra tabs that cannot fit at 320px, the strip
 *   must stay scrollable so the last tab is still reachable.
 *
 * `cb` busts the host's full-page cache (the query-less URL serves stale HTML).
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/verify-no-scroll.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/';
const CB = Date.now();
const URLS = [
  { tag: 'en', url: `${BASE}?cb=${CB}` },
  { tag: 'de', url: `${BASE}?dg_lang=de&cb=${CB}` },
];
const WIDTHS = [320, 360, 375, 390, 414, 480, 639, 767, 768, 1024, 1280];

const MEASURE = () => {
  const nav = document.querySelector('#product-tabs nav[role="tablist"]');
  if (!nav) return { error: 'tablist not found' };
  const cs = getComputedStyle(nav);
  const box = nav.getBoundingClientRect();
  const tabs = [...nav.querySelectorAll('.dg-tab-btn')].map((b) => {
    const r = b.getBoundingClientRect();
    return {
      label: b.textContent.trim().replace(/\s+/g, ' '),
      left: Math.round(r.left * 10) / 10,
      right: Math.round(r.right * 10) / 10,
      mr: parseFloat(getComputedStyle(b).marginRight),
    };
  });
  // Travel test: move the strip, read how far it actually went, then restore.
  const before = nav.scrollLeft;
  nav.scrollLeft = 9999;
  const travelled = Math.round(nav.scrollLeft);
  nav.scrollLeft = before;
  return {
    clientW: nav.clientWidth,
    scrollW: nav.scrollWidth,
    over: nav.scrollWidth - nav.clientWidth,
    gap: cs.columnGap,
    travelled,
    tabs,
    clipped: tabs.filter((t) => t.left < box.left - 1 || t.right > box.right + 1).map((t) => t.label),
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
        clientW: m.clientW,
        scrollW: m.scrollW,
        over: m.over,
        gap: m.gap,
        travel: m.travelled,
      });

      if (w <= 767) {
        if (m.over > 0) {
          fail++;
          console.log(`  FAIL ${tag}@${w}: strip still overflows by ${m.over}px`);
        }
        if (m.travelled > 0) {
          fail++;
          console.log(`  FAIL ${tag}@${w}: strip still travels ${m.travelled}px sideways`);
        }
      } else {
        if (m.gap !== '32px') {
          fail++;
          console.log(`  FAIL ${tag}@${w}: non-mobile column-gap changed to ${m.gap}`);
        }
        const mr = m.tabs.map((t) => t.mr);
        if (mr.some((v) => v !== 32)) {
          fail++;
          console.log(`  FAIL ${tag}@${w}: non-mobile tab margin-right changed: ${mr.join(',')}`);
        }
      }

      if (m.clipped.length) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: clipped tabs: ${m.clipped.join(', ')}`);
      }
      if (m.docOverflow) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: document overflows horizontally`);
      }
    }

    // a11y fallback: extra tabs that genuinely cannot fit must remain reachable.
    await page.setViewportSize({ width: 320, height: 900 });
    await page.waitForTimeout(150);
    const fallback = await page.evaluate(() => {
      const nav = document.querySelector('#product-tabs nav[role="tablist"]');
      const last = nav.querySelector('.dg-tab-btn:last-of-type');
      for (const label of ['Ingredienzien und Wirkstoffe', 'Anwendung und Pflege']) {
        const b = last.cloneNode(true);
        b.textContent = label;
        nav.appendChild(b);
      }
      nav.scrollLeft = nav.scrollWidth;
      const btns = [...nav.querySelectorAll('.dg-tab-btn')];
      const box = nav.getBoundingClientRect();
      const tail = btns[btns.length - 1].getBoundingClientRect();
      return {
        over: nav.scrollWidth - nav.clientWidth,
        reachable: tail.right <= box.right + 1,
        count: btns.length,
      };
    });
    if (fallback.over <= 0) {
      fail++;
      console.log(`  FAIL ${tag}: fallback expected overflow (${fallback.count} tabs) got ${fallback.over}px`);
    }
    if (!fallback.reachable) {
      fail++;
      console.log(`  FAIL ${tag}: last tab unreachable when content genuinely overflows`);
    }

    // Tab switching must still work.
    await page.click('#product-tabs [data-tab="reviews"]');
    await page.waitForTimeout(220);
    const switched = await page.evaluate(() => {
      const btn = document.querySelector('#product-tabs [data-tab="reviews"]');
      return {
        selected: btn.getAttribute('aria-selected') === 'true',
        paneVisible: !document.getElementById('tab-reviews').classList.contains('hidden'),
      };
    });
    if (!switched.selected || !switched.paneVisible) {
      fail++;
      console.log(`  FAIL ${tag}: tab switching broken`, switched);
    }

    await page.close();
  }

  console.table(rows);
  console.log(errors.length ? 'pageerror: ' + [...new Set(errors)].slice(0, 3).join(' | ') : 'no pageerror');
  console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
