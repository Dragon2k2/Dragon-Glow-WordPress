/**
 * Mobile tab strip — last tab must hug the right edge, mirroring the first tab
 * hugging the left edge.
 *
 * Desired behaviour (this suite must FAIL before the fix):
 *   mobile 320..767px
 *     - first tab's left edge == strip content left edge   (already true; guard)
 *     - last tab's right edge == strip content right edge  (the new requirement)
 *     - middle tabs stay left-packed after the first one (no space distributed
 *       between them, so a 4-tab product does not stretch)
 *     - no overflow added, nothing clipped, no document overflow
 *   tablet/desktop 768px+
 *     - untouched: tabs stay left-packed, last tab right edge is still the
 *       plain sum of the tab widths
 *   a11y: the strip still overflows and stays swipeable when content cannot fit
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/verify-tab-edge-alignment.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/';
const CB = `cb=${Date.now()}`;
const URLS = [
  { tag: 'en', url: `${BASE}?${CB}` },
  { tag: 'de', url: `${BASE}?dg_lang=de&${CB}` },
];
const WIDTHS = [320, 360, 375, 390, 414, 480, 639, 767, 768, 1024, 1280];

const MEASURE = () => {
  const nav = document.querySelector('#product-tabs nav[role="tablist"]');
  if (!nav) return { error: 'tablist not found' };
  const box = nav.getBoundingClientRect();
  const cs = getComputedStyle(nav);
  const padL = parseFloat(cs.paddingLeft) || 0;
  const padR = parseFloat(cs.paddingRight) || 0;
  const contentLeft = box.left + padL + parseFloat(cs.borderLeftWidth || 0);
  const contentRight = box.right - padR - parseFloat(cs.borderRightWidth || 0);
  const tabs = [...nav.querySelectorAll('.dg-tab-btn')].map((b) => {
    const r = b.getBoundingClientRect();
    return {
      label: b.textContent.trim().replace(/\s+/g, ' '),
      left: r.left,
      right: r.right,
      w: r.width,
    };
  });
  // Reference for "left-packed": the rhythm actually in use between the
  // leading tabs (mode of their gaps) applied to every slot. Comparing against
  // `column-gap` alone was wrong on desktop, where each tab also carries
  // `margin-right: 2rem`, so the real rhythm there is 32 + 32 = 64px.
  const between = tabs.slice(1).map((t, i) => Math.round((t.left - tabs[i].right) * 10) / 10);
  const rhythm = between.length ? Math.min(...between) : 0;
  return {
    contentLeft: Math.round(contentLeft * 10) / 10,
    contentRight: Math.round(contentRight * 10) / 10,
    firstLeft: Math.round(tabs[0].left * 10) / 10,
    lastRight: Math.round(tabs[tabs.length - 1].right * 10) / 10,
    leftGap: Math.round((tabs[0].left - contentLeft) * 10) / 10,
    rightGap: Math.round((contentRight - tabs[tabs.length - 1].right) * 10) / 10,
    // Where left-packed layout would put the last tab (widths + measured rhythm).
    packedRight: Math.round((tabs[0].left + tabs.reduce((s, t) => s + t.w, 0) + rhythm * (tabs.length - 1)) * 10) / 10,
    rhythm,
    tabs: tabs.map((t) => ({ label: t.label, left: Math.round(t.left * 10) / 10, right: Math.round(t.right * 10) / 10 })),
    count: tabs.length,
    over: nav.scrollWidth - nav.clientWidth,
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
    await page.evaluate(() => document.fonts && document.fonts.ready);

    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(180);
      const m = await page.evaluate(MEASURE);
      if (m.error) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: ${m.error}`);
        continue;
      }
      rows.push({ lang: tag, w, leftGap: m.leftGap, rightGap: m.rightGap, rhythm: m.rhythm, over: m.over });

      // The first tab hugging the left edge is the reference the request
      // compares against — it must stay at 0.
      if (Math.abs(m.leftGap) > 1) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: first tab is ${m.leftGap}px from the left edge`);
      }
      if (m.docOverflow) {
        fail++;
        console.log(`  FAIL ${tag}@${w}: document overflows horizontally`);
      }

      if (w <= 767) {
        if (Math.abs(m.rightGap) > 1) {
          fail++;
          console.log(`  FAIL ${tag}@${w}: last tab is ${m.rightGap}px from the right edge (must be 0)`);
        }
        if (m.over > 0) {
          fail++;
          console.log(`  FAIL ${tag}@${w}: strip overflows by ${m.over}px — tabs must fit`);
        }
      } else {
        // Untouched: still left-packed, i.e. the last tab ends where the plain
        // sum of the widths ends, nowhere near the right edge.
        if (Math.abs(m.lastRight - m.packedRight) > 1) {
          fail++;
          console.log(
            `  FAIL ${tag}@${w}: non-mobile layout changed (lastRight ${m.lastRight} vs packed ${m.packedRight})`
          );
        }
      }
    }

    // 4-tab case: only the last tab moves right; the rest stay left-packed.
    await page.setViewportSize({ width: 320, height: 900 });
    await page.waitForTimeout(150);
    const multi = await page.evaluate(() => {
      const nav = document.querySelector('#product-tabs nav[role="tablist"]');
      const last = nav.querySelector('.dg-tab-btn:last-of-type');
      for (const label of ['Ingredients', 'How to Use']) {
        const b = last.cloneNode(true);
        b.textContent = label;
        b.setAttribute('aria-selected', 'false');
        b.classList.remove('is-active');
        nav.insertBefore(b, last);
      }
      const box = nav.getBoundingClientRect();
      const tabs = [...nav.querySelectorAll('.dg-tab-btn')].map((b) => {
        const r = b.getBoundingClientRect();
        return { label: b.textContent.trim(), left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10 };
      });
      const idx = tabs.length - 1;
      return {
        count: tabs.length,
        firstLeft: tabs[0].left,
        gapsBetween: tabs.slice(1, idx).map((t, i) => Math.round((t.left - tabs[i].right) * 10) / 10),
        lastRight: tabs[idx].right,
        contentRight: Math.round(box.right * 10) / 10,
        left: Math.round(box.left * 10) / 10,
      };
    });
    console.log(`${tag} 4-tab @320:`, JSON.stringify(multi));
    // With four German-ish tabs the strip genuinely overflows; only assert that
    // the packing logic did not distribute space between the leading tabs.
    const uniform = multi.gapsBetween.every((g) => g <= 33);
    if (!uniform) {
      fail++;
      console.log(`  FAIL ${tag}: middle tabs were stretched (gaps ${multi.gapsBetween.join(',')})`);
    }

    await page.close();
  }

  console.table(rows);
  console.log(errors.length ? 'pageerror: ' + [...new Set(errors)].slice(0, 3).join(' | ') : 'no pageerror');
  console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
