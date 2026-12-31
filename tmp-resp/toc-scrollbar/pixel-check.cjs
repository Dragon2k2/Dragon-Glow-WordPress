'use strict';

const sharp = require('sharp');
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, {
			path: '/terms-of-service/', width: 1280, height: 900,
		});
		// Scroll the page so the sticky desktop TOC sits at its sticky top.
		await page.evaluate(() => {
			const a = document.querySelector('.dg-document-toc--desktop');
			window.scrollTo({ top: a.getBoundingClientRect().top + window.scrollY - 96, behavior: 'instant' });
		});
		await page.waitForTimeout(150);
		const fixed = await page.screenshot();
		// Override the hide rules with a paint-visible classic scrollbar.
		await page.addStyleTag({
			content: '.dg-document-toc--desktop:not([hidden]) { scrollbar-width: auto !important; } .dg-document-toc--desktop:not([hidden])::-webkit-scrollbar { display: block !important; width: 15px !important; background: red !important; }',
		});
		await page.waitForTimeout(150);
		const thin = await page.screenshot();
		const state = await page.evaluate(() => {
			const a = document.querySelector('.dg-document-toc--desktop');
			return {
				aside: a.getBoundingClientRect().toJSON(),
				clientW: a.clientWidth, offsetW: a.offsetWidth,
				scrollbarWidth: getComputedStyle(a).scrollbarWidth,
				pseudoDisplay: getComputedStyle(a, '::-webkit-scrollbar').display,
			};
		});
		await done();

		const a = await sharp(fixed).raw().toBuffer({ resolveWithObject: true });
		const b = await sharp(thin).raw().toBuffer({ resolveWithObject: true });
		let changed = 0;
		let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
		for (let p = 0; p < a.data.length; p += a.info.channels) {
			if (a.data[p] !== b.data[p] || a.data[p + 1] !== b.data[p + 1] || a.data[p + 2] !== b.data[p + 2]) {
				const idx = p / a.info.channels;
				const x = idx % a.info.width;
				const y = Math.floor(idx / a.info.width);
				changed++;
				if (x < minX) minX = x;
				if (x > maxX) maxX = x;
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
			}
		}
		console.log(`state=${JSON.stringify(state)} changed=${changed} box=${JSON.stringify({ minX, maxX, minY, maxY })}`);
		if (!(changed > 100 && minX >= 280 && minY >= 96 && maxY <= 868)) process.exitCode = 1;
	} finally {
		await browser.close();
	}
}

main().catch((err) => { console.error(err); process.exit(1); });
