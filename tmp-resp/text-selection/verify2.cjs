/* Verify text selection using the ACTUAL glyph box.

   Element boundingBox() is unreliable here: a button whose first child is a
   Material Symbols ligature, or a label that wraps a checkbox input, has a box
   that starts on the icon/input rather than on the words. Dragging from the
   box edge then lands on the wrong node and reports a false BLOCKED.

   So: locate the deepest text node, measure it with Range.getBoundingClientRect()
   (the true glyph box), and drag inside THAT.

   Verdicts
     SELECT   drag started inside the words produced a selection
     CROSS    only a drag started on the preceding sibling and passing through
              produced one (browser refuses to start inside <button>/<a href>)
     BLOCKED  neither

   Usage: node tmp-resp/text-selection/verify2.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, baseURL } = require('../lib/target.cjs');

const GROUPS = [
	{
		page: '/product/blushbloome-petal-blush/',
		targets: [
			['price amount', 'main .woocommerce-Price-amount.amount', 'SELECT'],
			['h1 title', 'main h1', 'SELECT'],
			['trust badge 1', '#product-info .dg-product-trust__item', 'SELECT'],
			['add-to-cart label', 'main .single_add_to_cart_button', 'CROSS'],
			['buy-now label', 'main .dg-buy-now-btn', 'CROSS'],
			['tab label', 'main .dg-tab-btn', 'CROSS'],
			['qty input', 'main .quantity input.qty', 'SELECT'],
		],
	},
	{
		page: '/shop/',
		targets: [
			['card price', '.dg-shop-card .woocommerce-Price-amount.amount', 'SELECT'],
			['card title', '.dg-product-name', 'SELECT'],
			['nav link', '.header-nav .dg-nav-primary a', 'CROSS'],
			['filter trigger', '.dg-filter-trigger', 'CROSS'],
			['quick add btn', '.dg-add-to-cart', 'CROSS'],
			['filter heading', '.dg-filter-glass-heading', 'SELECT'],
		],
	},
	{
		page: '/my-account/',
		targets: [
			['brand title', '.dg-account-auth__brand-title', 'SELECT'],
			['login title', '.dg-login__title', 'SELECT'],
			['checkbox label', '.dg-account-checkbox', 'SELECT'],
			['submit label', '.dg-login__submit', 'CROSS'],
		],
	},
	{
		page: '/',
		targets: [
			['hero heading', 'main h1', 'SELECT'],
			['trust badge title', '.dg-trust-badges__title', 'SELECT'],
			['body copy', 'main p', 'SELECT'],
			['footer copy', '.footer-main p', 'SELECT'],
		],
	},
];

/* Returns the glyph rect of the deepest text node inside `selector`. */
async function textRect(page, selector) {
	return page.evaluate((sel) => {
		const host = document.querySelector(sel);
		if (!host) return null;
		const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
		let best = null;
		let node;
		while ((node = walker.nextNode())) {
			if (!node.nodeValue || !node.nodeValue.trim()) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const r = range.getBoundingClientRect();
			if (r.width < 4 || r.height < 6) continue;
			if (!best || r.width * r.height > best.w * best.h) {
				best = {
					x: r.x,
					y: r.y,
					w: r.width,
					h: r.height,
					text: node.nodeValue.trim().replace(/\s+/g, ' ').slice(0, 36),
				};
			}
		}
		if (!best) return null;
		const hostRect = host.getBoundingClientRect();
		return { ...best, hostX: hostRect.x, hostY: hostRect.y, hostW: hostRect.width, tag: host.tagName.toLowerCase() };
	}, selector);
}

async function dragX(page, x1, x2, y) {
	await page.evaluate(() => window.getSelection().removeAllRanges());
	await page.mouse.move(x1, y);
	await page.mouse.down();
	await page.mouse.move(x2, y, { steps: 12 });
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

	for (const group of GROUPS) {
		const { page, done } = await openPage(browser, { path: group.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		console.log(`── ${group.page}`);

		for (const [label, selector, expect] of group.targets) {
			const rect = await textRect(page, selector);
			if (!rect) {
				console.log(`   (skip)   ${label.padEnd(20)} no measurable text node`);
				continue;
			}
			const y = rect.y + rect.h / 2;

			/* Drag inside the words, offset 2px from each glyph edge. */
			let verdict = null;
			let evidence = await dragX(page, rect.x + 2, rect.x + rect.w - 2, y);
			if (evidence) verdict = 'SELECT';

			if (!verdict) {
				/* Start 20px to the left of the words and drag through them. */
				const startX = Math.max(4, rect.x - 20);
				evidence = await dragX(page, startX, rect.x + rect.w * 0.9, y);
				if (evidence) verdict = 'CROSS';
			}
			if (!verdict) {
				verdict = 'BLOCKED';
				evidence = '';
			}

			const ok = expect === 'ANY' ? verdict !== 'BLOCKED' : verdict === expect;
			checked += 1;
			if (!ok) fails += 1;
			const us = await page.evaluate((sel) => getComputedStyle(document.querySelector(sel)).userSelect, selector);
			console.log(
				`   ${ok ? 'PASS' : 'FAIL'} ${verdict.padEnd(8)} <${rect.tag}> [${us.padEnd(5)}] ${label.padEnd(20)} ` +
					`${JSON.stringify((evidence || '').slice(0, 32))}`
			);
		}
		await done();
		console.log('');
	}

	console.log(`${fails === 0 ? 'RESULT: ALL PASS' : `RESULT: ${fails} FAILURE(S)`} — ${checked - fails}/${checked} as expected`);
	await browser.close();
	process.exit(fails === 0 ? 0 : 1);
})();
