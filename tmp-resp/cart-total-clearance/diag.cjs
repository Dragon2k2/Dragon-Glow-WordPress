'use strict';

/* Measure the cart grand total price against its glass panel's inner edge. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const MEASURE = () => {
	const total = document.querySelector('#dg-cart-total');
	const amount = total?.querySelector('.woocommerce-Price-amount.amount');
	const panel = total?.closest('.dg-glass-panel');
	const tr = total?.getBoundingClientRect();
	const ar = amount?.getBoundingClientRect();
	const pr = panel?.getBoundingClientRect();
	const pcs = panel ? getComputedStyle(panel) : null;
	const tcs = total ? getComputedStyle(total) : null;
	return {
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		panel: pr ? { x: pr.x, right: pr.right, w: pr.width, paddingLeft: pcs.paddingLeft, paddingRight: pcs.paddingRight } : null,
		total: tr ? { x: tr.x, right: tr.right, w: tr.width, justify: tcs.justifyContent, gap: tcs.gap } : null,
		amount: ar ? { x: ar.x, right: ar.right, w: ar.width, text: amount.textContent.trim(), fontSize: getComputedStyle(amount).fontSize } : null,
		rightClearance: pr && ar ? pr.right - parseFloat(pcs.paddingRight) - ar.right : null,
		leftClearance: pr && ar ? ar.x - (pr.x + parseFloat(pcs.paddingLeft)) : null,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const lang of ['de', 'en']) {
			const { page, done } = await openPage(browser, { path: '/cart/', lang, width: 320, height: 900 });
			for (const w of [320, 360, 390, 427, 480, 640, 768, 1024, 1280]) {
				await page.setViewportSize({ width: w, height: 900 });
				const d = await page.evaluate(MEASURE);
				console.log(`${lang} ${w}px  ${JSON.stringify(d)}`);
			}
			await done();
		}
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
