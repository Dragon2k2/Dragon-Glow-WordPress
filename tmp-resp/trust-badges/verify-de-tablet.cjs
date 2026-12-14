/**
 * Verify the German-tablet-only trust badge fix against the live page.
 *
 * 1. Measure the untouched live page (baseline) at every width.
 * 2. Inject the local style.css + home.css from disk (they differ from live
 *    only by this fix).
 * 3. Measure again and diff: DE tablet must lose every text overrun, EN +
 *    mobile + desktop must be byte-identical.
 *
 * Usage: node tmp-resp/trust-badges/verify-de-tablet.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = path.resolve('wp-content/themes/dragon-glow');
const CB = Date.now();
const URL_DE = `https://dragonglow.freehosting.dev/?dg_lang=de&cb=${CB}`;
const URL_EN = `https://dragonglow.freehosting.dev/?cb=${CB}`;

const DE_TABLET = [768, 800, 834, 900, 933, 960, 1000, 1023];
const DE_FIXED = [320, 390, 639, 640, 767, 1024, 1280, 1440];
const EN_ALL = [390, 640, 768, 834, 900, 1000, 1023, 1024, 1280];

function measure(page) {
  return page.evaluate(() => {
    const inner = document.querySelector('.dg-trust-badges__inner');
    if (!inner) return null;
    const items = [...inner.querySelectorAll('.dg-trust-badges__item')];
    const widest = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const rects = [...r.getClientRects()];
      return rects.length ? Math.max(...rects.map((x) => x.right)) : el.getBoundingClientRect().right;
    };
    const lines = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
    };
    const rows = items.map((item, i) => {
      const b = item.getBoundingClientRect();
      const icon = item.querySelector('.dg-trust-badges__icon');
      const text = item.querySelector('.dg-trust-badges__text');
      const title = item.querySelector('.dg-trust-badges__title');
      const desc = item.querySelector('.dg-trust-badges__desc');
      const tb = text.getBoundingClientRect();
      const next = items[i + 1];
      const nb = next ? next.getBoundingClientRect() : null;
      const sameRow = nb ? Math.abs(nb.top - b.top) < 4 : false;
      const textRight = Math.max(widest(title), widest(desc));
      return {
        i,
        itemW: Math.round(b.width * 10) / 10,
        itemH: Math.round(b.height * 10) / 10,
        textW: Math.round(tb.width * 10) / 10,
        // free width left inside the column after the painted text
        slack: Math.round((tb.right - textRight) * 10) / 10,
        // painted text vs neighbour: negative = clear, positive = painted into it
        overlap: sameRow ? Math.round((textRight - nb.left) * 10) / 10 : null,
        titleLines: lines(title),
        descLines: lines(desc),
        font: `${getComputedStyle(title).fontSize}/${getComputedStyle(desc).fontSize}`,
        icon: getComputedStyle(icon).fontSize,
        ws: getComputedStyle(title).whiteSpace,
        lh: getComputedStyle(text).lineHeight,
      };
    });
    return {
      sectionH: Math.round(document.querySelector('.dg-trust-badges').getBoundingClientRect().height * 10) / 10,
      colGap: getComputedStyle(inner).columnGap,
      rowGap: getComputedStyle(inner).rowGap,
      rows,
    };
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const errors = [];
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));

  // ── German ──────────────────────────────────────────────────────────
  await page.goto(URL_DE, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(700);

  const before = {};
  for (const w of [...DE_TABLET, ...DE_FIXED]) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(180);
    before[w] = await measure(page);
  }

  async function inject() {
    const s = fs.readFileSync(`${THEME}/style.css`, 'utf8');
    const h = fs.readFileSync(`${THEME}/assets/css/home.css`, 'utf8');
    await page.addStyleTag({ content: s });
    await page.addStyleTag({ content: h });
  }
  await inject();

  const after = {};
  for (const w of [...DE_TABLET, ...DE_FIXED]) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(180);
    after[w] = await measure(page);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (DE_TABLET.includes(w)) {
      console.log(`\nDE tablet @${w}: section ${after[w].sectionH}px colGap ${after[w].colGap} docOverflow ${ov}`);
      for (const r of after[w].rows) {
        console.log(
          `  #${r.i} ${r.itemW}x${r.itemH} text ${r.textW} slack ${r.slack} overlap ${r.overlap}` +
            ` lines t${r.titleLines}/d${r.descLines} | ${r.font} icon ${r.icon} ws ${r.ws}`
        );
      }
      await page.locator('.dg-trust-badges').first().screenshot({ path: `tmp-resp/trust-badges/verify-de-${w}.png` });
    }
    await page.locator('.dg-trust-badges').first().scrollIntoViewIfNeeded().catch(() => {});
  }

  let fails = 0;
  const expect = (ok, msg) => {
    if (!ok) {
      fails += 1;
      console.log('  FAIL ' + msg);
    }
  };

  console.log('\n--- DE tablet assertions ---');
  for (const w of DE_TABLET) {
    const m = after[w];
    let maxOverlap = -999;
    let minSlack = 999;
    for (const r of m.rows) {
      if (r.overlap !== null) maxOverlap = Math.max(maxOverlap, r.overlap);
      minSlack = Math.min(minSlack, r.slack);
    }
    expect(maxOverlap <= 0, `@${w} text painted into neighbour: ${maxOverlap}px`);
    expect(minSlack >= 0, `@${w} text past its own column: ${minSlack}px`);
    console.log(`  @${w} worstOverlap ${maxOverlap} minSlack ${minSlack} sectionH ${m.sectionH} ws ${m.rows[0].ws} icon ${m.rows[0].icon}`);
  }

  console.log('\n--- DE other widths must be unchanged ---');
  for (const w of DE_FIXED) {
    const a = JSON.stringify(before[w].rows);
    const b = JSON.stringify(after[w].rows);
    const same = a === b;
    expect(same, `DE @${w} changed`);
    console.log(`  @${w} ${same ? 'UNCHANGED' : 'CHANGED'} (sectionH ${before[w].sectionH} → ${after[w].sectionH})`);
  }

  // ── English ─────────────────────────────────────────────────────────
  await page.goto(URL_EN, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.dg-trust-badges__inner', { timeout: 90000 });
  await page.waitForTimeout(700);
  const enBefore = {};
  for (const w of EN_ALL) {
    await page.setViewportSize({ width: w, height: 1000 });
    await page.waitForTimeout(180);
    enBefore[w] = await measure(page);
  }
  await inject();
  console.log('\n--- EN must be untouched ---');
  for (const w of EN_ALL) {
    const en = await measure(page);
    const same = JSON.stringify(enBefore[w].rows) === JSON.stringify(en.rows);
    expect(same, `EN @${w} changed`);
    console.log(`  @${w} ${same ? 'UNCHANGED' : 'CHANGED'} (font ${en.rows[0].font}, icon ${en.rows[0].icon}, ws ${en.rows[0].ws})`);
  }

  console.log('\npageerrors:', errors.length ? errors : 'none');
  console.log(fails === 0 ? '\nRESULT: ALL PASS' : `\nRESULT: ${fails} FAILURE(S)`);
  await browser.close();
  process.exit(fails === 0 ? 0 : 1);
})();
