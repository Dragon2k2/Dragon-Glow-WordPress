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
		'<span class="woocommerce-Price-amount amount">63,77&nbsp;' +
		'<span class="woocommerce-Price-currencySymbol">€</span></span></strong></div>' +
		'</div></div>';
	host.appendChild(aside);
};

const MEASURE = () => {
	const total = document.querySelector('#total-probe');
	const val = total.querySelector('.dg-basket__value');
	const amount = val.querySelector('.woocommerce-Price-amount.amount');
	const symbol = val.querySelector('.woocommerce-Price-currencySymbol');
	const vr = val.getBoundingClientRect();
	const ar = amount.getBoundingClientRect();
	const sr = symbol.getBoundingClientRect();
	return {
		valWidth: vr.width,
		amountWidth: ar.width,
		amountScrollWidth: amount.scrollWidth,
		amountRect: { x: ar.x, y: ar.y, h: ar.height, right: ar.right },
		symbolRect: { x: sr.x, y: sr.y, h: sr.height, right: sr.right },
		valText: val.textContent.trim(),
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1280, height: 900 });
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.evaluate(BUILD);
		console.log(JSON.stringify(await page.evaluate(MEASURE), null, 2));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
