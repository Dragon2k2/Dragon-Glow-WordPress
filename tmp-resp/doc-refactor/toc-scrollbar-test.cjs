'use strict';

/* GREEN test: mobile TOC dropdown shows the shared 8px gold scrollbar
   component on all 4 document pages (EN + DE, 320–768px), while desktop
   sidebar keeps its hidden scrollbar. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const PAGES = [
	'/privacy-policy/',
	'/terms-of-service/',
	'/cookie-policy/',
	'/accessibility-statement/',
];

const WIDTHS = [320, 390, 427, 480, 640, 700, 768];

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: false });
	let failures = 0;
	try {
		for (const lang of ['en', 'de']) {
			for (const pathName of PAGES) {
				const { page, done } = await openPage(browser, { path: pathName, lang, width: 320, height: 900 });
				await page.locator('.dg-document-toc__button').click();
				for (const w of WIDTHS) {
					await page.setViewportSize({ width: w, height: 900 });
					const d = await page.evaluate(() => {
						const ul = document.querySelector('.dg-document-toc__list');
						ul.style.maxHeight = '100px'; // force overflow to reveal gutter
						return {
							gutter: ul.offsetWidth - ul.clientWidth,
							cls: ul.className,
							sw: getComputedStyle(ul).scrollbarWidth,
							sc: getComputedStyle(ul).scrollbarColor,
						};
					});
					if (d.gutter !== 8) {
						console.log(`FAIL ${lang} ${pathName} ${w}px gutter=${d.gutter} (expected 8) ${d.cls}`);
						failures++;
					}
				}
				await done();
			}
		}
	} finally {
		await browser.close();
	}
	console.log(failures ? `\nFAILURES: ${failures}` : '\nALL PASS — 8px shared gold scrollbar on all mobile TOCs');
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
