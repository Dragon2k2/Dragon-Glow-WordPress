'use strict';

/* Measure the tax/shipping estimate row geometry in cart summary on mobile. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const SNIFF = () => {
	const row = document.querySelector('.dg-cart-tax.dg-totals__row');
	if (!row) return { error: 'no tax row' };
	const spans = [...row.children];
	const rects = spans.map((s) => {
		const r = s.getBoundingClientRect();
		return { text: s.textContent.trim(), x: r.x, right: r.right, y: r.y, w: r.width, h: r.height };
	});
	const cs = getComputedStyle(row);
	return {
		className: row.className,
		gap: cs.gap,
		display: cs.display,
		justifyContent: cs.justifyContent,
		flexWrap: cs.flexWrap,
		alignItems: cs.alignItems,
		width: row.getBoundingClientRect().width,
		rects,
		horizontalGap: rects.length === 2 ? rects[1].x - rects[0].right : null,
		verticalGap: rects.length === 2 ? rects[1].y - rects[0].y : null,
		estimateWhiteSpace: getComputedStyle(spans[1]).whiteSpace,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, { path: '/cart/', lang, width: 390, height: 900 });
			for (const w of [320, 360, 390, 427, 480, 640, 768, 1024, 1280]) {
				await page.setViewportSize({ width: w, height: 900 });
				const d = await page.evaluate(SNIFF);
				console.log(`${lang} ${w}px  ${JSON.stringify(d)}`);
			}
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });
