'use strict';

/* Compare original probe vs direct <body> probe at 1280px. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const BUILD = () => {
	const html = '<div class="dg-basket__total" id="total-probe">' +
		'<div><span class="dg-basket__total-label">GESAMTSUMME</span></div>' +
		'<div class="dg-basket__value" id="dg-cart-total"><strong>' +
		'<span class="woocommerce-Price-amount amount">63,77\u00A0' +
		'<span class="woocommerce-Price-currencySymbol">€</span></span></strong></div>' +
		'</div>';
	const a = document.createElement('div');
	a.className = 'dg-cart-summary dg-basket__aside';
	a.dataset.probe = '1';
	a.innerHTML = '<div class="dg-glass-panel dg-basket__summary">' + html + '</div>';
	document.querySelector('.dg-basket__inner').appendChild(a);
	const b = document.createElement('div');
	b.dataset.probe = '1';
	b.innerHTML = '<div class="dg-glass-panel dg-basket__summary">' + html + '</div>';
	document.body.appendChild(b);
};

const MEASURE = () => [...document.querySelectorAll('#total-probe')].map((total) => {
	const amount = total.querySelector('.woocommerce-Price-amount.amount');
	const r = document.createRange();
	r.selectNodeContents(amount);
	return {
		parent: total.parentElement.parentElement.className,
		font: getComputedStyle(amount).fontSize,
		h: amount.getBoundingClientRect().height,
		rects: [...r.getClientRects()].map((c) => ({ y: c.y, h: c.height, w: c.width })),
	};
});

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1280, height: 900 });
		await page.evaluate(BUILD);
		console.log(JSON.stringify(await page.evaluate(MEASURE), null, 2));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
