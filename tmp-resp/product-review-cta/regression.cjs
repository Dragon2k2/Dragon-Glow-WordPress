/**
 * True regression test: the product HEADER rating row must be IDENTICAL with
 * and without the new mobile rule.
 *
 * An earlier version asserted "header label is 1 line", which fails in German
 * at 320px — but that wrap exists BEFORE this change (measured baseline:
 * "(51 verifizierte Bewertungen)" is already 2 lines at 320px). The correct
 * question is therefore "did my rule change the header?" — so this compares
 * the two states directly instead of against an absolute expectation.
 *
 * Also re-checks the mobile tab strip, since both live in product.css.
 *
 * Usage: node tmp-resp/product-review-cta/regression.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = path.resolve(__dirname, '../../wp-content/themes/dragon-glow');
const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();

const cssText = fs.readFileSync(path.join(THEME, 'assets/css/product.css'), 'utf8');
const WIDTHS = [320, 360, 390, 767, 768, 1024, 1280];

let pass = 0;
const fails = [];
const check = (n, ok, d) => (ok ? pass++ : fails.push(`${n} :: ${d}`));

function measureHeader(page) {
  return page.evaluate(() => {
    const row = document.querySelector('#product-info .dg-stars');
    const label = row.querySelector(':scope > a');
    const stars = row.querySelector(':scope > span.flex');

    const range = document.createRange();
    range.selectNodeContents(label);
    const tops = new Set();
    for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.top));

    const rowBox = row.getBoundingClientRect();
    const starsBox = stars.getBoundingClientRect();
    const labelBox = label.getBoundingClientRect();

    const nav = document.querySelector('#product-tabs nav[role="tablist"]');
    const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
    const last = tabs[tabs.length - 1];
    const navBox = nav.getBoundingClientRect();

    return {
      labelLines: tops.size,
      rowH: Math.round(rowBox.height * 100) / 100,
      starsH: Math.round(starsBox.height * 100) / 100,
      labelW: Math.round(labelBox.width * 100) / 100,
      wrap: getComputedStyle(row).flexWrap,
      rowOverflow: row.scrollWidth - row.clientWidth,
      stripOverflow: nav.scrollWidth - nav.clientWidth,
      lastClipped: last.getBoundingClientRect().right > navBox.right + 1,
      docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  for (const reducedMotion of ['no-preference', 'reduce']) {
    const ctx = await browser.newContext({
      reducedMotion: reducedMotion === 'reduce' ? 'reduce' : 'no-preference',
    });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));

    for (const lang of ['en', 'de']) {
      console.log(`\n--- ${reducedMotion} / ${lang} ---`);
      for (const w of WIDTHS) {
        await page.goto(`${HOST}/product/blushbloome-petal-blush/?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
          waitUntil: 'domcontentloaded',
          timeout: 90000,
        });
        await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
        await page.evaluate(() => document.fonts && document.fonts.ready);
        await page.setViewportSize({ width: w, height: 1200 });
        await page.waitForTimeout(130);

        const before = await measureHeader(page);

        const handle = await page.addStyleTag({ content: cssText });
        await page.waitForTimeout(130);
        const after = await measureHeader(page);
        await handle.evaluate((el) => el.remove());

        const tag = `${reducedMotion}/${lang}@${w}`;
        console.log(
          `  ${w}: header ${before.labelLines}L/${before.rowH}px -> ${after.labelLines}L/${after.rowH}px  ` +
            `(wrap ${before.wrap}->${after.wrap}, W ${before.labelW}->${after.labelW})  strip ${after.stripOverflow}`
        );

        check(`${tag} header unchanged (lines)`, before.labelLines === after.labelLines, `${before.labelLines}->${after.labelLines}`);
        check(`${tag} header unchanged (height)`, Math.abs(before.rowH - after.rowH) < 0.5, `${before.rowH}->${after.rowH}`);
        check(`${tag} header unchanged (width)`, Math.abs(before.labelW - after.labelW) < 0.5, `${before.labelW}->${after.labelW}`);
        check(`${tag} header stays nowrap`, after.wrap === 'nowrap', after.wrap);
        check(`${tag} header no overflow`, after.rowOverflow === 0, `${after.rowOverflow}px`);
        check(`${tag} tab strip no travel`, after.stripOverflow === 0, `${after.stripOverflow}px`);
        check(`${tag} tab last not clipped`, !after.lastClipped, 'clipped');
        check(`${tag} no doc overflow`, after.docOver === 0, `${after.docOver}px`);
      }
      check(`${reducedMotion}/${lang} no page errors`, errs.length === 0, errs.join(' | '));
    }
    await ctx.close();
  }

  await browser.close();
  console.log(`\nRESULT: ${pass} passed, ${fails.length} failed`);
  fails.forEach((f) => console.log('  - ' + f));
  if (fails.length) process.exitCode = 1;
})();
