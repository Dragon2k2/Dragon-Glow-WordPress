'use strict';

const path = require('path');
const { chromium } = require('playwright');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
		await page.goto('file:///' + path.resolve(__dirname, 'index.html').replace(/\\/g, '/'));
		await page.evaluate(() => document.fonts.ready);
		const report = await page.evaluate(() => {
			return [...document.querySelectorAll('.demo-card')].map((card, i) => {
				const h = card.querySelector('.toc-head');
				const frame = card.querySelector('.toc-frame');
				const r = h.getBoundingClientRect();
				const f = frame.getBoundingClientRect();
				const cs = getComputedStyle(h);
				return {
					style: i + 1,
					text: h.textContent.trim(),
					headingW: Math.round(r.width),
					headingH: Math.round(r.height),
					insideFrame: r.left >= f.left && r.right <= f.right && r.top >= f.top,
					overflow: card.scrollWidth - card.clientWidth,
					color: cs.color,
					font: cs.fontFamily.split(',')[0],
				};
			});
		});
		console.log(JSON.stringify(report, null, 2));
		await page.screenshot({ path: path.join(__dirname, 'demo.png'), fullPage: true });
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });
