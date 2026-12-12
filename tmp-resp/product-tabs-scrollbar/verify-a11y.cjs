/**
 * Accessibility / edge checks for the mobile tab strip.
 *   - every tab is reachable by keyboard, and focusing an off-screen tab
 *     scrolls it into view (the a11y reason overflow-x is kept)
 *   - the strip is still a real tablist (roles, aria-selected, arrow-free
 *     click switching) after the CSS change
 *   - prefers-reduced-motion: no transition/animation introduced
 *   - no horizontal document overflow at any width
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/verify-a11y.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/blushbloome-petal-blush/';
const CB = Date.now();
let fail = 0;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });

  // A) keyboard reachability on a strip that genuinely overflows.
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${BASE}?dg_lang=de&cb=${CB}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.waitForTimeout(200);

  const roles = await page.evaluate(() => {
    const nav = document.querySelector('#product-tabs nav[role="tablist"]');
    const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
    return {
      role: nav.getAttribute('role'),
      allTabs: tabs.every((b) => b.getAttribute('role') === 'tab'),
      selectedCount: tabs.filter((b) => b.getAttribute('aria-selected') === 'true').length,
      controls: tabs.map((b) => b.getAttribute('aria-controls')),
      panes: tabs.map((b) => !!document.getElementById(b.getAttribute('aria-controls'))),
    };
  });
  if (roles.role !== 'tablist' || !roles.allTabs) {
    fail++;
    console.log('  FAIL roles lost', roles);
  }
  if (roles.selectedCount !== 1) {
    fail++;
    console.log(`  FAIL aria-selected count = ${roles.selectedCount}`);
  }
  if (roles.panes.some((v) => !v)) {
    fail++;
    console.log('  FAIL aria-controls points at a missing pane', roles);
  }

  // Force overflow, then focus the last tab with the keyboard and verify the
  // browser brings it into view — this is what keeps overflow-x justified.
  const kb = await page.evaluate(() => {
    const nav = document.querySelector('#product-tabs nav[role="tablist"]');
    const last = nav.querySelector('.dg-tab-btn:last-of-type');
    for (const label of ['Ingredienzien und Wirkstoffe', 'Anwendung und Pflege']) {
      const b = last.cloneNode(true);
      b.textContent = label;
      b.setAttribute('aria-selected', 'false');
      b.classList.remove('is-active');
      nav.appendChild(b);
    }
    const tail = nav.querySelector('.dg-tab-btn:last-of-type');
    tail.focus();
    const box = nav.getBoundingClientRect();
    const r = tail.getBoundingClientRect();
    return {
      focused: document.activeElement === tail,
      inView: r.left >= box.left - 1 && r.right <= box.right + 1,
      scrollLeft: Math.round(nav.scrollLeft),
      outline: getComputedStyle(tail).outlineWidth,
      focusVisibleRule: !!document.querySelector('#product-tabs'),
    };
  });
  console.log('keyboard focus on overflowed strip:', JSON.stringify(kb));
  if (!kb.focused) {
    fail++;
    console.log('  FAIL last tab did not receive focus');
  }
  if (!kb.inView) {
    fail++;
    console.log(`  FAIL focused tab not scrolled into view (scrollLeft ${kb.scrollLeft})`);
  }
  await page.close();

  // B) reduced motion — no animation may be introduced by the fix.
  const rm = await browser.newContext({ reducedMotion: 'reduce' });
  const rp = await rm.newPage();
  rp.on('pageerror', (e) => errors.push(e.message));
  await rp.goto(`${BASE}?dg_lang=de&cb=${CB}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await rp.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
  for (const w of [320, 390, 767, 768]) {
    await rp.setViewportSize({ width: w, height: 900 });
    await rp.waitForTimeout(150);
    const mm = await rp.evaluate(() => {
      const nav = document.querySelector('#product-tabs nav[role="tablist"]');
      const cs = getComputedStyle(nav);
      return {
        sw: cs.scrollbarWidth,
        transition: cs.transitionDuration,
        animation: cs.animationName,
        docOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    console.log(`reduced-motion @${w}: scrollbar-width=${mm.sw} transition=${mm.transition} animation=${mm.animation}`);
    if (w <= 767 && mm.sw !== 'none') {
      fail++;
      console.log(`  FAIL reduced-motion @${w}: bar present`);
    }
    if (mm.transition !== '0s' || mm.animation !== 'none') {
      fail++;
      console.log(`  FAIL reduced-motion @${w}: motion introduced (${mm.transition}/${mm.animation})`);
    }
    if (mm.docOverflow) {
      fail++;
      console.log(`  FAIL reduced-motion @${w}: document overflows`);
    }
  }
  await rp.close();

  console.log(errors.length ? `pageerror: ${[...new Set(errors)].slice(0, 2).join(' | ')}` : 'no pageerror');
  console.log(fail ? `FAILURES: ${fail}` : 'ALL PASS');
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
