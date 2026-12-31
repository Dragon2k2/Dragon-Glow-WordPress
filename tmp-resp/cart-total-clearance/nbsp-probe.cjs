'use strict';

/* Compare nbsp vs literal U+00A0 in the probe markup. */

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
		'<span class="woocommerce-Price-currencySymbol">€</span></span></strong></div>' +
		'</div></div>';
	host.appendChild(aside);
};

const MEASURE = () => {
	const total = document.querySelector('#total-probe');
	const amount = total.querySelector('.woocommerce-Price-amount.amount');
	const symbol = total.querySelector('.woocommerce-Price-currencySymbol');
	const ar = amount.getBoundingClientRect();
	const sr = symbol.getBoundingClientRect();
	return { amountH: ar.height, symbolH: sr.height, amountY: ar.y, symbolY: sr.y, text: amount.textContent };
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1280, height: 900 });
		await page.evaluate(BUILD);
		console.log('1280px', JSON.stringify(await page.evaluate(MEASURE)));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
