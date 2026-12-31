'use strict';

/* Inspect all cascading styles on #dg-cart-total and its amount at 1024px. */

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
	const total = document.querySelector('#total-probe');
	const val = total.querySelector('.dg-basket__value');
	const strong = val.querySelector('strong');
	const amount = val.querySelector('.woocommerce-Price-amount.amount');
	const sym = val.querySelector('.woocommerce-Price-currencySymbol');
	const info = (el) => {
		const cs = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		return {
			tag: el.tagName,
			cls: el.className,
			font: cs.fontFamily,
			size: cs.fontSize,
			weight: cs.fontWeight,
			style: cs.fontStyle,
			lineHeight: cs.lineHeight,
			letterSpacing: cs.letterSpacing,
			whiteSpace: cs.whiteSpace,
			display: cs.display,
			textAlign: cs.textAlign,
			w: r.width,
			h: r.height,
			y: r.y,
		};
	};
	return [info(total), info(val), info(strong), info(amount), info(sym)];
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
