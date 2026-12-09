const { chromium } = require('playwright');
const path = require('path');

const dir = 'C:/du-an-html/Dragon-Glow-WordPress-main/tmp-resp/doc-filter';
const PAGES = ['terms', 'cookie', 'privacy', 'a11y'];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  let bad = 0;

  for (const key of PAGES) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto('file:///' + path.join(dir, `page-${key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });

    const data = await page.evaluate(() => {
      const card = document.querySelector('.dg-search-empty');
      card.hidden = false;
      const icon = card.querySelector('.dg-search-empty__icon');
      const title = card.querySelector('.dg-search-empty__title');
      const text = card.querySelector('.dg-search-empty__text');
      const action = card.querySelector('.dg-search-empty__action');
      const barIcon = document.querySelector('.dg-search-field__icon');
      return {
        iconFont: getComputedStyle(icon).fontFamily,
        iconSize: getComputedStyle(icon).fontSize,
        iconColor: getComputedStyle(icon).color,
        barIconFont: getComputedStyle(barIcon).fontFamily,
        titleFont: getComputedStyle(title).fontFamily,
        titleSize: getComputedStyle(title).fontSize,
        titleColor: getComputedStyle(title).color,
        textFont: getComputedStyle(text).fontFamily,
        textColor: getComputedStyle(text).color,
        actionBg: getComputedStyle(action).backgroundColor,
        actionH: Math.round(action.getBoundingClientRect().height),
        cardBg: getComputedStyle(card).backgroundColor,
        cardRadius: getComputedStyle(card).borderRadius,
      };
    });

    const iconOk = /Material Symbols/.test(data.iconFont);
    const barOk = /Material Symbols/.test(data.barIconFont);
    if (!iconOk || !barOk) bad++;
    console.log(key.padEnd(8), JSON.stringify(data));
    console.log('        icon font ok:', iconOk, '| bar icon ok:', barOk);
    await page.close();
  }

  await browser.close();
  console.log(bad === 0 ? '\nGLYPHS OK' : `\nGLYPH PROBLEM in ${bad} page(s)`);
  if (bad) process.exitCode = 1;
})();
