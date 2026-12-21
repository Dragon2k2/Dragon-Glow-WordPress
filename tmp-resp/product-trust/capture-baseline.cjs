/* Capture the English baseline from the PRE-FIX stylesheets (HEAD content),
   without touching the working tree: the theme CSS requests are intercepted
   and fulfilled with `git show HEAD:<path>`.

   Usage: node tmp-resp/product-trust/capture-baseline.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { urlFor, sweepWidths } = require('../lib/target.cjs');
const { execSync } = require('child_process');
const fs = require('fs');

const WIDTHS = [320, 390, 540, 639, 640, 768, 900, 1023, 1024, 1040, 1080, 1099, 1100, 1152, 1199, 1200, 1279, 1280, 1366, 1440, 1600, 1920];

const head = (p) => execSync(`git show HEAD:${p}`, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

/* Same geometry probe as verify.cjs, so the two files are directly comparable. */
function probe() {
	const host = document.querySelector('#product-info .dg-product-trust');
	if (!host) return { missing: true };
	const items = [...host.querySelectorAll('.dg-product-trust__item')];
	const hostTop = host.getBoundingClientRect().top;
	const rows = items.map((item, i) => {
		const b = item.getBoundingClientRect();
		return {
			i,
			x: Math.round(b.left),
			w: Math.round(b.width),
			/* Relative to the badge block — see verify.cjs for why. */
			top: Math.round(b.top - hostTop),
			h: Math.round(b.height),
			font: getComputedStyle(item).fontSize,
			icon: getComputedStyle(item.querySelector('.material-symbols-outlined')).fontSize,
			lines: (() => {
				const r = document.createRange();
				r.selectNodeContents(item.lastElementChild);
				return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
			})(),
		};
	});
	const tops = [...new Set(rows.map((r) => r.top))];
	return {
		rows: tops.length,
		rowTops: tops,
		hostH: Math.round(host.getBoundingClientRect().height),
		colGap: getComputedStyle(host).columnGap,
		items: rows,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
	const page = await ctx.newPage();

	await page.route('**/*', (route) => {
		const url = route.request().url();
		if (/analytics|gtag|googletagmanager/i.test(url)) return route.abort();
		if (route.request().resourceType() === 'image') return route.abort();
		if (/\/style\.css(\?|$)/.test(url)) {
			return route.fulfill({ contentType: 'text/css', body: head('wp-content/themes/dragon-glow/style.css') });
		}
		if (/\/assets\/css\/single-product\.css(\?|$)/.test(url)) {
			return route.fulfill({ contentType: 'text/css', body: head('wp-content/themes/dragon-glow/assets/css/single-product.css') });
		}
		return route.continue();
	});

	await page.goto(urlFor({ lang: 'en', path: '/product/blushbloome-petal-blush/' }), {
		waitUntil: 'domcontentloaded',
		timeout: 60000,
	});
	await page.waitForSelector('#product-info .dg-product-trust', { timeout: 60000 });
	await page.evaluate(() => document.fonts.ready);

	const rows = await sweepWidths(page, WIDTHS, probe, { settle: 130 });
	const out = {};
	for (const r of rows) {
		const { width, ...rest } = r;
		out[width] = rest;
		console.log(`  @${width} rows ${rest.rows} hostH ${rest.hostH} gap ${rest.colGap} font ${rest.items?.[0]?.font} icon ${rest.items?.[0]?.icon}`);
	}

	fs.writeFileSync('tmp-resp/product-trust/en-baseline.json', JSON.stringify(out, null, 1));
	console.log('\nwrote tmp-resp/product-trust/en-baseline.json');
	await browser.close();
})();
