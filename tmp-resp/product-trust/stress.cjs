/* Stress the fix: replace the German amount with longer hypothetical values and
   confirm the row still holds. Catches "it fits today at this exchange rate"
   fixes that break on the next fluctuation.

   Usage: node tmp-resp/product-trust/stress.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const VARIANTS = ['70,07 €', '123,45 €', '1.234,56 €', '12.345,67 €'];
const WIDTHS = [1024, 1040, 1080, 1099, 1100, 1120, 1152, 1199, 1200, 1279, 1280, 1366, 1920];

/* Candidates under consideration: [label, font, colGap, icon, iconGap] */
const CANDS = [
	['A current plan', null], // uses the real CSS
	['B wide 13/12', 13, 12, 16, 4],
	['C wide 12.5/12', 12.5, 12, 16, 4],
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const { page, done } = await openPage(browser, {
		lang: 'de',
		path: '/product/blushbloome-petal-blush/',
		width: 1280,
		waitFor: '#product-info .dg-product-trust',
	});

	for (const variant of VARIANTS) {
		console.log(`\n===== amount "${variant}" =====`);
		await page.evaluate((v) => {
			const item = document.querySelectorAll('#product-info .dg-product-trust__item')[0];
			item.lastElementChild.textContent = `Kostenloser Versand ab ${v}`;
		}, variant);

		for (const w of WIDTHS) {
			await page.setViewportSize({ width: w, height: 1000 });
			await page.waitForTimeout(110);
			const r = await page.evaluate(() => {
				const host = document.querySelector('#product-info .dg-product-trust');
				const items = [...host.querySelectorAll('.dg-product-trust__item')];
				const hostW = host.getBoundingClientRect().width;
				const sum = items.reduce((s, i) => s + i.getBoundingClientRect().width, 0);
				const gap = parseFloat(getComputedStyle(host).columnGap) || 0;
				return {
					rows: new Set(items.map((i) => Math.round(i.getBoundingClientRect().top))).size,
					slack: Math.round((hostW - sum - gap * 2) * 10) / 10,
					font: getComputedStyle(items[0]).fontSize,
				};
			});
			const verdict = r.rows === 1 ? (r.slack >= 10 ? 'PASS' : 'TIGHT') : 'WRAPS';
			console.log(`  @${String(w).padEnd(5)} rows ${r.rows} slack ${String(r.slack).padEnd(7)} font ${r.font.padEnd(6)} ${verdict}`);
		}
	}

	await done();
	await browser.close();
})();
