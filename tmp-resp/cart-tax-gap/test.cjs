'use strict';

/* RED test: .dg-cart-tax.dg-totals__row must keep a visible gap between its
   label and estimate even at the narrowest mobile width, with no overlap. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [320, 360, 390, 427, 480, 640, 768, 1024, 1280];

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
	const r1 = a.getBoundingClientRect();
	const r2 = b.getBoundingClientRect();
	const cs = getComputedStyle(d);
	const out = {
		gap: cs.gap,
		hGap: r2.x - r1.right,
		vGap: r2.y - r1.y,
		a: r1.toJSON(),
		b: r2.toJSON(),
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
	d.remove();
	return out;
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	try {
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, { path: '/cart/', lang, width: 320, height: 900 });
			for (const w of WIDTHS) {
				await page.setViewportSize({ width: w, height: 900 });
				const d = await page.evaluate(REPRO);
				// One-line layout: horizontal gap >= 12px, OR wrapped cleanly with vertical gap >= 4px and no horizontal collision.
				const oneLine = d.vGap === 0 && d.hGap >= 12;
				const cleanWrap = d.vGap >= 4 && d.b.x >= d.a.x;
				const ok = (oneLine || cleanWrap) && d.docOverflow === 0;
				if (!ok) {
					console.log(`FAIL ${lang} ${w}px gap=${d.gap} hGap=${d.hGap.toFixed(1)} vGap=${d.vGap.toFixed(1)} ovf=${d.docOverflow}`);
					failures++;
				}
			}
			await done();
		}
	} finally {
		await browser.close();
	}
	console.log(failures ? `\nFAILURES: ${failures}` : '\nALL PASS');
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
