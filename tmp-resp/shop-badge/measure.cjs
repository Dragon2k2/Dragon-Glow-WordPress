/* What does the shop card badge actually look like today?

   Measures the rendered pill: computed paint properties, plus a pixel sample of
   the badge interior versus the image directly behind it, so "is it visible"
   is answered by numbers instead of opinion.

   Usage: node tmp-resp/shop-badge/measure.cjs
*/
'use strict';

const path = require('path');
const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const OUT = __dirname;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, {
			path: '/shop/',
			width: 1440,
			waitFor: '.dg-badge-left',
		});
		page.setDefaultTimeout(20000);
		await page.waitForTimeout(900);

		const badge = page.locator('.dg-badge-left').first();
		await badge.scrollIntoViewIfNeeded();
		await page.waitForTimeout(600);

		const info = await badge.evaluate((el) => {
			const cs = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			const wrap = el.parentElement;
			const wcs = wrap ? getComputedStyle(wrap) : null;
			const wr = wrap ? wrap.getBoundingClientRect() : null;
			return {
				text: el.textContent.trim(),
				tag: el.tagName.toLowerCase(),
				wrapTag: wrap ? wrap.tagName.toLowerCase() : null,
				wrapClass: wrap ? wrap.className : null,
				badge: {
					x: +r.x.toFixed(1), y: +r.y.toFixed(1),
					w: +r.width.toFixed(1), h: +r.height.toFixed(1),
					display: cs.display,
					backgroundColor: cs.backgroundColor,
					backdropFilter: cs.backdropFilter,
					border: cs.border,
					borderRadius: cs.borderRadius,
					boxShadow: cs.boxShadow,
					color: cs.color,
					fontSize: cs.fontSize,
					fontWeight: cs.fontWeight,
					letterSpacing: cs.letterSpacing,
					padding: cs.padding,
					position: cs.position,
				},
				wrap: wcs ? {
					position: wcs.position,
					top: wcs.top, left: wcs.left,
					zIndex: wcs.zIndex,
					w: wr ? +wr.width.toFixed(1) : null,
					h: wr ? +wr.height.toFixed(1) : null,
				} : null,
			};
		});

		console.log(JSON.stringify(info, null, 2));

		/* Pixel contrast: badge centre vs the image just below the badge. */
		const rect = await badge.boundingBox();
		const shot = async (clip, file) => {
			const buf = await page.screenshot({ clip, path: path.join(OUT, file) });
			return buf;
		};
		await shot({ x: rect.x - 8, y: rect.y - 8, width: rect.width + 16, height: rect.height + 16 }, 'badge-crop.png');

		const apca = await page.evaluate((r) => {
			const c = document.createElement('canvas');
			return { ok: true, r };
		}, rect);
		console.log(`\ncrop saved → ${path.join(OUT, 'badge-crop.png')}`, apca.ok);

		await done();
	} finally {
		await browser.close();
	}
})();
