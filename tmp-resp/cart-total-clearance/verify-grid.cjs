'use strict';

/* Verify grand total stays on one line at 1024-1279px with real 4/12 grid. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [1024, 1100, 1152, 1200, 1279, 1280, 1440];
const AMOUNTS = ['63,77', '1.234,56'];

const BUILD = (amount) => {
	const host = document.querySelector('.dg-basket__inner');
	// Match the real 12-column cart grid so .dg-basket__aside is 4/12 wide.
	host.innerHTML = '<div class="dg-basket__grid">' +
		'<div class="dg-basket__items"></div>' +
		'<aside class="dg-cart-summary dg-basket__aside dg-basket__summary">' +
		'<div class="dg-basket__total" id="total-probe">' +
		'<div><span class="dg-basket__total-label">GESAMTSUMME</span></div>' +
		'<div class="dg-basket__value" id="dg-cart-total"><strong>' +
		`<span class="woocommerce-Price-amount amount">${amount}\u00A0` +
		'<span class="woocommerce-Price-currencySymbol">\u20AC</span></span></strong></div>' +
		'</div></aside></div>';
};

const MEASURE = () => {
	const total = document.querySelector('#total-probe');
	const label = total.querySelector('.dg-basket__total-label');
	const amount = total.querySelector('.woocommerce-Price-amount.amount');
	const panel = total.closest('.dg-basket__summary');
	const lr = label.getBoundingClientRect();
	const ar = amount.getBoundingClientRect();
	const pr = panel.getBoundingClientRect();
	const r = document.createRange();
	r.selectNodeContents(amount);
	const lineYs = [...new Set([...r.getClientRects()].map((c) => Math.round(c.y)))];
	return {
		lineCount: lineYs.length,
		labelY: lr.y,
		amountY: ar.y,
		hGap: ar.x - lr.right,
		innerClearance: pr.right - ar.right,
		fontSize: getComputedStyle(amount).fontSize,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	let checks = 0;
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 1024, height: 900 });
		for (const amount of AMOUNTS) {
			for (const w of WIDTHS) {
				await page.setViewportSize({ width: w, height: 900 });
				await page.evaluate(BUILD, amount);
				const d = await page.evaluate(MEASURE);
				checks++;
				const ok = d.lineCount === 1 && Math.abs(d.amountY - d.labelY) <= 16 && d.hGap >= 8 &&
					d.innerClearance >= 6 && d.docOverflow === 0;
				if (!ok) {
					console.log(`FAIL ${amount} ${w}px lines=${d.lineCount} labelY=${d.labelY.toFixed(1)} amountY=${d.amountY.toFixed(1)} hGap=${d.hGap.toFixed(1)} inner=${d.innerClearance.toFixed(1)} font=${d.fontSize} ovf=${d.docOverflow}`);
					failures++;
				}
			}
		}
		await done();
	} finally {
		await browser.close();
	}
	console.log(failures ? `\nFAILURES: ${failures}/${checks}` : `\nALL PASS (${checks} checks)`);
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
