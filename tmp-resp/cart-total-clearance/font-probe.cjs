'use strict';

/* Measure with real Bodoni Moda font (allow CDN font load, abort images only). */

const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');

const BUILD = () => {
	const host = document.querySelector('.dg-basket__inner');
	const aside = document.createElement('aside');
	aside.className = 'dg-cart-summary dg-basket__aside';
	aside.dataset.probe = '1';
	aside.innerHTML = '<div class="dg-glass-panel dg-basket__summary">' +
		'<div class="dg-basket__total" id="total-probe">' +
		'<div><span class="dg-basket__total-label">GESAMTSUMME</span></div>' +
		'<div class="dg-basket__value" id="dg-cart-total"><strong>' +
		'<span class="woocommerce-Price-amount amount">63,77\u00A0' +
		'<span class="woocommerce-Price-currencySymbol">\u20AC</span></span></strong></div>' +
		'</div></div>';
	host.appendChild(aside);
};

const MEASURE = () => {
	const total = document.querySelector('#total-probe');
	const label = total.querySelector('.dg-basket__total-label');
	const amount = total.querySelector('.woocommerce-Price-amount.amount');
	const panel = total.closest('.dg-glass-panel');
	const lr = label.getBoundingClientRect();
	const ar = amount.getBoundingClientRect();
	const pr = panel.getBoundingClientRect();
	const r = document.createRange();
	r.selectNodeContents(amount);
	return {
		bodoni: document.fonts.check('32px "Bodoni Moda"'),
		labelY: lr.y,
		amountY: ar.y,
		amountH: ar.height,
		rects: [...r.getClientRects()].map((c) => ({ y: Math.round(c.y), h: Math.round(c.height), w: Math.round(c.width) })),
		hGap: ar.x - lr.right,
		innerClearance: pr.right - parseFloat(getComputedStyle(panel).paddingRight) - ar.right,
		fontSize: getComputedStyle(amount).fontSize,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { context, page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1024, height: 900 });
		await page.evaluate(BUILD);
		console.log('1024px', JSON.stringify(await page.evaluate(MEASURE), null, 2));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
