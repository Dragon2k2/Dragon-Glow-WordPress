/* Pick the final per-band metrics for the German badge row. Holds the item gap
   (icon ↔ label) at its current 4px unless that cannot reach 10px of slack, so
   the fix stays as small as possible.

   Usage: node tmp-resp/product-trust/probe-final-values.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const BANDS = {
	1024: [
		[10, 6, 14, 4],
		[10, 6, 14, 3],
		[10, 4, 14, 4],
		[9.75, 6, 16, 4],
	],
	1099: [
		[10, 6, 14, 4],
		[10, 6, 14, 3],
		[10, 4, 14, 4],
		[9.75, 6, 16, 4],
	],
	1100: [
		[11, 6, 14, 4],
		[11, 6, 14, 3],
		[11, 8, 14, 4],
	],
	1152: [
		[11, 6, 14, 4],
		[11, 6, 14, 3],
		[11, 8, 14, 4],
	],
	1199: [
		[11, 6, 14, 4],
		[11, 6, 14, 3],
		[11, 8, 14, 4],
	],
	1280: [
		[13, 8, 16, 4],
		[13, 12, 16, 4],
		[12.5, 12, 16, 4],
	],
	1920: [
		[13, 8, 16, 4],
		[13, 12, 16, 4],
		[12.5, 12, 16, 4],
	],
};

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
      hostW: Math.round(hostW * 10) / 10,
      rows: new Set(items.map((i) => Math.round(i.getBoundingClientRect().top))).size,
      slack: Math.round((hostW - sum - gap * (items.length - 1)) * 10) / 10,
      labelH: Math.round(items[0].getBoundingClientRect().height * 10) / 10,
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

	for (const [w, cands] of Object.entries(BANDS)) {
		await page.setViewportSize({ width: Number(w), height: 1000 });
		await page.waitForTimeout(110);
		console.log(`\n@${w}`);
		for (const [font, gap, icon, ig] of cands) {
			const r = await page.evaluate(
				([f, g, i, g2]) => {
					window.__apply(f, g, i, g2);
					return window.__slack();
				},
				[font, gap, icon, ig]
			);
			const ok = r.rows === 1 && r.slack >= 10;
			console.log(
				`  font ${String(font).padEnd(5)} gap ${String(gap).padEnd(2)} icon ${String(icon).padEnd(2)} ig ${ig}` +
					` → rows ${r.rows} slack ${String(r.slack).padEnd(6)} itemH ${r.labelH} ${ok ? 'PASS' : 'no'}`
			);
		}
	}

	await done();
	await browser.close();
})();
