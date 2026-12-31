'use strict';

/* Measure actual child boxes at 320px with mobile compact rules. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const ROWS = [
	{ cls: 'dg-totals__row', a: 'Zwischensumme', b: '0,00 €', bCls: 'dg-totals__amount' },
	{ cls: 'dg-cart-tax dg-totals__row', a: 'Steuer', b: 'Wird im nächsten Schritt berechnet', bCls: 'dg-cart-summary__estimate' },
	{ cls: 'dg-totals__discount', a: 'GLOW20 (-10%)', b: '-2,50 €', bCls: 'dg-totals__saving' },
	{ cls: 'dg-totals__shipping', a: 'Versand', b: 'Wird im nächsten Schritt berechnet', bCls: 'dg-cart-summary__estimate' },
];

const BUILD = (rows) => {
	const host = document.querySelector('.dg-basket__inner');
	for (const r of rows) {
		const d = document.createElement('div');
		d.className = r.cls;
		d.dataset.rowId = r.cls;
		const a = document.createElement('span');
		a.textContent = r.a;
		const b = document.createElement('span');
		b.className = r.bCls;
		b.textContent = r.b;
		d.append(a, b);
		host.appendChild(d);
	}
	return [...host.querySelectorAll('[data-row-id]')].map((d) => {
		const cs = getComputedStyle(d);
		const [ea, eb] = [...d.children].map((x) => x.getBoundingClientRect());
		return {
			cls: d.dataset.rowId,
			rowW: d.getBoundingClientRect().width,
			fontSize: cs.fontSize,
			a: { x: ea.x, right: ea.right, w: ea.width, h: ea.height },
			b: { x: eb.x, right: eb.right, w: eb.width, h: eb.height },
			hGap: eb.x - ea.right,
		};
	});
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 320, height: 900 });
		const rows = await page.evaluate(BUILD, ROWS);
		console.log(JSON.stringify(rows, null, 2));
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
