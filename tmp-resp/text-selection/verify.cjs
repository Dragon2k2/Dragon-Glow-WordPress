/* Verify text selection after removing the blanket `user-select: none`.

   Uses a real mouse drag, and always drags strictly INSIDE the glyph box
   (avoiding the 6px edges where an inline SVG icon or padding can steal the
   pointerdown — that produced false "BLOCKED" readings in the first probe).

   Three verdicts:
     SELECT   drag inside the element produced text  (ideal)
     CROSS    drag from the preceding sibling through the element produced
              text — the browser refuses to START inside <button>/<a href>,
              so this is the maximum achievable there
     BLOCKED  neither worked

   Usage: node tmp-resp/text-selection/verify.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, baseURL } = require('../lib/target.cjs');

/* [label, selector, expectation] */
const CASES = [
	{
		page: '/product/blushbloome-petal-blush/',
		targets: [
			['product price', '#product-info .price .woocommerce-Price-amount', 'SELECT'],
			['trust badge text', '#product-info .dg-product-trust__item:first-child span:last-child', 'SELECT'],
			['short description', '#product-info .woocommerce-product-details__short-description', 'SELECT'],
			['add-to-cart label', '#product-info .single_add_to_cart_button', 'CROSS'],
			['buy-now label', '#product-info .dg-buy-now-btn', 'CROSS'],
			['tab label', '.dg-tab', 'SELECT'],
			['review count', '#product-info [class*="review-count"], #product-info .dg-review-count', 'ANY'],
			['full description', '.dg-product-tab-content p, .dg-product-tabs p', 'SELECT'],
		],
	},
	{
		page: '/shop/',
		targets: [
			['shop card price', '.dg-shop-card .woocommerce-Price-amount, .dg-shop-card .price', 'SELECT'],
			['shop card title', '.dg-shop-card h2, .dg-shop-card h3', 'SELECT'],
			['nav link label', '.header-nav .dg-nav-primary a', 'CROSS'],
			['filter button', '.dg-filter-btn', 'SELECT'],
			['quickadd button', '.dg-shop-card .dg-quick-add, .dg-quickadd-btn', 'CROSS'],
		],
	},
	{
		page: '/my-account/',
		targets: [
			['account heading', 'main h1, main h2', 'SELECT'],
			['account nav label', '.woocommerce-MyAccount-navigation a, .dg-account-nav a', 'CROSS'],
			['checkbox label', '.dg-account-checkbox', 'SELECT'],
		],
	},
	{
		page: '/cart/',
		targets: [
			['cart item name', '.cart_item .product-name a, .dg-cart-item__title', 'ANY'],
			['cart quantity', '.cart_item .qty, .dg-cart-qty', 'SELECT'],
			['subtotal amount', '.cart_totals .amount, .dg-cart-summary .amount', 'SELECT'],
			['checkout button', '.checkout-button, .dg-cart-checkout-btn', 'CROSS'],
		],
	},
	{
		page: '/',
		targets: [
			['hero heading', 'main h1', 'SELECT'],
			['trust badge title', '.dg-trust-badges__title', 'SELECT'],
			['footer meta', '.dg-footer-meta, .footer-main p', 'SELECT'],
		],
	},
];

async function dragInside(page, box) {
	const y = box.y + box.height / 2;
	await page.evaluate(() => window.getSelection().removeAllRanges());
	await page.mouse.move(box.x + 4, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width - 4, y, { steps: 10 });
	await page.mouse.up();
	const s = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
	await page.evaluate(() => window.getSelection().removeAllRanges());
	return s;
}

/* Park the proxy probe just left of the target and drag through it. */
async function dragAcross(page, box) {
	const y = box.y + box.height / 2;
	const startX = Math.max(2, box.x - 30);
	await page.evaluate(() => window.getSelection().removeAllRanges());
	await page.mouse.move(startX, y);
	await page.mouse.down();
	await page.mouse.move(box.x + Math.min(box.width - 4, box.width * 0.9), y, { steps: 14 });
	await page.mouse.up();
	const s = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
	await page.evaluate(() => window.getSelection().removeAllRanges());
	return s;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	console.log(`base ${baseURL}\n`);
	let checked = 0;
	let fails = 0;

	for (const group of CASES) {
		const { page, done } = await openPage(browser, { path: group.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(500);
		console.log(`── ${group.page}`);

		for (const [label, selector, expect] of group.targets) {
			const el = page.locator(selector).first();
			if ((await el.count()) === 0) {
				console.log(`   (skip)   ${label.padEnd(22)} selector not on this page`);
				continue;
			}
			await el.scrollIntoViewIfNeeded().catch(() => {});
			await page.waitForTimeout(90);
			const box = await el.boundingBox();
			if (!box || box.width < 14 || box.height < 10) {
				console.log(`   (skip)   ${label.padEnd(22)} box too small ${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'null'}`);
				continue;
			}

			const inside = await dragInside(page, box);
			let verdict = inside ? 'SELECT' : null;
			let evidence = inside;

			if (!verdict) {
				const across = await dragAcross(page, box);
				if (across) {
					verdict = 'CROSS';
					evidence = across;
				} else verdict = 'BLOCKED';
			}

			const ok = expect === 'ANY' ? verdict !== 'BLOCKED' : verdict === expect;
			checked += 1;
			if (!ok) fails += 1;
			const us = await el.evaluate((n) => getComputedStyle(n).userSelect);
			console.log(
				`   ${ok ? 'PASS' : 'FAIL'} ${verdict.padEnd(8)} [${us.padEnd(5)}] ${label.padEnd(22)} ${JSON.stringify((evidence || '').slice(0, 34))}`
			);
		}
		await done();
		console.log('');
	}

	console.log(`${fails === 0 ? 'RESULT: ALL PASS' : `RESULT: ${fails} FAILURE(S)`} — ${checked - fails}/${checked} targets selectable as expected`);
	await browser.close();
	process.exit(fails === 0 ? 0 : 1);
})();
