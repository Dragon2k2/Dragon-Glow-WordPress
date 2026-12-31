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
		'<span class="woocommerce-Price-amount amount">0,00&nbsp;' +
		'<span class="woocommerce-Price-currencySymbol">€</span></span></strong></div>' +
		'</div></div>';
	host.appendChild(aside);
};

const MEASURE = () => {
	const total = document.querySelector('#total-probe');
	const amount = total.querySelector('.woocommerce-Price-amount.amount');
	const strong = amount.parentElement;
	const panel = total.closest('.dg-glass-panel');
	const tr = total.getBoundingClientRect();
	const ar = amount.getBoundingClientRect();
	const sr = strong.getBoundingClientRect();
	const pr = panel.getBoundingClientRect();
	const v = total.querySelector('.dg-basket__value');
	return {
		panel: { x: pr.x, right: pr.right, padL: getComputedStyle(panel).paddingLeft, padR: getComputedStyle(panel).paddingRight },
		total: { x: tr.x, right: tr.right, gap: getComputedStyle(total).gap },
		value: { x: v.getBoundingClientRect().x, right: v.getBoundingClientRect().right, align: getComputedStyle(v).textAlign },
		strong: { x: sr.x, right: sr.right, w: sr.width },
		amount: { x: ar.x, right: ar.right, w: ar.width, font: getComputedStyle(amount).fontSize },
		innerClearance: pr.right - parseFloat(getComputedStyle(panel).paddingRight) - ar.right,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 320, height: 900 });
		for (const w of [320, 390, 1280]) {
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
