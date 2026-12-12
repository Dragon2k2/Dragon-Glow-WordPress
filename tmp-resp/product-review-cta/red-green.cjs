/**
 * RED -> GREEN, measured on two independent page loads so the two states
 * cannot leak into each other:
 *
 *   BEFORE page : deployed CSS + one injected override that reproduces exactly
 *                 what .btn-primary shipped (padding-inline 40px, normal wrap)
 *   AFTER  page : deployed CSS untouched (the theme files are already synced
 *                 to the live host, so this is what the user now sees)
 *
 * Usage: node tmp-resp/product-review-cta/red-green.cjs
 */
const { chromium } = require('playwright');

const URL = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/?dg_lang=de';
const WIDTHS = [320, 360, 390, 414, 480, 639, 767, 768, 1024, 1280];
const OLD = '.dg-product-review-card__cta { padding-inline: 40px; white-space: normal; }';

const MEASURE = () => {
  const a = document.querySelector('#tab-reviews a[href="#reviews-list"]');
  if (!a) return { error: 'cta not found' };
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
  const contentRight = cr.right - parseFloat(ccs.paddingRight);
  return {
    lines: tops.size,
    pillW: Math.round(r.width * 10) / 10,
    pillH: Math.round(r.height * 10) / 10,
    padL: Math.round(parseFloat(cs.paddingLeft) * 10) / 10,
    whiteSpace: cs.whiteSpace,
    contentW: Math.round((cr.width - parseFloat(ccs.paddingLeft) - parseFloat(ccs.paddingRight)) * 10) / 10,
    escaped: maxRight > contentRight + 0.5,
    docOverflow: document.documentElement.scrollWidth > window.innerWidth,
  };
};

async function open(ctx, override) {
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('#product-tabs', { timeout: 60000 });
  await page.evaluate(() => document.querySelector('[data-tab="reviews"]').click());
  if (override) await page.addStyleTag({ content: override });
  await page.waitForTimeout(200);
  return page;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  const beforePage = await open(ctx, OLD);
  const afterPage = await open(ctx, null);

  const rows = [];
  let fail = 0;

  for (const w of WIDTHS) {
    await beforePage.setViewportSize({ width: w, height: 900 });
    await afterPage.setViewportSize({ width: w, height: 900 });
    await beforePage.waitForTimeout(180);
    await afterPage.waitForTimeout(180);
    const before = await beforePage.evaluate(MEASURE);
    const after = await afterPage.evaluate(MEASURE);

    rows.push({
      w,
      beforeLines: before.lines,
      afterLines: after.lines,
      beforePad: before.padL,
      afterPad: after.padL,
      beforePill: before.pillW,
      afterPill: after.pillW,
      content: after.contentW,
    });

    if (w <= 767) {
      // RED: shipped button must break the translated label at 320px.
      if (w === 320 && before.lines < 2) { fail++; console.log(`  FAIL @320px RED not reproduced (${before.lines} line)`); }
      // GREEN: one line, inside the card, accessible tap target.
      if (after.lines !== 1) { fail++; console.log(`  FAIL @${w}px after: ${after.lines} lines`); }
      if (after.escaped) { fail++; console.log(`  FAIL @${w}px CTA escapes card`); }
      if (after.pillH < 44) { fail++; console.log(`  FAIL @${w}px tap ${after.pillH}px < 44`); }
      if (after.docOverflow) { fail++; console.log(`  FAIL @${w}px doc overflow`); }
    } else {
      // Tablet/desktop: byte-for-byte the shipped .btn-primary.
      if (after.padL !== 40 || after.whiteSpace !== 'normal' || after.lines !== 1) {
        fail++;
        console.log(`  FAIL @${w}px non-mobile changed: pad ${after.padL}, ws ${after.whiteSpace}, lines ${after.lines}`);
      }
    }
  }

  console.table(rows);
  const red = rows.filter((r) => r.beforeLines > 1).map((r) => r.w);
  const green = rows.filter((r) => r.w <= 767 && r.afterLines === 1).length;
  console.log(`RED reproduced at: ${red.join(', ') || 'none'}px (old .btn-primary wraps)`);
  console.log(`GREEN: ${green}/7 mobile widths on one line`);
  console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');

  await browser.close();
  process.exit(fail ? 1 : 0);
})();
