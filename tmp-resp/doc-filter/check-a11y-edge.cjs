const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  let pass = 0, fail = 0;
  const chk = (n, ok, d) => { if (ok) pass++; else { fail++; console.log('FAIL', n, JSON.stringify(d)); } };

  // 1. Reduced motion must not change the filter result.
  const ctx1 = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const p1 = await ctx1.newPage();
  await p1.goto('file:///' + path.join(__dirname, 'page-terms.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  await p1.fill('#dg-terms-search', 'zzzz'); await p1.waitForTimeout(450);
  const rm = await p1.evaluate(() => ({
    card: !document.getElementById('dg-terms-search-empty').hidden,
    nav: getComputedStyle(document.querySelector('.dg-terms-nav')).display,
    flag: document.querySelector('[data-dg-doc-scope]').getAttribute('data-dg-filter-empty'),
  }));
  chk('reduced-motion: card shown', rm.card === true, rm);
  chk('reduced-motion: nav hidden', rm.nav === 'none', rm);
  chk('reduced-motion: flag set', rm.flag === 'true', rm);
  await ctx1.close();

  // 2. No-JS: the group marker must not hide anything by itself.
  const ctx2 = await b.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
  const p2 = await ctx2.newPage();
  await p2.goto('file:///' + path.join(__dirname, 'page-terms.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  const nj = await p2.evaluate(() => ({
    nav: getComputedStyle(document.querySelector('.dg-terms-nav')).display,
    sidebar: getComputedStyle(document.querySelector('.dg-terms-sidebar')).display,
    links: document.querySelectorAll('.dg-terms-nav-link').length,
  }));
  chk('no-JS: nav still displayed', nj.nav !== 'none', nj);
  chk('no-JS: sidebar still displayed', nj.sidebar !== 'none', nj);
  chk('no-JS: all nav links present', nj.links > 0 && nj.links === 22, nj);
  await ctx2.close();

  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`);
  if (fail) process.exitCode = 1;
})();
