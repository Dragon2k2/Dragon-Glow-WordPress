/**
 * Cross-product + regression sweep for the mobile tab-strip change.
 *
 * 1. Product matrix: every product link found on /shop/ that actually renders
 *    #product-tabs, in EN and DE, at 320/390/767/768/1024. For each: tab
 *    count, overflow, real travel, painted bar.
 * 2. Regression on the SAME single-product page: the gallery thumbnail strip
 *    (`.custom-scrollbar`) must keep its branded bar at every width — the new
 *    mobile block is scoped to `.dg-tab-nav`, so nothing else may inherit it.
 * 3. Regression elsewhere: homepage carousel (#dg-carousel) and shop filter
 *    dropdown must be unchanged.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/sweep-products.cjs
 */
const { chromium, devices } = require('playwright');

const HOST = 'https://dragonglow.freehosting.dev';
const CB = `cb=${Date.now()}`;
const WIDTHS = [320, 390, 767, 768, 1024];

async function measurePage(page) {
  return page.evaluate(() => {
    const nav = document.querySelector('#product-tabs nav[role="tablist"]');
    if (!nav) return null;
    const cs = getComputedStyle(nav);
    const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
    const box = nav.getBoundingClientRect();
    const before = nav.scrollLeft;
    nav.scrollLeft = 9999;
    const travelled = Math.round(nav.scrollLeft);
    nav.scrollLeft = before;
    const clipped = tabs
      .filter((b) => {
        const r = b.getBoundingClientRect();
        return r.left < box.left - 1 || r.right > box.right + 1;
      })
      .map((b) => b.textContent.trim());

    // Sibling scrollbars on the same page (must be untouched by the change).
    const thumbs = document.querySelector('.dg-product-thumbnails');
    const others = [];
    for (const [sel, name] of [
      ['.dg-product-thumbnails', 'gallery-thumbs'],
      ['.dg-filter-dropdown', 'shop-filter-dropdown'],
      ['#dg-carousel', 'home-carousel'],
    ]) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const s = getComputedStyle(el);
      const bar = getComputedStyle(el, '::-webkit-scrollbar');
      others.push({
        name,
        cls: el.className.includes('custom-scrollbar'),
        sw: s.scrollbarWidth,
        barW: bar.width,
        barDisplay: bar.display,
      });
    }

    return {
      count: tabs.length,
      labels: tabs.map((b) => b.textContent.trim().replace(/\s+/g, ' ')).join(' / '),
      clientW: nav.clientWidth,
      over: nav.scrollWidth - nav.clientWidth,
      travelled,
      clipped,
      sw: cs.scrollbarWidth,
      barSpace: nav.offsetHeight - nav.clientHeight,
      hasClass: nav.classList.contains('dg-tab-nav'),
      thumbSW: thumbs ? getComputedStyle(thumbs).scrollbarWidth : null,
      others,
      docOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();
  const errors = [];
  let fail = 0;

  // --- discover products --------------------------------------------------
  const shop = await ctx.newPage();
  await shop.goto(`${HOST}/shop/?${CB}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await shop.waitForTimeout(1200);
  const hrefs = await shop.evaluate(() =>
    [...new Set([...document.querySelectorAll('a[href*="/product/"]')].map((a) => a.getAttribute('href')))].slice(0, 12)
  );
  await shop.close();
  console.log(`discovered ${hrefs.length} product links\n`);

  const withTabs = [];
  for (const href of hrefs) {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    const u = href.startsWith('http') ? href : HOST + href;
    try {
      await p.goto(`${u}?${CB}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 15000 });
      withTabs.push(u.split('/product/')[1].replace(/\/$/, ''));
    } catch (_) {
      // product without the tabs section — nothing to check
    }
    await p.close();
  }
  console.log(`products with #product-tabs: ${withTabs.join(', ') || 'none'}\n`);

  // --- per-product matrix -------------------------------------------------
  for (const slug of withTabs) {
    for (const loc of ['en', 'de']) {
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(`${slug}: ${e.message}`));
      const url = `${HOST}/product/${slug}/?${loc === 'de' ? 'dg_lang=de&' : ''}${CB}`;
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await p.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 60000 });

      for (const w of WIDTHS) {
        await p.setViewportSize({ width: w, height: 900 });
        await p.waitForTimeout(160);
        const m = await measurePage(p);
        if (!m) {
          fail++;
          console.log(`  FAIL ${slug} ${loc}@${w}: tablist vanished`);
          continue;
        }
        const line =
          `${slug.slice(0, 14)} ${loc}@${w}: ${m.count} tabs client ${m.clientW} over ${m.over} ` +
          `travel ${m.travelled} sw=${m.sw} barSpace ${m.barSpace}`;
        console.log(`${line} | ${m.labels}`);

        if (!m.hasClass) {
          fail++;
          console.log(`  FAIL ${slug} ${loc}@${w}: .dg-tab-nav missing (stale HTML? cache)`);
        }
        if (w <= 767) {
          if (m.sw !== 'none' || m.barSpace !== 0) {
            fail++;
            console.log(`  FAIL ${slug} ${loc}@${w}: bar still there (sw=${m.sw}, space ${m.barSpace})`);
          }
          if (m.over > 0 || m.travelled > 0) {
            fail++;
            console.log(`  FAIL ${slug} ${loc}@${w}: strip still travels ${m.travelled}px (${m.count} tabs)`);
          }
        } else if (m.sw === 'none') {
          fail++;
          console.log(`  FAIL ${slug} ${loc}@${w}: non-mobile lost the branded bar`);
        }
        if (m.clipped.length) {
          fail++;
          console.log(`  FAIL ${slug} ${loc}@${w}: clipped ${m.clipped.join(', ')}`);
        }
        if (m.docOverflow) {
          fail++;
          console.log(`  FAIL ${slug} ${loc}@${w}: document overflows`);
        }
        // Regression: the gallery thumbnail strip keeps its own bar.
        if (m.thumbSW === 'none') {
          fail++;
          console.log(`  FAIL ${slug} ${loc}@${w}: gallery thumbnails lost their scrollbar-width`);
        }
      }
      await p.close();
    }
  }

  // --- regression: other pages untouched ---------------------------------
  for (const [name, path, sel] of [
    ['home', '/', '#dg-carousel'],
    ['shop', '/shop/', '.dg-filter-dropdown'],
  ]) {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await p.goto(`${HOST}${path}?${CB}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(1200);
    for (const w of [390, 768, 1280]) {
      await p.setViewportSize({ width: w, height: 900 });
      await p.waitForTimeout(200);
      const r = await p.evaluate((s) => {
        const el = document.querySelector(s);
        if (!el) return { missing: true };
        const cs = getComputedStyle(el);
        return { sw: cs.scrollbarWidth, cls: el.className };
      }, sel);
      if (r.missing) {
        console.log(`${name}@${w}: ${sel} not present (skipped)`);
        continue;
      }
      // #dg-carousel is intentionally bar-less (main.css sets scrollbar-width: none).
      const expectNone = sel === '#dg-carousel';
      console.log(`${name}@${w}: ${sel} scrollbar-width=${r.sw}${expectNone ? ' (bar-less by design)' : ''}`);
      if (!expectNone && r.sw === 'none') {
        fail++;
        console.log(`  FAIL ${name}@${w}: ${sel} lost its scrollbar`);
      }
    }
    await p.close();
  }

  console.log(errors.length ? `pageerror: ${[...new Set(errors)].slice(0, 3).join(' | ')}` : 'no pageerror');
  console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
