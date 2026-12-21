/* Report, for each candidate setting, the free pixels left in the badge row
   (hostW - (sum item widths + column gaps)). Positive = fits with that much
   breathing room. Deterministic; no bisect resolution limits.

   Usage: node tmp-resp/product-trust/slack.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

/* width -> candidate rows: [fontPx, colGapPx, iconPx, itemGapPx, label] */
const PLAN = {
	1024: [
		[11, 8, 16, 4, 'current'],
		[10, 4, 12, 2, 'de-10'],
		[10.5, 4, 12, 2, 'de-10.5'],
		[10, 6, 14, 3, 'de-10-loose'],
	],
	1080: [
		[11, 8, 16, 4, 'current'],
		[10, 4, 12, 2, 'de-10'],
		[10.5, 4, 12, 2, 'de-10.5'],
		[10, 6, 14, 3, 'de-10-loose'],
	],
	1099: [
		[11, 8, 16, 4, 'current'],
		[10, 4, 12, 2, 'de-10'],
		[10.5, 4, 12, 2, 'de-10.5'],
		[10, 6, 14, 3, 'de-10-loose'],
	],
	1100: [
		[12, 8, 16, 4, 'current'],
		[11, 4, 12, 2, 'de-11'],
		[11, 6, 14, 3, 'de-11-loose'],
		[10.5, 6, 14, 3, 'de-10.5-loose'],
	],
	1152: [
		[12, 8, 16, 4, 'current'],
		[11, 4, 12, 2, 'de-11'],
		[11, 6, 14, 3, 'de-11-loose'],
		[11.5, 6, 14, 3, 'de-11.5-loose'],
	],
	1199: [
		[12, 8, 16, 4, 'current'],
		[11, 4, 12, 2, 'de-11'],
		[11, 6, 14, 3, 'de-11-loose'],
		[11.5, 6, 14, 3, 'de-11.5-loose'],
	],
	1200: [
		[12, 8, 16, 4, 'current'],
		[11, 4, 12, 2, 'de-11'],
	],
	1279: [
		[12, 8, 16, 4, 'current'],
		[11, 4, 12, 2, 'de-11'],
	],
	1280: [
		[14, 20, 20, 4, 'current'],
		[12, 8, 16, 4, 'de-12'],
		[13, 8, 16, 4, 'de-13'],
		[12.5, 12, 16, 4, 'de-12.5'],
	],
	1366: [
		[14, 20, 20, 4, 'current'],
		[12, 8, 16, 4, 'de-12'],
		[13, 8, 16, 4, 'de-13'],
		[12.5, 12, 16, 4, 'de-12.5'],
	],
	1920: [
		[14, 20, 20, 4, 'current'],
		[12, 8, 16, 4, 'de-12'],
		[13, 8, 16, 4, 'de-13'],
		[12.5, 12, 16, 4, 'de-12.5'],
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
    const rows = new Set(items.map((i) => Math.round(i.getBoundingClientRect().top))).size;
    return { hostW: Math.round(hostW * 10) / 10, sum: Math.round(sum * 10) / 10, rows, slack: Math.round((hostW - sum - gap * (items.length - 1)) * 10) / 10 };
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

	for (const [w, cands] of Object.entries(PLAN)) {
		await page.setViewportSize({ width: Number(w), height: 1000 });
		await page.waitForTimeout(110);
		const hostW = await page.evaluate(() => Math.round(document.querySelector('#product-info .dg-product-trust').getBoundingClientRect().width));
		console.log(`\n@${w} (host ${hostW}px)`);
		for (const [font, gap, icon, itemGap, label] of cands) {
			const r = await page.evaluate(
				([f, g, i, ig]) => {
					window.__apply(f, g, i, ig);
					return window.__slack();
				},
				[font, gap, icon, itemGap]
			);
			const verdict = r.rows === 1 ? (r.slack >= 4 ? 'OK' : 'TIGHT') : 'WRAPS';
			console.log(
				`  ${label.padEnd(14)} font ${String(font).padEnd(5)} gap ${String(gap).padEnd(2)} icon ${String(icon).padEnd(2)} ig ${itemGap} ` +
					`→ rows ${r.rows} sum ${r.sum} slack ${String(r.slack).padEnd(6)} ${verdict}`
			);
		}
	}

	await done();
	await browser.close();
})();
