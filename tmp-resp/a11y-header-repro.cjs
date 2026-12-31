'use strict';

const { chromium } = require('playwright');
const { openPage, baseURL } = require('./lib/target.cjs');

async function probe(browser, lang, reducedMotion) {
	const { page, done } = await openPage(browser, {
		path: '/accessibility-statement/',
		lang,
		width: 1280,
		reducedMotion,
		waitFor: '.dg-accessibility-header',
	});
	const errors = [];
	const failed = [];
	const responses = [];
	page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
	page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
	page.on('requestfailed', (r) => failed.push(r.url() + ' :: ' + (r.failure()?.errorText || '?')));
	page.on('response', (r) => { if (r.url().includes('accessibility-statement.js') || r.url().includes('motion')) responses.push(r.status() + ' ' + r.url()); });
	await page.waitForTimeout(2500);
	const state = await page.evaluate(() => {
		const h = document.querySelector('.dg-accessibility-header');
		const cs = getComputedStyle(h);
		const rect = h.getBoundingClientRect();
		return {
			dgJs: document.documentElement.classList.contains('dg-js'),
			opacity: cs.opacity,
			transform: cs.transform,
			inlineStyle: h.getAttribute('style'),
			rect: { top: +rect.top.toFixed(1), left: +rect.left.toFixed(1), w: +rect.width.toFixed(1), h: +rect.height.toFixed(1) },
			eyebrowOpacity: getComputedStyle(h.querySelector('.dg-accessibility-eyebrow')).opacity,
			titleOpacity: getComputedStyle(h.querySelector('.dg-accessibility-title')).opacity,
			introOpacity: getComputedStyle(h.querySelector('.dg-accessibility-intro')).opacity,
			searchOpacity: getComputedStyle(h.querySelector('.dg-accessibility-search')).opacity,
			scripts: Array.from(document.querySelectorAll('script[type="module"],script[src]')).map((s) => s.src || '[inline]').filter((s) => s.includes('accessibility') || s.includes('doc-filter') || s.includes('motion')),
		};
	});
	console.log('===', lang, reducedMotion, baseURL);
	console.log(JSON.stringify(state, null, 2));
	console.log('errors', errors);
	console.log('failed', failed);
	console.log('responses', responses);
	await done();
}

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		await probe(browser, 'en', 'no-preference');
		await probe(browser, 'en', 'reduce');
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });
