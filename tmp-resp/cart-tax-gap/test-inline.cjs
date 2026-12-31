'use strict';

/* RED test: label and estimate MUST share the same horizontal line; only the
   estimate's own text may wrap onto a second line when space runs out. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [320, 360, 390, 427, 480, 640, 768, 1024, 1280];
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
		d.dataset.rowProbe = '1';
		const a = document.createElement('span');
		a.textContent = r.a;
		const b = document.createElement('span');
		b.className = r.bCls;
		b.textContent = r.b;
		d.append(a, b);
		host.appendChild(d);
	}
};

const MEASURE = (idx) => {
	const d = [...document.querySelectorAll('.dg-basket__inner [data-row-probe]')][idx];
	const [a, b] = [...d.children].map((x) => x.getBoundingClientRect());
	return {
		hGap: b.x - a.right,
		vGap: Math.abs(b.y - a.y),
		aH: a.height,
		bH: b.height,
		rightEdgeDiff: b.right - d.getBoundingClientRect().right,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		gap: getComputedStyle(d).gap,
		flexWrap: getComputedStyle(d).flexWrap,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	let checks = 0;
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 320, height: 900 });
		for (const w of WIDTHS) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.evaluate(BUILD, ROWS);
			for (let i = 0; i < ROWS.length; i++) {
				const d = await page.evaluate(MEASURE, i);
				checks++;
				const sameLine = d.vGap <= 1 && d.hGap >= 8;
				const alignedRight = Math.abs(d.rightEdgeDiff) <= 1;
				const ok = sameLine && alignedRight && d.docOverflow === 0;
				if (!ok) {
					console.log(`FAIL ${w}px ${ROWS[i].cls} wrap=${d.flexWrap} gap=${d.gap} hGap=${d.hGap.toFixed(1)} vGap=${d.vGap.toFixed(1)} bH=${d.bH.toFixed(0)} rightDiff=${d.rightEdgeDiff.toFixed(1)} ovf=${d.docOverflow}`);
					failures++;
				}
			}
			await page.evaluate(() => {
				document.querySelectorAll('[data-row-probe]').forEach((x) => x.remove());
			});
		}
		await done();
	} finally {
		await browser.close();
	}
	console.log(failures ? `\nFAILURES: ${failures}/${checks}` : `\nALL PASS (${checks} checks)`);
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
