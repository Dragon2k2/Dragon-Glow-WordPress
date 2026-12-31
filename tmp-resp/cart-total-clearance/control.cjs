'use strict';

/* Compare Range text rects for single-line and real 2-line control probes. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const BUILD = () => {
	const host = document.querySelector('.dg-basket__inner');
	for (const [id, w] of [['probe-single', '117.7px'], ['probe-control-2line', '60px']]) {
		const d = document.createElement('div');
		d.dataset.probe = '1';
		d.style.cssText = `font-family: var(--font-price); font-size: 32px; line-height: 1.5; width: ${w}; text-align: end;`;
		d.innerHTML = '<span class="woocommerce-Price-amount amount">63,77\u00A0<span class="woocommerce-Price-currencySymbol">\u20AC</span></span>';
		d.id = id;
		host.appendChild(d);
	}
};

const MEASURE = () => [...document.querySelectorAll('[data-probe]')].map((d) => {
	const amount = d.querySelector('.amount');
	const r = document.createRange();
	r.selectNodeContents(amount);
	return {
		id: d.id,
		amountH: amount.getBoundingClientRect().height,
		rects: [...r.getClientRects()].map((c) => ({ x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.width), h: Math.round(c.height) })),
	};
});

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
