/* At the narrowest band (1024px, host 416px), how much font can we keep if we
   squeeze the gaps and icons instead? Wants the largest font with >=10px slack.

   Usage: node tmp-resp/product-trust/max-font.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [1024, 1040, 1080, 1099];
/* [font, colGap, icon, iconGap] */
const CANDS = [
	[10, 4, 14, 3],
	[10.5, 4, 14, 3],
	[10.5, 2, 12, 2],
	[11, 2, 12, 2],
	[11, 0, 12, 2],
	[10.5, 4, 12, 2],
	[10.25, 4, 14, 3],
];

const SETUP = `(() => {
  const host = document.querySelector('#product-info .dg-product-trust');
  const items = [...host.querySelectorAll('.dg-product-trust__item')];
  window.__apply = (font, gap, icon, itemGap) => {
    host.style.columnGap = gap + 'px';
    for (const it of items) {
      it.style.fontSize = font + 'px';
      it.style.gap = itemGap + 'px';
      it.querySelector('.material-symbols-outlined').style.fontSize = icon + 'px';
    }
  };
  window.__slack = () => {
    const hostW = host.getBoundingClientRect().width;
    const sum = items.reduce((s, i) => s + i.getBoundingClientRect().width, 0);
    const gap = parseFloat(getComputedStyle(host).columnGap) || 0;
    return {
      rows: new Set(items.map((i) => Math.round(i.getBoundingClientRect().top))).size,
      slack: Math.round((hostW - sum - gap * 2) * 10) / 10,
      centerGap: Math.round(
        (items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().right) * 10
      ) / 10,
    };
  };
  return true;
})()`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const { page, done } = await openPage(browser, {
		lang: 'de',
		path: '/product/blushbloome-petal-blush/',
		width: 1024,
		waitFor: '#product-info .dg-product-trust',
	});
	await page.evaluate(SETUP);

	for (const w of WIDTHS) {
		await page.setViewportSize({ width: w, height: 1000 });
		await page.waitForTimeout(110);
		console.log(`\n@${w}`);
		for (const [font, gap, icon, ig] of CANDS) {
			const r = await page.evaluate(
				([f, g, i, g2]) => {
					window.__apply(f, g, i, g2);
					return window.__slack();
				},
				[font, gap, icon, ig]
			);
			const ok = r.rows === 1 && r.slack >= 10;
			console.log(
				`  font ${String(font).padEnd(6)} gap ${String(gap).padEnd(2)} icon ${String(icon).padEnd(2)} ig ${ig} → rows ${r.rows} slack ${String(r.slack).padEnd(6)} ${ok ? 'PASS' : 'no'}`
			);
		}
	}
	await done();
	await browser.close();
})();
