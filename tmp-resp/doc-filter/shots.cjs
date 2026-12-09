const { chromium } = require('playwright');
const path = require('path');

const dir = 'C:/du-an-html/Dragon-Glow-WordPress-main/tmp-resp/doc-filter';
const PAGES = [
  { key: 'terms', input: '#dg-terms-search' },
  { key: 'cookie', input: '#dg-cookie-search' },
  { key: 'privacy', input: '#dg-privacy-search' },
  { key: 'a11y', input: '#dg-a11y-search' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const pg of PAGES) {
    const url = 'file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/');

    // Desktop: rest + zero result
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(dir, `shot-${pg.key}-1280-rest.png`) });

    await page.fill(pg.input, 'zzzqqq');
    await page.waitForTimeout(350);
    await page.locator('.dg-search-empty').scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(dir, `shot-${pg.key}-1280-empty.png`) });
    await page.close();

    // Mobile
    const m = await browser.newPage({ viewport: { width: 390, height: 900 } });
    await m.goto(url, { waitUntil: 'load' });
    await m.waitForTimeout(200);
    await m.screenshot({ path: path.join(dir, `shot-${pg.key}-390-rest.png`) });

    await m.fill(pg.input, 'zzzqqq');
    await m.waitForTimeout(350);
    await m.locator('.dg-search-empty').scrollIntoViewIfNeeded();
    await m.waitForTimeout(150);
    await m.screenshot({ path: path.join(dir, `shot-${pg.key}-390-empty.png`) });
    await m.close();

    console.log('shots for', pg.key);
  }

  await browser.close();
})();
