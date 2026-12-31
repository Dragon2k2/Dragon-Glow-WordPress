'use strict';

const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');

const PAGES = [
	'/terms-of-service/',
	'/privacy-policy/',
	'/cookie-policy/',
	'/accessibility-statement/',
];

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const path of PAGES) {
			const { page, done } = await openPage(browser, { path, width: 1280, height: 900 });
			const r = await page.evaluate(() => {
				const aside = document.querySelector('.dg-document-toc--desktop');
				const nav = aside && aside.querySelector('.dg-document-toc__nav');
				if (!aside || !nav) return { found: false };
				const cs = getComputedStyle(aside);
				return {
					found: true,
					hidden: aside.hidden,
					display: cs.display,
					overflowY: cs.overflowY,
					scrollbarWidth: cs.scrollbarWidth,
					webkitScrollbarWidth: cs.webkitScrollbarWidth,
					scrollH: aside.scrollHeight,
					clientH: aside.clientHeight,
					offsetW: aside.offsetWidth,
					clientW: aside.clientWidth,
					navH: nav.scrollHeight,
					links: nav.querySelectorAll('.dg-document-toc__nav-link').length,
				};
			});
			console.log(path, JSON.stringify(r));
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });
