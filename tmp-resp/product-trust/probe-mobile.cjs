/* Diagnose the 34px horizontal overflow on German mobile (320px) and confirm
   which element paints past the viewport.

   Usage: node tmp-resp/product-trust/probe-mobile.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	for (const lang of ['en', 'de']) {
		const { page, done } = await openPage(browser, {
			lang,
			path: '/product/blushbloome-petal-blush/',
			width: 320,
			waitFor: '#product-info .dg-product-trust',
		});

		const report = await page.evaluate(() => {
			const vw = document.documentElement.clientWidth;
			const out = [];
			document.querySelectorAll('#product-info .dg-product-trust, #product-info .dg-product-trust *').forEach((el) => {
				const b = el.getBoundingClientRect();
				const cs = getComputedStyle(el);
				out.push({
					sel: el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(/\s+/).filter(Boolean).join('.'),
					x: Math.round(b.left),
					right: Math.round(b.right),
					w: Math.round(b.width),
					overflowRight: Math.round(b.right - vw),
					scrollW: el.scrollWidth,
					clientW: el.clientWidth,
					font: cs.fontSize,
					ws: cs.whiteSpace,
					flex: cs.flex,
					minW: cs.minWidth,
					display: cs.display,
					text: el.children.length ? '' : el.textContent.trim(),
				});
			});
			// Widest offender on the whole page, for context.
			let worst = null;
			document.querySelectorAll('body *').forEach((el) => {
				const b = el.getBoundingClientRect();
				if (b.right > vw + 1 && (!worst || b.right > worst.right)) {
					worst = {
						sel: el.tagName.toLowerCase() + '.' + (el.className || '').toString().split(/\s+/).slice(0, 3).join('.'),
						right: Math.round(b.right),
						w: Math.round(b.width),
						text: (el.textContent || '').trim().slice(0, 60),
					};
				}
			});
			return { vw, trust: out, worstPageOffender: worst };
		});

		console.log(`\n===== ${lang.toUpperCase()} @320 (vw ${report.vw}) =====`);
		for (const r of report.trust) {
			console.log(
				`  right ${String(r.right).padEnd(4)} w ${String(r.w).padEnd(4)} over ${String(r.overflowRight).padEnd(4)}` +
					` scrollW ${r.scrollW}/${r.clientW} font ${r.font} ws ${r.ws} flex ${r.flex} minW ${r.minW} disp ${r.display}\n    ${r.sel}\n    "${r.text}"`
			);
		}
		console.log('  worst page offender:', JSON.stringify(report.worstPageOffender));
		await done();
	}
	await browser.close();
})();
