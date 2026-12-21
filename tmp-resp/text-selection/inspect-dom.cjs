/* Dump the real class names for the elements that carry user-facing copy,
   so the verify harness targets the actual DOM instead of guessed selectors.

   Usage: node tmp-resp/text-selection/inspect-dom.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const PAGES = ['/product/blushbloome-petal-blush/', '/shop/', '/cart/', '/my-account/'];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	for (const path of PAGES) {
		const { page, done } = await openPage(browser, { path, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(500);
		const out = await page.evaluate(() => {
			const cls = (el) => (el.className || '').toString().split(/\s+/).filter(Boolean).join('.');
			const rows = [];
			const add = (kind, el) => {
				if (!el) return;
				const t = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
				if (!t) return;
				rows.push(`${kind.padEnd(10)} ${el.tagName.toLowerCase()}.${cls(el) || '(no class)'} :: ${JSON.stringify(t)}`);
			};
			document.querySelectorAll('main .price, main .woocommerce-Price-amount').forEach((e) => add('price', e));
			document.querySelectorAll('main h1, main h2, main h3').forEach((e) => add('heading', e));
			document.querySelectorAll('main button, main .button, main a.button').forEach((e) => add('button', e));
			document.querySelectorAll('main .add_to_cart_button, main .single_add_to_cart_button, main .dg-buy-now-btn, main .checkout-button').forEach((e) => add('cta', e));
			document.querySelectorAll('.dg-tab, [role="tab"]').forEach((e) => add('tab', e));
			document.querySelectorAll('.dg-filter-btn, .dg-shop-card, .dg-account-checkbox, .dg-account-nav, .woocommerce-MyAccount-navigation a').forEach((e) => add('widget', e));
			document.querySelectorAll('main .quantity input, main .qty, main input.qty').forEach((e) => add('qty', e));
			return rows;
		});
		console.log(`\n══ ${path}`);
		console.log(out.slice(0, 40).join('\n') || '   (none)');
		await done();
	}
	await browser.close();
})();
