'use strict';

/* Verify search + TOC interactions on the 3 pages whose hero was consolidated. */

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const PAGES = ['/privacy-policy/', '/terms-of-service/', '/cookie-policy/'];

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let failures = 0;
	try {
		for (const pathName of PAGES) {
			const { page, done } = await openPage(browser, { path: pathName, width: 1280, height: 900 });
			const errors = [];
			page.on('pageerror', (err) => errors.push(err.message));
			const search = page.locator('[data-dg-doc-search] input[type="search"], [data-dg-doc-search] input[type="text"]').first();
			const count = await search.count();
			if (!count) { console.log(`FAIL  ${pathName}: no search input`); failures++; await done(); continue; }
			await search.fill('zzzz-no-match-xyz');
			await page.waitForTimeout(150);
			const emptyVisible = await page.locator('[data-dg-doc-search] [data-dg-search-empty], [data-dg-doc-search] .dg-search-empty').first().isVisible().catch(() => false);
			await search.fill('');
			await page.waitForTimeout(150);
			const hiddenCount = await page.locator('[data-dg-filter-item][hidden]').count();
			const tocLinks = await page.locator('.dg-document-toc__nav-link').count();
			const ok = errors.length === 0 && emptyVisible && hiddenCount === 0 && tocLinks > 0;
			console.log(`${ok ? 'PASS' : 'FAIL'}  ${pathName}: emptyVisible=${emptyVisible}, hiddenAfterClear=${hiddenCount}, tocLinks=${tocLinks}, errors=${errors.length}`);
			if (!ok) failures++;
			await done();
		}
	} finally {
		await browser.close();
	}
	process.exit(failures ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
