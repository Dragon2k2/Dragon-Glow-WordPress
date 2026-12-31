'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, { path: '/accessibility-statement/', lang: 'en', width: 1280, waitFor: '.dg-accessibility-header' });
		const urls = await page.evaluate(() => Array.from(document.querySelectorAll('script[type="module"]')).map((s) => s.src).filter(Boolean));
		console.log('MODULE URLS', urls);
		const res = await page.evaluate(async (u) => {
			const r = await fetch(u);
			return { status: r.status, ct: r.headers.get('content-type'), text: (await r.text()).slice(0, 300) };
		}, urls.find((u) => u.includes('accessibility-statement.js')));
		console.log('MODULE FETCH', res);
		const state = await page.evaluate(() => {
			const h = document.querySelector('.dg-accessibility-header');
			return { opacity: getComputedStyle(h).opacity, rect: h.getBoundingClientRect().toJSON() };
		});
		console.log('STATE', state);
		await done();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });
