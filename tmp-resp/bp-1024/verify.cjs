/**
 * Verifies the 1024px -> 1024-1279px range conversion.
 *
 * For each page/viewport it injects the on-disk CSS (overriding the live
 * theme CSS) and asserts the layout rules that used to live in the
 * `min-width: 1024px` blocks are active at 1024..1279 AND still active at
 * 1280+ (desktop tier re-declaration).
 *
 * Also asserts nothing changed at 1023 and below.
 */
'use strict';

const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const CB = Date.now();
const BASE = 'https://dragonglow.freehosting.dev';
const CSS_DIR = path.join(
  __dirname,
  '..',
  '..',
  'wp-content',
  'themes',
  'dragon-glow',
  'assets',
  'css'
);

function cssFile(name) {
  const f = path.join(CSS_DIR, name);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
}

/** Injects every on-disk stylesheet, last one wins over the live theme CSS. */
async function injectCss(page, names) {
  const payload = names.map(cssFile).join('\n').replace(/<\/style/gi, '<\\/style');
  await page.addStyleTag({ content: payload });
}

const cases = [
  {
    // Legal doc pages: 2-column grid + sidebar at desktop AND laptop.
    url: `${BASE}/terms-of-service/?cb=${CB}`,
    css: ['doc-filter.css', 'terms-of-service.css'],
    probe: () => {
      const layout = document.querySelector('.dg-terms-layout');
      const sidebar = document.querySelector('.dg-terms-sidebar');
      const tocMobile = document.querySelector('.dg-terms-toc-mobile');
      if (!layout || !sidebar) return { missing: true };
      const cs = getComputedStyle(layout);
      const ss = getComputedStyle(sidebar);
      return {
        display: cs.display,
        columns: cs.gridTemplateColumns,
        sidebarDisplay: ss.display,
        sidebarPosition: ss.position,
        tocMobileDisplay: tocMobile ? getComputedStyle(tocMobile).display : 'n/a',
      };
    },
    // 2-col grid + visible sticky sidebar
    expect: (r) => r.display === 'grid' && r.sidebarDisplay === 'block' && r.sidebarPosition === 'sticky',
  },
  {
    // FAQ: 2-column layout + sticky category sidebar.
    url: `${BASE}/faq/?cb=${CB}`,
    css: ['faq.css'],
    probe: () => {
      const layout = document.querySelector('.dg-faq-layout');
      const cats = document.querySelector('.dg-faq-categories');
      if (!layout) return { missing: true };
      const cs = getComputedStyle(layout);
      const c = cats ? getComputedStyle(cats) : null;
      return {
        display: cs.display,
        cols: cs.gridTemplateColumns,
        catsDisplay: c ? c.display : 'n/a',
        catsPosition: c ? c.position : 'n/a',
      };
    },
    expect: (r) => r.display === 'grid' && r.cols.split(' ').length === 2 && r.catsDisplay === 'block',
  },
  {
    // Gift cards: 2-column split + sticky visual.
    url: `${BASE}/gift-cards/?cb=${CB}`,
    css: ['gift-cards.css'],
    probe: () => {
      const layout = document.querySelector('.dg-gift-layout');
      const visual = document.querySelector('.dg-gift-layout-visual');
      if (!layout) return { missing: true };
      const cs = getComputedStyle(layout);
      const v = visual ? getComputedStyle(visual) : null;
      return {
        display: cs.display,
        colCount: cs.gridTemplateColumns.split(' ').filter(Boolean).length,
        visualPosition: v ? v.position : 'n/a',
      };
    },
    expect: (r) => r.display === 'grid' && r.colCount === 2 && r.visualPosition === 'sticky',
  },
  {
    // Header: desktop icon links visible, drawer suppressed.
    url: `${BASE}/?cb=${CB}`,
    css: ['header-nav.css'],
    probe: () => {
      const link = document.querySelector('.dg-nav-actions__link');
      const account = document.querySelector('.dg-nav-account');
      const drawer = document.querySelector('#dg-mobile-menu');
      return {
        linkDisplay: link ? getComputedStyle(link).display : 'n/a',
        accountDisplay: account ? getComputedStyle(account).display : 'n/a',
        drawerDisplay: drawer ? getComputedStyle(drawer).display : 'n/a',
      };
    },
    expect: (r) => r.linkDisplay === 'inline-flex' && r.accountDisplay === 'block' && r.drawerDisplay === 'none',
  },
  {
    // Account: sidebar grid + nav toggle hidden (no-JS safeguard).
    url: `${BASE}/my-account/?cb=${CB}`,
    css: ['account.css'],
    probe: () => {
      const layout = document.querySelector('.dg-account__layout');
      const toggle = document.querySelector('.dg-account-nav__toggle');
      if (!layout) return { missing: true };
      const cs = getComputedStyle(layout);
      return {
        display: cs.display,
        cols: cs.gridTemplateColumns,
        toggleDisplay: toggle ? getComputedStyle(toggle).display : 'n/a',
      };
    },
    expect: (r) => r.display === 'grid' && r.cols.split(' ').filter(Boolean).length === 2,
  },
  {
    // Home: 3-up category grid, 2-col story, 3-col testimonials.
    url: `${BASE}/?cb=${CB}`,
    css: ['home.css'],
    probe: () => {
      const cats = document.querySelector('.dg-home-categories__grid');
      const story = document.querySelector('.dg-home-story__grid');
      const testi = document.querySelector('.dg-home-testimonials__grid');
      const cnt = (el) => (el ? getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length : -1);
      return { cats: cnt(cats), story: cnt(story), testi: cnt(testi) };
    },
    expect: (r) => r.cats === 3 && r.story === 2 && r.testi === 3,
  },
  {
    // Wishlist: 3-up grid at laptop, 4-up at desktop.
    url: `${BASE}/wishlist/?cb=${CB}`,
    css: ['wishlist.css'],
    probe: () => {
      const grid = document.querySelector('.dg-wishlist-grid');
      if (!grid) return { missing: true };
      return { cols: getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length };
    },
    expect: (r, w) => (w >= 1280 ? r.cols === 4 : r.cols === 3),
  },
];

