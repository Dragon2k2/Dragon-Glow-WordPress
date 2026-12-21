/* Capture primary-nav geometry (desktop header) on localhost so the halo
   style (active = Halo Glow, demo style #3) can be proven layout-neutral:
   the absolutely-positioned halo lives on ::before, so li/a rects, nav row
   height and document overflow must be identical before and after the CSS.

   Usage:
     node tmp-resp/nav-active-styles/halo-geometry.cjs baseline.json
     node tmp-resp/nav-active-styles/halo-geometry.cjs after.json
*/
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const OUT = path.resolve(process.argv[2] || 'geometry.json');
const CASES = [
	{ lang: 'en', path: '/' },
	{ lang: 'en', path: '/shop/' },
	{ lang: 'de', path: '/', widths: [1024, 1100, 1279, 1280, 1440] },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const out = {};
	try {
		for (const c of CASES) {
			const widths = c.widths || [1024, 1280, 1440];
			const { page, done } = await openPage(browser, {
				lang: c.lang, path: c.path, width: 1280, waitFor: '.dg-nav-primary',
			});
			await page.waitForTimeout(300);
			for (const w of widths) {
				await page.setViewportSize({ width: w, height: 1000 });
				await page.waitForTimeout(80);
				const key = `${c.lang}${c.path}@${w}`;
				out[key] = await page.evaluate(() => {
					const nav = document.querySelector('.dg-nav-primary');
					const ul = nav.querySelector('ul');
					const lis = [...ul.children].map((li) => {
						const a = li.querySelector('a');
						const r = a.getBoundingClientRect();
						return {
							text: a.textContent.trim(),
							x: +r.x.toFixed(2), y: +r.y.toFixed(2),
							w: +r.width.toFixed(2), h: +r.height.toFixed(2),
							display: getComputedStyle(a).display,
						};
					});
					const nr = nav.getBoundingClientRect();
					const header = document.querySelector('.header-nav').getBoundingClientRect();
					const doc = document.documentElement;
					return {
						nav: { x: +nr.x.toFixed(2), y: +nr.y.toFixed(2), w: +nr.width.toFixed(2), h: +nr.height.toFixed(2) },
						headerH: +header.height.toFixed(2),
						overflow: doc.scrollWidth - doc.clientWidth,
						lis,
					};
				});
			}
			await done();
		}
	} finally {
		await browser.close();
	}
	fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
	console.log('wrote', OUT, Object.keys(out).length, 'cases');
})();
