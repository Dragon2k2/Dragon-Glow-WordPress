/* Find the element that actually lets the German page scroll horizontally at
   320px. Walking getBoundingClientRect alone gives false positives (marquee
   tracks sit inside overflow:hidden), so this checks clipped ancestors.

   Usage: node tmp-resp/product-trust/probe-hscroll.cjs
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
			const isClipped = (el) => {
				let p = el.parentElement;
				while (p && p !== document.documentElement) {
					const o = getComputedStyle(p).overflowX;
					if (o === 'hidden' || o === 'clip' || o === 'auto' || o === 'scroll') return true;
					p = p.parentElement;
				}
				return false;
			};
			const offenders = [];
			document.querySelectorAll('body *').forEach((el) => {
				const b = el.getBoundingClientRect();
				if (b.right <= vw + 1) return;
				if (isClipped(el)) return;
				const cls = (el.className || '').toString().split(/\s+/).slice(0, 3).join('.');
				offenders.push({
					sel: el.tagName.toLowerCase() + (cls ? '.' + cls : ''),
					right: Math.round(b.right),
					w: Math.round(b.width),
					text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 70),
				});
			});
			offenders.sort((a, b) => b.right - a.right);
			return {
				vw,
				docOverflow: document.documentElement.scrollWidth - vw,
				bodyOverflow: document.body.scrollWidth - vw,
				offenders: offenders.slice(0, 8),
			};
		});

		console.log(`\n===== ${lang.toUpperCase()} @320 =====`);
		console.log(`  docOverflow ${report.docOverflow} bodyOverflow ${report.bodyOverflow}`);
		for (const o of report.offenders) {
			console.log(`  right ${String(o.right).padEnd(5)} w ${String(o.w).padEnd(5)} ${o.sel}\n     "${o.text}"`);
		}
		await done();
	}
	await browser.close();
})();
