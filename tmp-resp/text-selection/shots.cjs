/* Before/after visual proof of text selection.

   Captures the same region twice: once clean, once with a drag selection over
   the numbers, so the highlight is visible in the image.

   Usage: node tmp-resp/text-selection/shots.cjs
*/
'use strict';

const path = require('path');
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const OUT = __dirname;

async function shot(browser, { file, page: path_, selector, clipHeight = 220 }) {
	const { page, done } = await openPage(browser, { path: path_, width: 1440, waitFor: 'body' });
	await page.waitForTimeout(800);

	const el = page.locator(selector).first();
	if ((await el.count()) === 0) {
		console.log(`   (skip) ${file} — selector absent`);
		await done();
		return;
	}
	await el.scrollIntoViewIfNeeded();
	await page.waitForTimeout(300);

	const box = await el.boundingBox();
	const clip = {
		x: Math.max(0, box.x - 30),
		y: Math.max(0, box.y - 20),
		width: Math.min(1300, box.width + 60),
		height: Math.min(clipHeight, box.height + 40),
	};

	await page.screenshot({ path: path.join(OUT, `${file}-clean.png`), clip });

	/* Drag across the element's text run to reveal the highlight. */
	await page.evaluate(() => window.getSelection().removeAllRanges());
	const y = box.y + box.height / 2;
	await page.mouse.move(box.x + 4, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width - 4, y, { steps: 20 });
	await page.mouse.up();
	await page.waitForTimeout(200);
	await page.screenshot({ path: path.join(OUT, `${file}-selected.png`), clip });

	console.log(`   ${file}: clean + selected saved`);
	await done();
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	await shot(browser, { file: 'price', page: '/product/blushbloome-petal-blush/', selector: 'main .woocommerce-Price-amount.amount' });
	await shot(browser, { file: 'trust', page: '/product/blushbloome-petal-blush/', selector: '#product-info .dg-product-trust' });
	await shot(browser, { file: 'cart', page: '/shop/', selector: 'main .woocommerce-Price-amount.amount' });
	await browser.close();
})();
