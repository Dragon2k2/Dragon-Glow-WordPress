const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto('file:///' + path.join(__dirname, 'page-terms.html').replace(/\\/g, '/'), { waitUntil: 'load' });
  const r = await p.evaluate(() => ({
    navLinks: document.querySelectorAll('.dg-terms-nav-link').length,
    inSidebar: document.querySelectorAll('.dg-terms-sidebar .dg-terms-nav-link').length,
    tocLinks: document.querySelectorAll('.dg-terms-toc-link').length,
    sections: document.querySelectorAll('.dg-terms-section').length,
    navVisibleInSidebar: Array.from(document.querySelectorAll('.dg-terms-sidebar .dg-terms-nav-link')).filter(a => getComputedStyle(a).display !== 'none').length,
  }));
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
