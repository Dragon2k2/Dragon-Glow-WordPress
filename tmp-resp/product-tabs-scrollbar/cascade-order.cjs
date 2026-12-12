/**
 * Is "merge into one @media block" behaviour-neutral? Depends entirely on WHERE
 * the merged block lands. This is a pure CSS-cascade lab test — same markup,
 * same two rule sets, only the ORDER differs.
 *
 * The pair that matters is `.dg-count__short`:
 *   - base rule   `.dg-count__short { display: none; }`        (product.css L152)
 *   - mobile rule `.dg-count__short { display: inline; }`      (inside @media L154)
 * Both have specificity 0,1,0. A media query adds NO specificity, so the later
 * rule wins on source order alone.
 *
 * Order 1 = current file layout (base first, media after)  -> short visible on mobile
 * Order 2 = media grouped earlier, base after             -> short hidden on mobile
 *
 * Order 2 reproduces exactly what "gather all @media blocks into one place" does
 * whenever that place is not the end of the file.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/cascade-order.cjs
 */
const { chromium } = require('playwright');

const MARKUP = `
<div class="dg-count">
  <span class="dg-count__full">9,370,591 verified reviews</span>
  <span class="dg-count__short">9.4M verified reviews</span>
</div>
<div id="probe"></div>`;

const BASE = `.dg-count__short { display: none; }`;
const MEDIA = `@media (max-width: 767px) {
  .dg-count__full  { display: none; }
  .dg-count__short { display: inline; }
}`;

async function run(browser, label, css, width) {
  const page = await browser.newPage();
  await page.setViewportSize({ width, height: 200 });
  await page.setContent(
    `<!doctype html><html><head><style>${css}</style></head><body>${MARKUP}</body></html>`
  );
  const r = await page.evaluate(() => {
    const full = document.querySelector('.dg-count__full');
    const short = document.querySelector('.dg-count__short');
    const vis = (el) => getComputedStyle(el).display !== 'none';
    // What the user actually sees / a screen reader announces:
    const shown = [full, short].filter(vis).map((e) => e.textContent.trim());
    return {
      fullShown: vis(full),
      shortShown: vis(short),
      presented: shown,
      // Was anything painted at all?
      textPainted: shown.length > 0,
    };
  });
  console.log(
    `  ${label} @${String(width).padEnd(4)} full=${String(r.fullShown).padEnd(5)} short=${String(r.shortShown).padEnd(5)} ` +
      `=> shows ${r.textPainted ? '"' + r.presented.join('" / "') + '"' : 'NOTHING'}`
  );
  await page.close();
  return r;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  console.log('=== Order 1: base rule first, @media after (current product.css) ===');
  const o1m = await run(browser, 'order1', `${BASE}\n${MEDIA}`, 390);
  const o1d = await run(browser, 'order1', `${BASE}\n${MEDIA}`, 1280);

  console.log('\n=== Order 2: @media grouped BEFORE the base rule ===');
  const o2m = await run(browser, 'order2', `${MEDIA}\n${BASE}`, 390);
  const o2d = await run(browser, 'order2', `${MEDIA}\n${BASE}`, 1280);

  console.log('\n=== Verdict ===');
  const ok1 = o1m.textPainted && o1m.shortShown && o1d.textPainted && o1d.fullShown;
  console.log(`  Order 1 correct: ${ok1 ? 'PASS' : 'FAIL'} (mobile shows short, desktop shows full)`);
  const lost = o2m.textPainted === false;
  console.log(
    `  Order 2 on mobile: ${lost ? 'FAIL — the count is INVISIBLE (blank space where the figure belongs)' : 'still visible'}`
  );
  console.log(
    `  => merging is behaviour-neutral only if the merged block stays AFTER every base rule it overrides.`
  );

  await browser.close();
})();
