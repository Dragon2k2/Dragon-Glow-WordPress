const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 820 } });
  const p = await ctx.newPage();
  await p.goto('file:///' + path.join(__dirname, 'page-a11y.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  await p.fill('#dg-a11y-search', 'zzzz');
  await p.waitForTimeout(450);
  const r = await p.evaluate(() => {
    const lab = document.querySelector('.dg-accessibility-nav-label');
    const nav = document.querySelector('.dg-accessibility-nav');
    const side = document.querySelector('.dg-accessibility-sidebar');
    const content = document.querySelector('.dg-accessibility-content');
    const box = e => e ? { w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height), display: getComputedStyle(e).display } : null;
    return { label: box(lab), nav: box(nav), sidebar: box(side), content: box(content),
             labelInA11yTree: lab ? !lab.hidden && getComputedStyle(lab).display !== 'none' : null,
             navInA11yTree: nav ? getComputedStyle(nav).display !== 'none' : null };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
