/* Screenshot the badge block before/after so the fix can be eyeballed:
   - after-<w>.png: working tree (fixed)
   - before-<w>.png: HEAD stylesheets served in place of the live ones

   Usage: node tmp-resp/product-trust/shots.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('../lib/target.cjs');
const { execSync } = require('child_process');

const WIDTHS = [1024, 1100, 1280, 1440];
const head = (p) => execSync(`git show HEAD:${p}`, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

async function shoot(browser, { lang, width, before, path }) {
	const ctx = await browser.newContext({ viewport: { width, height: 1100 } });
	const page = await ctx.newPage();
	if (before) {
		await page.route('**/*', (route) => {
			const url = route.request().url();
			if (/analytics|gtag|googletagmanager/i.test(url)) return route.abort();
			if (route.request().resourceType() === 'image') return route.abort();
			if (/\/style\.css(\?|$)/.test(url)) {
				return route.fulfill({ contentType: 'text/css', body: head('wp-content/themes/dragon-glow/style.css') });
			}
			if (/\/assets\/css\/single-product\.css(\?|$)/.test(url)) {
				return route.fulfill({
					contentType: 'text/css',
					body: head('wp-content/themes/dragon-glow/assets/css/single-product.css'),
				});
			}
			return route.continue();
		});
	} else {
		await page.route('**/*', (route) => {
			const url = route.request().url();
			if (/analytics|gtag|googletagmanager/i.test(url)) return route.abort();
			if (route.request().resourceType() === 'image') return route.abort();
			return route.continue();
		});
	}

	await page.goto(urlFor({ lang, path: '/product/blushbloome-petal-blush/' }), {
		waitUntil: 'domcontentloaded',
		timeout: 60000,
	});
	await page.waitForSelector('#product-info .dg-product-trust', { timeout: 60000 });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(500);
	await page.locator('#product-info .dg-product-trust').scrollIntoViewIfNeeded();
	await page.waitForTimeout(200);
	await page.locator('#product-info .dg-product-trust').screenshot({ path });
	console.log(`  wrote ${path}`);
	await ctx.close();
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	for (const width of WIDTHS) {
		await shoot(browser, { lang: 'de', width, before: true, path: `tmp-resp/product-trust/before-de-${width}.png` });
		await shoot(browser, { lang: 'de', width, before: false, path: `tmp-resp/product-trust/after-de-${width}.png` });
	}
	await browser.close();
})();
