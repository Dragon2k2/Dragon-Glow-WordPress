'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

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
	const d = document.querySelector('#total-probe');
	const amount = d.querySelector('.woocommerce-Price-amount.amount');
	const r = document.createRange();
	r.selectNodeContents(amount);
	return {
		rects: [...r.getClientRects()].map((c) => ({ x: c.x, y: c.y, w: c.width, h: c.height })),
		amountRect: amount.getBoundingClientRect().toJSON(),
		valRect: d.querySelector('.dg-basket__value').getBoundingClientRect().toJSON(),
		totalRect: d.getBoundingClientRect().toJSON(),
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1024, height: 900 });
		await page.evaluate(BUILD);
		console.log('1024px', JSON.stringify(await page.evaluate(MEASURE), null, 2));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
