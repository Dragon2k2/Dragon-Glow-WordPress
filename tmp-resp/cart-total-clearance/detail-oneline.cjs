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
		'<span class="woocommerce-Price-amount amount">63,77 ' +
		'<span class="woocommerce-Price-currencySymbol">€</span></span></strong></div>' +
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
	const tr = total.getBoundingClientRect();
	const v = total.querySelector('.dg-basket__value');
	const vr = v.getBoundingClientRect();
	return {
		panel: { w: panel.getBoundingClientRect().width, pad: getComputedStyle(panel).padding },
		total: { w: tr.width, gap: getComputedStyle(total).gap, padR: getComputedStyle(total).paddingRight, align: getComputedStyle(total).alignItems },
		value: { x: vr.x, right: vr.right, w: vr.width, font: getComputedStyle(v).fontSize, ws: getComputedStyle(v).whiteSpace },
		label: { x: lr.x, right: lr.right, y: lr.y, h: lr.height },
		amount: { x: ar.x, right: ar.right, y: ar.y, h: ar.height, w: ar.width },
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1024, height: 900 });
		for (const w of [320, 390, 1024, 1280]) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.evaluate(BUILD);
			console.log(w + 'px', JSON.stringify(await page.evaluate(MEASURE), null, 2));
			await page.evaluate(() => document.querySelectorAll('[data-probe]').forEach((x) => x.remove()));
		}
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
