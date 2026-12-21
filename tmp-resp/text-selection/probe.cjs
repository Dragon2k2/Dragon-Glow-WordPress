/* Which text can the user actually highlight today?
   Real mouse drag (not getSelection()), because the Selection API ignores
   `user-select: none` — only a real drag proves the browser refuses.

   For each target it reports:
     - computed user-select on the element
     - whether a drag across its glyphs produced a non-empty selection

   Usage: node tmp-resp/text-selection/probe.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, baseURL } = require('../lib/target.cjs');

const PAGES = [
	{ name: 'home', path: '/' },
	{ name: 'shop', path: '/shop/' },
	{ name: 'product', path: '/product/blushbloome-petal-blush/' },
	{ name: 'cart', path: '/cart/' },
	{ name: 'checkout', path: '/checkout/' },
	{ name: 'account', path: '/my-account/' },
	{ name: 'help-center', path: '/help-center/' },
];

/* Elements that carry user-facing numbers or copy inside a control. */
const TARGETS = [
	['product price', '#product-info .price .woocommerce-Price-amount'],
	['add-to-cart label', '#product-info .single_add_to_cart_button'],
	['buy-now label', '#product-info .dg-buy-now-btn'],
	['trust badge text', '#product-info .dg-product-trust__item:first-child span:last-child'],
	['qty value', '#product-info .quantity .qty'],
	['review count', '#product-info [class*="review"], #product-info .dg-rating-count'],
	['shop card price', '.dg-shop-card .woocommerce-Price-amount, #dg-shop-grid .price'],
	['shop card title', '#dg-shop-grid h2, #dg-shop-grid h3, .dg-shop-card h3'],
	['nav link label', '.header-nav .dg-nav-primary a, .header-nav nav a'],
	['language switch', '.dg-language-switch__label'],
	['cart subtotal', '.cart_totals .amount, .cart-subtotal .amount'],
	['checkout total', '.order-total .amount, .dg-checkout-total .amount'],
	['account order row', '.woocommerce-orders-table__cell'],
	['order number', '.woocommerce-orders-table__cell-order-number a'],
	['page h1', 'main h1'],
	['paragraph copy', 'main p'],
];

async function probeOne(page, selector) {
	const el = page.locator(selector).first();
	if ((await el.count()) === 0) return null;
	const box = await el.boundingBox();
	if (!box || box.width < 12 || box.height < 8) return null;

	const meta = await el.evaluate((node) => {
		const cs = getComputedStyle(node);
		return {
			userSelect: cs.userSelect,
			tag: node.tagName.toLowerCase(),
			text: (node.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48),
		};
	});

	/* Drag from the left edge of the glyph box to the right edge, slightly above
	   the baseline center so we cross the text and not just the padding. */
	await page.evaluate(() => window.getSelection().removeAllRanges());
	const y = box.y + box.height / 2;
	await page.mouse.move(box.x + 2, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width - 2, y, { steps: 8 });
	await page.mouse.up();
	const selected = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
	await page.evaluate(() => window.getSelection().removeAllRanges());

	return { ...meta, selected, ok: selected.length > 0 };
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	console.log(`base ${baseURL}\n`);
	let blocked = 0;
	let total = 0;

	for (const p of PAGES) {
		const { page, done } = await openPage(browser, { path: p.path, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(400);
		console.log(`── ${p.name} (${p.path})`);
		for (const [label, sel] of TARGETS) {
			const r = await probeOne(page, sel);
			if (!r) continue;
			total += 1;
			if (!r.ok) blocked += 1;
			const tag = `[${r.userSelect}]`.padEnd(12);
			console.log(
				`   ${r.ok ? 'SELECTABLE' : 'BLOCKED   '} ${tag} ${label.padEnd(20)} <${r.tag}> "${r.text}"` +
					(r.ok ? '' : '  ← drag produced nothing')
			);
		}
		await done();
		console.log('');
	}

	console.log(`Totals: ${blocked}/${total} text targets cannot be highlighted.`);
	await browser.close();
})();
