'use strict';

/* RED test: .dg-basket__total must render label + price on ONE horizontal line
   across 1024-1279px (and all other widths) in EN and DE. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [320, 390, 640, 768, 1024, 1100, 1152, 1200, 1279, 1280, 1440];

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
	const label = total.querySelector('.dg-basket__total-label');
	const amount = total.querySelector('.woocommerce-Price-amount.amount');
	const panel = total.closest('.dg-glass-panel');
	const lr = label.getBoundingClientRect();
	const ar = amount.getBoundingClientRect();
	const pr = panel.getBoundingClientRect();
	const r = document.createRange();
	r.selectNodeContents(amount);
	const lineYs = [...new Set([...r.getClientRects()].map((c) => Math.round(c.y)))];
	return {
		labelY: lr.y,
		amountY: ar.y,
		amountH: ar.height,
		lineCount: lineYs.length,
		hGap: ar.x - lr.right,
		innerClearance: pr.right - parseFloat(getComputedStyle(panel).paddingRight) - ar.right,
		fontSize: getComputedStyle(amount).fontSize,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	let checks = 0;
	try {
		for (const lang of ['de', 'en']) {
			const { page, done } = await openPage(browser, { path: '/cart/', lang, width: 320, height: 900 });
			for (const w of WIDTHS) {
				await page.setViewportSize({ width: w, height: 900 });
				await page.evaluate(BUILD);
				const d = await page.evaluate(MEASURE);
				checks++;
				const ok = d.lineCount === 1 && Math.abs(d.amountY - d.labelY) <= 16 && d.hGap >= 8 &&
					d.innerClearance >= 8 && d.docOverflow === 0;
				if (!ok) {
					console.log(`FAIL ${lang} ${w}px lines=${d.lineCount} labelY=${d.labelY.toFixed(1)} amountY=${d.amountY.toFixed(1)} amountH=${d.amountH.toFixed(1)} hGap=${d.hGap.toFixed(1)} inner=${d.innerClearance.toFixed(1)} font=${d.fontSize} ovf=${d.docOverflow}`);
					failures++;
				}
				await page.evaluate(() => document.querySelectorAll('[data-probe]').forEach((x) => x.remove()));
			}
			await done();
		}
	} finally {
		await browser.close();
	}
	console.log(failures ? `\nFAILURES: ${failures}/${checks}` : `\nALL PASS (${checks} checks)`);
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
