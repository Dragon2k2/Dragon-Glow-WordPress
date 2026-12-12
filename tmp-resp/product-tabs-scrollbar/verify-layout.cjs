/**
 * GREEN probe: inject the CSS from DISK (the files that will ship) plus the
 * exact PHP-generated labels, then measure the real layout at every viewport.
 *
 * Why inject instead of waiting for a deploy: the live host is a separate
 * deployment and has no sync script in this repo, so the live HTML still has
 * the old markup. This harness proves the shipped CSS + shipped markup behave
 * correctly together, using the live page as a faithful DOM/paint host
 * (real web fonts, real Tailwind runtime, real ancestor layout).
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/verify-layout.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = path.resolve(__dirname, '../../wp-content/themes/dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev/product/browluxe-define-brow-mascara/';
const CB = Date.now();

const VIEWPORTS = [
  { w: 320, kind: 'mobile' },
  { w: 360, kind: 'mobile' },
  { w: 375, kind: 'mobile' },
  { w: 390, kind: 'mobile' },
  { w: 414, kind: 'mobile' },
  { w: 639, kind: 'mobile' },
  { w: 767, kind: 'mobile' },
  { w: 768, kind: 'tablet' },
  { w: 834, kind: 'tablet' },
  { w: 1024, kind: 'tablet' },
  { w: 1280, kind: 'desktop' },
  { w: 1440, kind: 'desktop' },
];

let pass = 0;
let fail = 0;
const failures = [];

function check(name, ok, detail) {
  if (ok) pass++;
  else {
    fail++;
    failures.push(`${name} :: ${detail || ''}`);
  }
}

(async () => {
  const labels = JSON.parse(
    require('child_process')
      .execSync('php tmp-resp/product-tabs-scrollbar/dump-labels.php', {
        cwd: path.resolve(__dirname, '../..'),
        encoding: 'utf8',
        maxBuffer: 10 * 1024 * 1024,
      })
      .trim()
  );

  const cssFiles = [
    path.join(THEME, 'style.css'),
    path.join(THEME, 'assets/css/product.css'),
  ];
  const cssText = cssFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n\n');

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

    // Inject the shipped CSS LAST so it wins over the deployed (stale) copies,
    // exactly as a fresh deploy plus DG_VERSION bump would.
    await page.addStyleTag({ content: cssText });

    // Replace the stale markup with the exact markup PHP now produces.
    await page.evaluate(
      ({ labels }) => {
        const a = document.querySelector('#product-info a[href="#product-tabs"]');
        a.innerHTML = '&nbsp;(' + labels.header + ')';

        const nav = document.querySelector('#product-tabs nav[role="tablist"]');
        const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
        tabs[tabs.length - 1].innerHTML = labels.tab;

        // Summary card uses the same helper output; keep both in sync.
        const summary = document.querySelector('#tab-reviews .dg-product-review-card');
        const span = summary.querySelector('.dg-stars span:last-child');
        if (span) span.innerHTML = '&nbsp;(' + labels.header + ')';
      },
      { labels: labels[lang] }
    );

    console.log(`\n===== ${lang.toUpperCase()} =====`);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.w, height: 900 });
      await page.waitForTimeout(140);

      const m = await page.evaluate(() => {
        const a = document.querySelector('#product-info a[href="#product-tabs"]');
        const nav = document.querySelector('#product-tabs nav[role="tablist"]');
        const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
        const last = tabs[tabs.length - 1];
        const vis = (el) => el && getComputedStyle(el).display !== 'none';

        const variant = (scope) => {
          const f = scope.querySelector('.dg-count__full');
          const s = scope.querySelector('.dg-count__short');
          if (!f && !s) return 'plain';
          if (vis(f) && !vis(s)) return 'full';
          if (vis(s) && !vis(f)) return 'short';
          return 'both/none';
        };

        const range = document.createRange();
        range.selectNodeContents(a);
        const tops = new Set();
        for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.top));
        const ar = a.getBoundingClientRect();
        const row = a.parentElement.getBoundingClientRect();

        const navBox = nav.getBoundingClientRect();
        const lastR = last.getBoundingClientRect();

        return {
          headerVariant: variant(a),
          tabVariant: variant(last),
          headerLines: tops.size,
          headerFit: ar.right <= row.right + 1,
          headerClip: Math.max(0, Math.round(ar.right - row.right)),
          tabText: last.textContent.replace(/\s+/g, ' ').trim(),
          stripOverflow: nav.scrollWidth - nav.clientWidth,
          lastClipped: lastR.right > navBox.right + 1,
          lastGapToEdge: Math.round(navBox.right - lastR.right),
          gap: getComputedStyle(nav).columnGap,
          docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });

      const expect = vp.w >= 768 ? 'full' : 'short';
      console.log(
        `${lang}@${vp.w} ${vp.kind.padEnd(7)} header ${m.headerVariant.padEnd(5)} ${m.headerLines}L clip ${m.headerClip}px | ` +
          `tab "${m.tabText}" [${m.tabVariant}] | over ${m.stripOverflow} edge ${m.lastGapToEdge}px gap ${m.gap} docOver ${m.docOverflow}`
      );

      check(`${lang}@${vp.w} header variant ${expect}`, m.headerVariant === expect, m.headerVariant);
      check(`${lang}@${vp.w} tab variant ${expect}`, m.tabVariant === expect, m.tabVariant);
      check(`${lang}@${vp.w} header on one line`, m.headerLines === 1, `${m.headerLines} lines`);
      check(`${lang}@${vp.w} header not clipped`, m.headerFit, `clip ${m.headerClip}px`);
      check(`${lang}@${vp.w} strip cannot travel`, m.stripOverflow === 0, `over ${m.stripOverflow}px`);
      check(`${lang}@${vp.w} last tab not clipped`, !m.lastClipped, `edge ${m.lastGapToEdge}px`);
      check(`${lang}@${vp.w} no document overflow`, m.docOverflow === 0, `docOver ${m.docOverflow}px`);

      if (vp.w >= 768) {
        // The full figure is what tablet/desktop must show — seven digits.
        check(`${lang}@${vp.w} full figure has 7 digits`, /[0-9][.,][0-9]{3}[.,][0-9]{3}/.test(m.tabText), m.tabText);
      } else {
        check(`${lang}@${vp.w} short figure used`, /[0-9][.,][0-9]M/.test(m.tabText), m.tabText);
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
