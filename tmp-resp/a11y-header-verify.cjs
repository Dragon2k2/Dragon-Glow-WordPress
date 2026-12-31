'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const failures = [];
		for (const lang of ['en', 'de']) {
			for (const width of [320, 640, 768, 1024, 1280, 1440]) {
				const context = await browser.newContext({ viewport: { width, height: 900 } });
				const page = await context.newPage();
				page.on('pageerror', (e) => failures.push(`${lang}@${width} pageerror: ${e.message}`));
				await page.goto(urlFor({ path: '/accessibility-statement/', lang }), { waitUntil: 'domcontentloaded' });
				await page.waitForTimeout(900);
				const r = await page.evaluate(() => {
					const h = document.querySelector('.dg-accessibility-header');
					const cs = getComputedStyle(h);
					const title = document.querySelector('.dg-accessibility-title');
					const rect = h.getBoundingClientRect();
					return {
						opacity: +cs.opacity,
						titleOpacity: +getComputedStyle(title).opacity,
						titleText: title.textContent.trim(),
						search: !!h.querySelector('#dg-a11y-search'),
						h: +rect.height.toFixed(1),
						overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
					};
				});
				if (r.opacity < 0.99 || r.titleOpacity < 0.99 || !r.titleText || !r.search || r.h < 100) {
					failures.push(`${lang}@${width} ${JSON.stringify(r)}`);
				}
				console.log(`${lang}@${width}`, JSON.stringify(r));
				await context.close();
			}
		}
		console.log(failures.length ? 'FAILURES: ' + JSON.stringify(failures) : 'ALL PASS');
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });
