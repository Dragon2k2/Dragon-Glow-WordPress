'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, {
			path: '/cookie-policy/',
			lang: 'en',
			width: 390,
			waitFor: '#section-7 .dg-cookie-section-num',
		});
		await page.locator('#section-7').scrollIntoViewIfNeeded();
		await page.waitForTimeout(150);
		const info = await page.evaluate(() => {
			const s = document.getElementById('section-7');
			const t = s.querySelector('.dg-cookie-section-title');
			const n = t.querySelector('.dg-cookie-section-num');
			const r = document.createRange();
			r.selectNodeContents(n);
			const tr = document.createRange();
			tr.selectNodeContents(t);
			tr.setStartAfter(n);
			return {
				numRect: n.getBoundingClientRect().toJSON(),
				numTextRects: Array.from(r.getClientRects()).map((x) => x.toJSON()),
				titleRect: t.getBoundingClientRect().toJSON(),
				titleTextRects: Array.from(tr.getClientRects()).map((x) => x.toJSON()),
				titleText: t.textContent.trim(),
				headerBottom: document.querySelector('.glass-nav').getBoundingClientRect().bottom,
				tocOffset: getComputedStyle(document.documentElement).getPropertyValue('--document-toc-offset'),
				scrollMargin: getComputedStyle(s).scrollMarginTop,
			};
		});
		console.log(JSON.stringify(info, null, 2));
		await page.screenshot({ path: 'tmp-resp/cookie-section-num-mobile.png', clip: { x: 0, y: 0, width: 390, height: 844 } });
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });
