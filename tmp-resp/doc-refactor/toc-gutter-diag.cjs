'use strict';

/* Measure scrollbar gutter via offsetWidth - clientWidth and standard
   scrollbar-color / scrollbar-width on the mobile TOC list.
   Chromium does not expose ::-webkit-scrollbar via getComputedStyle(),
   so gutter width is the observable metric. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const PAGES = [
	'/privacy-policy/',
	'/terms-of-service/',
	'/cookie-policy/',
	'/accessibility-statement/',
];

const WIDTHS = [320, 390, 427, 480, 640, 700, 768];

const SNIFF = () => {
	const ul = document.querySelector('.dg-document-toc__list');
	if (!ul) return { error: 'no list' };
	const cs = getComputedStyle(ul);
	return {
		className: ul.className,
		gutter: ul.offsetWidth - ul.clientWidth,
		scrollbarWidth: cs.scrollbarWidth,
		scrollbarColor: cs.scrollbarColor,
		overflowY: cs.overflowY,
		scrollH: ul.scrollHeight,
		clientH: ul.clientHeight,
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const pathName of PAGES) {
			const { page, done } = await openPage(browser, { path: pathName, lang: 'de', width: 320, height: 900 });
			await page.locator('.dg-document-toc__button').click();
			for (const w of WIDTHS) {
				await page.setViewportSize({ width: w, height: 900 });
				const d = await page.evaluate(SNIFF);
				console.log(`${pathName} ${w}px  gutter=${d.gutter}  sw=${d.scrollbarWidth}  sc=${d.scrollbarColor}  cls=${d.className}`);
			}
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });
