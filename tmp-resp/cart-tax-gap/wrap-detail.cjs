'use strict';

/* Detailed geometry of wrapped estimate rows at 320px. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const RUN = () => {
	const host = document.querySelector('.dg-basket__inner');
	const d = document.createElement('div');
	d.className = 'dg-cart-tax dg-totals__row';
	const a = document.createElement('span');
	a.textContent = 'Steuer';
	const b = document.createElement('span');
	b.className = 'dg-cart-summary__estimate';
	b.textContent = 'Wird im nächsten Schritt berechnet';
	d.append(a, b);
	host.appendChild(d);
	const r = d.getBoundingClientRect();
	const ra = a.getBoundingClientRect();
	const rb = b.getBoundingClientRect();
	const out = {
		row: { x: r.x, right: r.right, w: r.width, h: r.height },
		a: { x: ra.x, right: ra.right, y: ra.y, h: ra.height, w: ra.width },
		b: { x: rb.x, right: rb.right, y: rb.y, h: rb.height, w: rb.width },
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
	d.remove();
	return out;
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 320, height: 900 });
		const d = await page.evaluate(RUN);
		console.log(JSON.stringify(d, null, 2));
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });
