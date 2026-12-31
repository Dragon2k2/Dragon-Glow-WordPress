'use strict';

/* Reproduce the tax row in the empty local cart DOM and measure its gap. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const REPRO = () => {
	const host = document.querySelector('.dg-basket__inner');
	const d = document.createElement('div');
	d.className = 'dg-cart-tax dg-totals__row';
	const a = document.createElement('span');
	a.textContent = 'Steuer';
	const b = document.createElement('span');
	b.className = 'dg-cart-summary__estimate';
	b.textContent = 'Wird im nächsten Schritt berechnet';
	d.appendChild(a);
	d.appendChild(b);
	host.appendChild(d);
	const cs = getComputedStyle(d);
	const r1 = a.getBoundingClientRect();
	const r2 = b.getBoundingClientRect();
	const out = {
		display: cs.display,
		gap: cs.gap,
		justify: cs.justifyContent,
		flexWrap: cs.flexWrap,
		alignItems: cs.alignItems,
		width: d.getBoundingClientRect().width,
		a: { x: r1.x, right: r1.right, y: r1.y, w: r1.width, h: r1.height },
		b: { x: r2.x, right: r2.right, y: r2.y, w: r2.width, h: r2.height },
		hGap: r2.x - r1.right,
		vGap: r2.y - r1.y,
		rowsOverlap: r1.right > r2.x && r1.y < r2.bottom && r2.y < r1.bottom,
	};
	d.remove();
	return out;
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, { path: '/cart/', lang, width: 390, height: 900 });
			for (const w of [320, 360, 390, 427, 480, 640, 768, 1024, 1280]) {
				await page.setViewportSize({ width: w, height: 900 });
				const d = await page.evaluate(REPRO);
				console.log(`${lang} ${w}px  gap=${d.gap} hGap=${d.hGap.toFixed(1)} vGap=${d.vGap.toFixed(1)} rowW=${d.width.toFixed(1)} a=${d.a.x.toFixed(1)}..${d.a.right.toFixed(1)} b=${d.b.x.toFixed(1)}..${d.b.right.toFixed(1)} overlap=${d.rowsOverlap}`);
			}
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });
