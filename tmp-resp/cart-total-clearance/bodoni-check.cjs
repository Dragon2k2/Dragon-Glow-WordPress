'use strict';

/* Load Google Fonts CSS from local cache (if any) and probe with real Bodoni Moda. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');
const fs = require('fs');
const path = require('path');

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
	const amount = total.querySelector('.woocommerce-Price-amount.amount');
	const r = document.createRange();
	r.selectNodeContents(amount);
	return {
		bodoni: document.fonts.check('700 32px "Bodoni Moda"'),
		amountH: amount.getBoundingClientRect().height,
		rects: [...r.getClientRects()].map((c) => ({ y: Math.round(c.y), h: Math.round(c.height), w: Math.round(c.width) })),
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1024, height: 900 });
		console.log('default:', JSON.stringify(await page.evaluate(MEASURE)));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
