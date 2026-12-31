'use strict';

/* RED test: mobile TOC list on all 4 document pages must show the shared
   gold scrollbar component (custom ::-webkit-scrollbar metrics + scroll color). */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const PAGES = [
	'/privacy-policy/',
	'/terms-of-service/',
	'/cookie-policy/',
	'/accessibility-statement/',
];

const WIDTHS = [320, 390, 427, 480, 640, 768];

const SNIFF = () => {
	const ul = document.querySelector('.dg-document-toc__list');
	if (!ul) return { error: 'no list' };
	const cs = getComputedStyle(ul);
	const before = getComputedStyle(ul, '-webkit-scrollbar');
	const thumb = getComputedStyle(ul, '-webkit-scrollbar-thumb');
	const track = getComputedStyle(ul, '-webkit-scrollbar-track');
	return {
		className: ul.className,
		overflowY: cs.overflowY,
		scrollbarWidth: cs.scrollbarWidth,
		scrollbarColor: cs.scrollbarColor,
		webkitWidth: before.width,
		webkitBg: before.backgroundColor,
		thumbBg: thumb.backgroundColor,
		thumbBorderRadius: thumb.borderRadius,
		trackBg: track.backgroundColor,
		trackRadius: track.borderRadius,
		trackMarginBlock: track.marginBlock,
		rect: { w: ul.getBoundingClientRect().width, h: ul.getBoundingClientRect().height },
	};
};

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	try {
		for (const pathName of PAGES) {
			const { page, done } = await openPage(browser, { path: pathName, lang: 'de', width: 320, height: 900 });
			// Expand mobile TOC dropdown so the list is visible.
			const btn = page.locator('.dg-document-toc__button');
			await btn.click();
			await page.waitForTimeout(80);
			for (const w of WIDTHS) {
				await page.setViewportSize({ width: w, height: 900 });
				const d = await page.evaluate(SNIFF);
				const goldThumb = d.thumbBg === 'var(--scrollbar-gold-thumb)' || d.thumbBg !== 'rgba(0, 0, 0, 0)';
				const ok = !d.error && d.webkitWidth === '8px' && d.thumbBg !== 'rgba(0, 0, 0, 0)' && goldThumb && d.trackBg !== 'rgba(0, 0, 0, 0)';
				if (!ok) {
					console.log(`FAIL ${pathName} ${w}px  ${JSON.stringify(d)}`);
					failures++;
				}
			}
			console.log(`${pathName}: swept ${WIDTHS.length} widths`);
			await done();
		}
	} finally {
		await browser.close();
	}
	console.log(failures ? `\nFAILURES: ${failures}` : '\nALL PASS');
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
