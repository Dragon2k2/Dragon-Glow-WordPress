'use strict';

/* RED→GREEN test: .dg-accessibility-section-num must always render on a
   single horizontal line, across mobile/desktop widths in EN and DE. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [320, 360, 390, 427, 480, 640, 768, 1024, 1100, 1280, 1440];

const SNIFF = () => [...document.querySelectorAll('.dg-accessibility-section-num')].map((el) => {
	const range = document.createRange();
	range.selectNodeContents(el);
	const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
	return { text: el.textContent.trim(), lines: rects.length, rects: rects.map((r) => ({ w: r.width, h: r.height })) };
});

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	try {
		for (const lang of ['en', 'de']) {
			const { page, done } = await openPage(browser, { path: '/accessibility-statement/', lang, width: 320, height: 900 });
			for (const w of WIDTHS) {
				await page.setViewportSize({ width: w, height: 900 });
				const data = await page.evaluate(SNIFF);
				for (const d of data) {
					if (d.lines !== 1) {
						console.log(`FAIL ${lang} ${w}px "${d.text}" lines=${d.lines} [${d.rects.map((r) => r.w.toFixed(1)).join(', ')}]`);
						failures++;
					}
				}
			}
			console.log(`${lang}: swept ${WIDTHS.length} widths`);
			await done();
		}
	} finally {
		await browser.close();
	}
	console.log(failures ? `\nFAILURES: ${failures}` : '\nALL PASS — every section number is one line');
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
