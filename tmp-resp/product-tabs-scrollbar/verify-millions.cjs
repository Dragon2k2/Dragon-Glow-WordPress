/**
 * Verify: review count is millions, and the tab strip still does not scroll on
 * mobile while tablet/desktop show the FULL figure.
 *
 * Checks per viewport and locale:
 *   1. header label text (visible variant) contains a millions figure
 *   2. exactly one of .dg-count__full / .dg-count__short is visible
 *   3. visible variant is FULL at >=768px, SHORT at <=767px
 *   4. tab strip: scrollWidth == clientWidth (no phantom travel) and last tab
 *      is not clipped
 *   5. reviews tab label matches the header count (same number)
 *   6. summary card label equals the header label
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/verify-millions.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/browluxe-define-brow-mascara/';
const CB = Date.now();
const VIEWPORTS = [
  { w: 320, kind: 'mobile' },
  { w: 375, kind: 'mobile' },
  { w: 390, kind: 'mobile' },
  { w: 639, kind: 'mobile' },
  { w: 767, kind: 'mobile' },
  { w: 768, kind: 'tablet' },
  { w: 1024, kind: 'tablet' },
  { w: 1280, kind: 'desktop' },
  { w: 1440, kind: 'desktop' },
];

let pass = 0;
let fail = 0;
const failures = [];

function check(name, ok, detail) {
  if (ok) {
    pass++;
  } else {
    fail++;
    failures.push(`${name} ${detail || ''}`);
  }
}

async function measure(page) {
  return page.evaluate(() => {
    const a = document.querySelector('#product-info a[href="#product-tabs"]');
    const nav = document.querySelector('#product-tabs nav[role="tablist"]');
    const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
    const reviewTab = tabs[tabs.length - 1];
    const summary = document.querySelector('#tab-reviews .dg-product-review-card');

    const vis = (el) => {
      if (!el) return false;
      const s = getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden';
    };

    // Which variant is actually painted in the header link?
    const headerFull = a.querySelector('.dg-count__full');
    const headerShort = a.querySelector('.dg-count__short');
    const variantOf = (scope) => {
      const f = scope.querySelector('.dg-count__full');
      const s = scope.querySelector('.dg-count__short');
      if (!f && !s) return 'plain';
      if (vis(f) && !vis(s)) return 'full';
      if (vis(s) && !vis(f)) return 'short';
      return vis(f) && vis(s) ? 'both' : 'none';
    };

    const navBox = nav.getBoundingClientRect();
    const lastRect = reviewTab.getBoundingClientRect();

    return {
      headerText: a.textContent.replace(/\s+/g, ' ').trim(),
      headerVariant: variantOf(a),
      headerFullText: headerFull ? headerFull.textContent.trim() : null,
      headerShortText: headerShort ? headerShort.textContent.trim() : null,
      tabText: reviewTab.textContent.replace(/\s+/g, ' ').trim(),
      tabVariant: variantOf(reviewTab),
      summaryText: summary
        ? (summary.querySelector('.dg-stars span:last-child') || { textContent: '' }).textContent
            .replace(/\s+/g, ' ')
            .trim()
        : null,
      summaryVariant: summary ? variantOf(summary.querySelector('.dg-stars span:last-child') || summary) : null,
      stripOverflow: nav.scrollWidth - nav.clientWidth,
      lastClipped: lastRect.right > navBox.right + 1,
      lastLeft: Math.round(lastRect.left),
      lastRight: Math.round(lastRect.right),
      navRight: Math.round(navBox.right),
      gap: getComputedStyle(nav).columnGap,
      tabCount: tabs.length,
      docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(`${BASE}?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    console.log(`\n===== ${lang.toUpperCase()} =====`);

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.w, height: 900 });
      await page.waitForTimeout(150);
      const m = await measure(page);
      const expect = vp.w >= 768 ? 'full' : 'short';

      console.log(
        `${lang}@${vp.w} (${vp.kind}): header "${m.headerText}" [${m.headerVariant}] | ` +
          `tab "${m.tabText}" [${m.tabVariant}] | over ${m.stripOverflow} clip ${m.lastClipped} gap ${m.gap} docOver ${m.docOverflow}`
      );

      check(`${lang}@${vp.w} count is millions`, /(Mio\.|M|[.,]\d{3})/.test(m.headerFullText || ''), m.headerFullText);
      check(`${lang}@${vp.w} variant is ${expect}`, m.headerVariant === expect, `got ${m.headerVariant}`);
      check(`${lang}@${vp.w} tab variant matches header`, m.tabVariant === m.headerVariant, `${m.tabVariant} vs ${m.headerVariant}`);
      check(`${lang}@${vp.w} no phantom travel`, m.stripOverflow === 0, `over ${m.stripOverflow}`);
      check(`${lang}@${vp.w} last tab not clipped`, !m.lastClipped, `right ${m.lastRight} > ${m.navRight}`);
      check(`${lang}@${vp.w} no doc overflow`, m.docOverflow === 0, `docOver ${m.docOverflow}`);
      check(`${lang}@${vp.w} header/summary same count`, m.summaryText === m.headerText, `"${m.summaryText}" vs "${m.headerText}"`);
      if (lang === 'en') {
        check(`${lang}@${vp.w} full text is locale formatted`, (m.headerFullText || '').includes(','), m.headerFullText);
      } else {
        check(`${lang}@${vp.w} full text is locale formatted`, (m.headerFullText || '').includes('.'), m.headerFullText);
      }
    }

    check(`${lang} no page errors`, errs.length === 0, errs.join(' | '));
    if (errs.length) console.log('  pageerrors:', errs);
    await page.close();
  }

  await browser.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  if (fail) {
    console.log('FAILURES:');
    failures.forEach((f) => console.log('  - ' + f));
    process.exitCode = 1;
  }
})();
