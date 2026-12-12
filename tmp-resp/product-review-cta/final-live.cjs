/**
 * Final check on the LIVE page with the deployed theme files (no injection):
 * 1 line + inside card + tap target >= 44 at mobile, untouched at tablet/desktop.
 *
 * Usage: node tmp-resp/product-review-cta/final-live.cjs
 */
const { chromium } = require('playwright');

const URL = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/?dg_lang=de';
const WIDTHS = [320, 360, 390, 414, 480, 639, 767, 768, 1024, 1280, 1440];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await (await browser.newContext()).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#product-tabs', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-tab="reviews"]').click());

  const rows = [];
  let fail = 0;
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(200);
    const m = await page.evaluate(() => {
      const a = document.querySelector('#tab-reviews a[href="#reviews-list"]');
      const cs = getComputedStyle(a);
      const r = a.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(a);
      const tops = new Set();
      let maxRight = -Infinity;
      for (const rect of range.getClientRects()) {
        if (rect.width < 1) continue;
        tops.add(Math.round(rect.top));
        maxRight = Math.max(maxRight, rect.right);
      }
      const card = a.closest('.glass-card');
      const ccs = getComputedStyle(card);
      const cr = card.getBoundingClientRect();
      return {
        btn: a.className,
        card: card.className,
        label: a.textContent.trim(),
        lines: tops.size,
        pillW: Math.round(r.width * 10) / 10,
        pillH: Math.round(r.height * 10) / 10,
        padL: Math.round(parseFloat(cs.paddingLeft) * 10) / 10,
        ws: cs.whiteSpace,
        contentW: Math.round((cr.width - parseFloat(ccs.paddingLeft) - parseFloat(ccs.paddingRight)) * 10) / 10,
        escaped: maxRight > cr.right - parseFloat(ccs.paddingRight) + 0.5,
        docOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    rows.push({ w, lines: m.lines, pillW: m.pillW, pillH: m.pillH, padL: m.padL, ws: m.ws, contentW: m.contentW });

    if (m.btn.indexOf('dg-product-review-card__cta') < 0) { fail++; console.log(`  FAIL @${w}: BEM class missing`); }
    if (w <= 767) {
      if (m.lines !== 1) { fail++; console.log(`  FAIL @${w}: ${m.lines} lines`); }
      if (m.escaped) { fail++; console.log(`  FAIL @${w}: escapes card`); }
      if (m.pillH < 44) { fail++; console.log(`  FAIL @${w}: tap ${m.pillH}px`); }
      if (m.docOverflow) { fail++; console.log(`  FAIL @${w}: doc overflow`); }
    } else {
      if (m.padL !== 40 || m.ws !== 'normal') { fail++; console.log(`  FAIL @${w}: non-mobile changed (pad ${m.padL}, ws ${m.ws})`); }
    }
  }

  console.table(rows);
  console.log(errors.length ? 'pageerror: ' + errors.slice(0, 2).join(' | ') : 'no pageerror');

  // Screenshot for the record at the narrowest width.
  await page.setViewportSize({ width: 320, height: 640 });
  await page.evaluate(() => {
    document.querySelector('#tab-reviews a[href="#reviews-list"]').scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: __dirname + '/cta-de-320.png' });

  console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
