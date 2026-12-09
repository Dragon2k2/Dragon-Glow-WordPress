const { chromium } = require('playwright');
const path = require('path');

const dir = 'C:/du-an-html/Dragon-Glow-WordPress-main/tmp-resp/doc-filter';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  await page.goto('file:///' + path.join(dir, 'page-terms.html').replace(/\\/g, '/'), { waitUntil: 'load' });

  // The mobile dropdown renders <li data-dg-filter-toc><a href="#id">. The
  // desktop sidebar renders <a data-dg-filter-toc>. Both paths must hide.
  const before = await page.evaluate(() => ({
    liTotal: document.querySelectorAll('li[data-dg-filter-toc]').length,
    liHidden: document.querySelectorAll('li[data-dg-filter-toc][hidden]').length,
    aTotal: document.querySelectorAll('a[data-dg-filter-toc]').length,
    aHidden: document.querySelectorAll('a[data-dg-filter-toc][hidden]').length,
  }));

  await page.fill('#dg-terms-search', 'gift');
  await page.waitForTimeout(300);

  const after = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.dg-terms-section'));
    const hiddenIds = items.filter((i) => i.hidden).map((i) => i.id);
    const li = Array.from(document.querySelectorAll('li[data-dg-filter-toc]'));
    const liHidden = li.filter((l) => l.hidden);
    const liShown = li.filter((l) => !l.hidden);
    const liDisplayHidden = liHidden.filter((l) => getComputedStyle(l).display === 'none').length;
    return {
      hiddenSectionIds: hiddenIds,
      visibleSections: items.filter((i) => !i.hidden).length,
      liTotal: li.length,
      liHidden: liHidden.length,
      liHiddenDisplayNone: liDisplayHidden,
      // every visible li must point at a visible section
      liShownTargetsVisible: liShown.every((l) => {
        const href = l.querySelector('a[href^="#"]').getAttribute('href').slice(1);
        const t = document.getElementById(href);
        return t && !t.hidden;
      }),
      aHidden: document.querySelectorAll('a[data-dg-filter-toc][hidden]').length,
      aTotal: document.querySelectorAll('a[data-dg-filter-toc]').length,
    };
  });

  console.log('before:', JSON.stringify(before));
  console.log('after :', JSON.stringify(after));

  const ok =
    after.visibleSections > 0 &&
    after.liHidden > 0 &&
    after.liHiddenDisplayNone === after.liHidden &&
    after.liShownTargetsVisible === true &&
    after.aHidden === after.liHidden;

  console.log(ok ? '\nLI-TOC PATH OK' : '\nLI-TOC PATH FAILED');
  await browser.close();
  if (!ok) process.exitCode = 1;
})();