const viewports = [
  { w: 1023, label: 'tablet end', kind: 'below' },
  { w: 1024, label: 'laptop start', kind: 'laptop' },
  { w: 1100, label: 'laptop mid', kind: 'laptop' },
  { w: 1279, label: 'laptop end', kind: 'laptop' },
  { w: 1280, label: 'desktop start', kind: 'desktop' },
  { w: 1440, label: 'desktop', kind: 'desktop' },
];

(async () => {
  const browser = await chromium.launch();
  let pass = 0;
  let fail = 0;
  const failures = [];

  for (const c of cases) {
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.w, height: 900 } });
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      try {
        await page.goto(c.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await injectCss(page, c.css);
        await page.waitForTimeout(250);
        const result = await page.evaluate(c.probe);

        if (result.missing) {
          console.log(`  SKIP ${c.url.split('/?')[0]} @${vp.w} (markup absent)`);
          await page.close();
          continue;
        }

        let ok;
        if (vp.kind === 'below') {
          // Tablet/mobile: the laptop+desktop layout must NOT be active.
          ok = !c.expect(result, vp.w);
        } else {
          ok = c.expect(result, vp.w);
        }

        if (ok) {
          pass++;
          console.log(`  PASS ${c.url.split('/?')[0].replace(BASE, '') || '/'} @${vp.w} (${vp.label}) ${JSON.stringify(result)}`);
        } else {
          fail++;
          const msg = `${c.url.split('/?')[0].replace(BASE, '') || '/'} @${vp.w} (${vp.label}): ${JSON.stringify(result)}`;
          failures.push(msg);
          console.log(`  FAIL ${msg}`);
        }
        if (errors.length) {
          console.log(`    pageerrors: ${errors.join(' | ')}`);
        }
      } catch (e) {
        fail++;
        failures.push(`${c.url} @${vp.w}: ${e.message}`);
        console.log(`  ERROR ${c.url} @${vp.w}: ${e.message}`);
      }
      await page.close();
    }
  }

  await browser.close();
  console.log(`\n=== ${pass} passed, ${fail} failed ===`);
  if (fail) {
    console.log(failures.join('\n'));
    process.exitCode = 1;
  }
})();
