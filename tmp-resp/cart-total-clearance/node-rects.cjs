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
	const amount = document.querySelector('#total-probe .amount');
	const range = document.createRange();
	const out = [];
	for (const node of [...amount.childNodes]) {
		range.selectNodeContents(node);
		out.push({ node: node.nodeType === 3 ? JSON.stringify(node.nodeValue) : node.className, rects: [...range.getClientRects()].map((r) => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) })) });
	}
	return out;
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
