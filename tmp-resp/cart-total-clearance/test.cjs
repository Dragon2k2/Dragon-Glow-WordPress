'use strict';

/* RED test: inject the exact cart summary panel + grand total markup into the
   empty local cart page, then assert clearance between price and panel edge. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [320, 360, 390, 427, 480, 640, 768, 1024, 1280];
const MIN_CLEARANCE = 8;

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
	const panel = total.closest('.dg-glass-panel');
	const pr = panel.getBoundingClientRect();
	const ar = amount.getBoundingClientRect();
	const pcs = getComputedStyle(panel);
	return {
		rightBorderGap: pr.right - ar.right,
		rightPadding: parseFloat(pcs.paddingRight),
		innerClearance: pr.right - parseFloat(pcs.paddingRight) - ar.right,
		amountW: ar.width,
		totalGap: getComputedStyle(total).gap,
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
				const ok = d.innerClearance >= MIN_CLEARANCE && d.docOverflow === 0;
				if (!ok) {
					console.log(`FAIL ${lang} ${w}px borderGap=${d.rightBorderGap.toFixed(1)} pad=${d.rightPadding.toFixed(1)} inner=${d.innerClearance.toFixed(1)} ovf=${d.docOverflow}`);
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
