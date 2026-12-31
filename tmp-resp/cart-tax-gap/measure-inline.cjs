'use strict';

/* Measure the natural (unwrapped) widths of each totals row's two children
   across widths to find the tightest mobile constraint. */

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
			aW: ea.width,
			bW: eb.width,
			sum: ea.width + eb.width,
		};
	});
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 320, height: 900 });
		for (const w of [320, 360, 390, 427, 480, 640]) {
			await page.setViewportSize({ width: w, height: 900 });
			const rows = await page.evaluate(BUILD, ROWS);
			console.log(`\n${w}px`);
			for (const r of rows) console.log(`  ${r.cls.padEnd(30)} rowW=${r.rowW.toFixed(1)} font=${r.fontSize} a=${r.aW.toFixed(1)} b=${r.bW.toFixed(1)} sum=${r.sum.toFixed(1)}`);
			await page.evaluate(() => document.querySelectorAll('[data-row-id]').forEach((x) => x.remove()));
		}
		await done();
	} finally {
		await browser.close();
	}
}
main().catch((err) => { console.error(err); process.exit(1); });
