'use strict';

/* Measure effective font-size and space at 1024px in real 4/12 grid. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const BUILD = () => {
	const host = document.querySelector('.dg-basket__inner');
	host.innerHTML = '<div class="dg-basket__grid">' +
		'<div class="dg-basket__items"></div>' +
		'<aside class="dg-cart-summary dg-basket__aside dg-basket__summary">' +
		'<div class="dg-basket__total" id="total-probe">' +
		'<div><span class="dg-basket__total-label">GESAMTSUMME</span></div>' +
		'<div class="dg-basket__value" id="dg-cart-total"><strong>' +
		'<span class="woocommerce-Price-amount amount">63,77\u00A0' +
		'<span class="woocommerce-Price-currencySymbol">\u20AC</span></span></strong></div>' +
		'</div></aside></div>';
};

const MEASURE = () => {
	const total = document.querySelector('#total-probe');
	const amount = total.querySelector('.amount');
	const panel = total.closest('.dg-basket__summary');
	const val = total.querySelector('.dg-basket__value');
	return {
		panelW: panel.getBoundingClientRect().width,
		panelPad: getComputedStyle(panel).padding,
		asideContainerType: getComputedStyle(panel).containerType,
		valFont: getComputedStyle(val).fontSize,
		valW: val.getBoundingClientRect().width,
		amountW: amount.getBoundingClientRect().width,
		totalW: total.getBoundingClientRect().width,
		totalPadR: getComputedStyle(total).paddingRight,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1024, height: 900 });
		await page.evaluate(BUILD);
		console.log(JSON.stringify(await page.evaluate(MEASURE), null, 2));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
