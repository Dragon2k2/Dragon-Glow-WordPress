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
		'<span class="woocommerce-Price-currencySymbol">€</span></span></strong></div>' +
		'</div></div>';
	host.appendChild(aside);
};

const MEASURE = () => {
	const total = document.querySelector('#total-probe');
	const val = total.querySelector('.dg-basket__value');
	const amount = val.querySelector('.woocommerce-Price-amount.amount');
	const label = total.querySelector('.dg-basket__total-label');
	const lr = label.getBoundingClientRect();
	const ar = amount.getBoundingClientRect();
	const vr = val.getBoundingClientRect();
	const tr = total.getBoundingClientRect();
	return {
		total: { x: tr.x, right: tr.right, w: tr.width, gap: getComputedStyle(total).gap, padR: getComputedStyle(total).paddingRight },
		val: { x: vr.x, right: vr.right, w: vr.width, font: getComputedStyle(val).fontSize, textAlign: getComputedStyle(val).textAlign, lh: getComputedStyle(val).lineHeight },
		amount: { x: ar.x, right: ar.right, y: ar.y, h: ar.height, w: ar.width, font: getComputedStyle(amount).fontSize, lh: getComputedStyle(amount).lineHeight },
		label: { x: lr.x, right: lr.right, y: lr.y, h: lr.height },
		range: document.createRange ? (() => { const r = document.createRange(); r.selectNodeContents(amount); return [...r.getClientRects()].map((c) => ({ x: c.x, y: c.y, w: c.width, h: c.height })); })() : null,
	};
};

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
