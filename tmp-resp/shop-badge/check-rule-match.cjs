'use strict';
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/', width: 1280, waitFor: '.dg-nav-primary' });
		await page.waitForTimeout(500);
		const r = await page.evaluate(() => {
			const li = document.querySelector('.dg-nav-primary li.current-menu-item');
			const span = li ? li.querySelector('span') : null;
			const nav = document.querySelector('nav.glass-nav');
			const a = document.querySelector('.dg-nav-primary > ul > li.current-menu-item > a');
			const cs = span ? getComputedStyle(span) : null;
			return {
				liFound: !!li,
				liClass: li ? li.className : null,
				navMatchesGlass: nav ? nav.matches('.glass-nav') : null,
				spanMatchesRule: span ? span.matches('.glass-nav ul li.current-menu-item > a span') : null,
				spanColor: cs ? cs.color : null,
				aColor: a ? getComputedStyle(a).color : null,
				spanHasInlineOrClass: span ? span.className : null,
			};
		});
		console.log(JSON.stringify(r, null, 2));
		await done();
	} finally {
		await browser.close();
	}
})();
