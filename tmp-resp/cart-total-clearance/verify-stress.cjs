'use strict';

/* Verify clearance with long localized/currency amounts and no overflow. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [320, 360, 390, 427, 480, 640, 768, 1024, 1280];
const AMOUNTS = ['0,00', '1.234,56', '1.234.567,89'];

const BUILD = (args) => {
	const host = document.querySelector('.dg-basket__inner');
	const aside = document.createElement('aside');
	aside.className = 'dg-cart-summary dg-basket__aside';
	aside.dataset.probe = '1';
	aside.innerHTML = '<div class="dg-glass-panel dg-basket__summary">' +
		'<div class="dg-basket__total" id="total-probe">' +
		'<div><span class="dg-basket__total-label">GESAMTSUMME</span></div>' +
		'<div class="dg-basket__value" id="dg-cart-total"><strong>' +
		`<span class="woocommerce-Price-amount amount">${args.amount}&nbsp;` +
		'<span class="woocommerce-Price-currencySymbol">€</span></span></strong></div>' +
		'</div></div>';
	host.appendChild(aside);
};

const MEASURE = () => {
	const total = document.querySelector('#total-probe');
	const amount = total.querySelector('.woocommerce-Price-amount.amount');
	const panel = total.closest('.dg-glass-panel');
	const pr = panel.getBoundingClientRect();
	const ar = amount.getBoundingClientRect();
	const lr = total.querySelector('.dg-basket__total-label').getBoundingClientRect();
	return {
		innerClearance: pr.right - parseFloat(getComputedStyle(panel).paddingRight) - ar.right,
		hGap: ar.x - lr.right,
		fontSize: getComputedStyle(amount).fontSize,
		amountW: ar.width,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	let checks = 0;
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 320, height: 900 });
		for (const amount of AMOUNTS) {
			for (const w of WIDTHS) {
				await page.setViewportSize({ width: w, height: 900 });
				await page.evaluate(BUILD, { amount });
				const d = await page.evaluate(MEASURE);
				checks++;
				const ok = d.innerClearance >= 8 && d.hGap >= 8 && d.docOverflow === 0;
				if (!ok) {
					console.log(`FAIL ${amount} ${w}px inner=${d.innerClearance.toFixed(1)} hGap=${d.hGap.toFixed(1)} font=${d.fontSize} ovf=${d.docOverflow}`);
					failures++;
				}
				await page.evaluate(() => document.querySelectorAll('[data-probe]').forEach((x) => x.remove()));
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
