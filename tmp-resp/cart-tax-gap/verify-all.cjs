'use strict';

/* Verify the tax row and every .dg-totals__* sibling row across widths:
   minimum gap, no overlap, no horizontal overflow, right-aligned values. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [320, 360, 390, 427, 480, 640, 768, 1024, 1280];
const ROWS = ['.dg-totals__row', '.dg-cart-tax.dg-totals__row', '.dg-totals__discount', '.dg-totals__shipping'];

const BUILD = () => {
	const host = document.querySelector('.dg-basket__inner');
	const rows = [];
	const mk = (className, label, value, valueClass = 'dg-cart-summary__estimate') => {
		const d = document.createElement('div');
		d.className = className;
		const a = document.createElement('span');
		a.textContent = label;
		const b = document.createElement('span');
		b.className = valueClass;
		b.textContent = value;
		d.append(a, b);
		host.appendChild(d);
		rows.push(d);
	};
	mk('dg-totals__row', 'Subtotal', '0,00 €', 'dg-totals__amount');
	mk('dg-cart-tax dg-totals__row', 'Steuer', 'Wird im nächsten Schritt berechnet');
	mk('dg-totals__discount', 'GLOW20 (-10%)', '-2,50 €', 'dg-totals__saving');
	mk('dg-totals__shipping', 'Versand', 'Wird im nächsten Schritt berechnet');
	return rows.map((d) => ({ cls: d.className, id: rows.indexOf(d) }));
};

const MEASURE = (idx) => {
	const d = [...document.querySelectorAll('.dg-basket__inner > div')].filter((x) =>
		/^dg-totals__row|dg-cart-tax dg-totals__row|dg-totals__discount|dg-totals__shipping/.test(x.className)
	)[idx];
	if (!d) return { error: 'missing row' };
	const [a, b] = [...d.children].map((x) => x.getBoundingClientRect());
	return {
		hGap: b.x - a.right,
		vGap: b.y - a.y,
		rightEdgeDiff: b.right - d.getBoundingClientRect().right,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		gap: getComputedStyle(d).gap,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	try {
		const { page, done } = await openPage(browser, { path: '/cart/', lang: 'de', width: 320, height: 900 });
		for (const w of WIDTHS) {
			await page.setViewportSize({ width: w, height: 900 });
			const rows = await page.evaluate(BUILD);
			for (let i = 0; i < rows.length; i++) {
				const d = await page.evaluate(MEASURE, i);
				const oneLine = d.vGap === 0 && d.hGap >= 12;
				const cleanWrap = d.vGap >= 12 && Math.abs(d.rightEdgeDiff) <= 1;
				const ok = (oneLine || cleanWrap) && d.docOverflow === 0;
				if (!ok) {
					console.log(`FAIL ${w}px ${rows[i].cls} gap=${d.gap} hGap=${d.hGap.toFixed(1)} vGap=${d.vGap.toFixed(1)} ovf=${d.docOverflow}`);
					failures++;
				}
			}
			await page.evaluate(() => {
				document.querySelectorAll('.dg-basket__inner > .dg-totals__row, .dg-basket__inner > .dg-totals__discount, .dg-basket__inner > .dg-totals__shipping').forEach((x) => x.remove());
			});
		}
		await done();
	} finally {
		await browser.close();
	}
	console.log(failures ? `\nFAILURES: ${failures}` : '\nALL PASS (4 rows × 9 widths)');
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
