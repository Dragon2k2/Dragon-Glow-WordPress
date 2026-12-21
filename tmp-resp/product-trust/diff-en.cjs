/* Explain the EN "CHANGED" verdict: dump field-by-field diffs against the
   baseline so we can see whether anything real moved or only the capture
   method differed (e.g. injected stylesheets vs replaced ones).

   Usage: node tmp-resp/product-trust/diff-en.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');
const fs = require('fs');

const THEME = 'wp-content/themes/dragon-glow';
const WIDTHS = [320, 640, 1024, 1100, 1280, 1440];

function probe() {
	const host = document.querySelector('#product-info .dg-product-trust');
	const items = [...host.querySelectorAll('.dg-product-trust__item')];
	const rows = items.map((item, i) => {
		const b = item.getBoundingClientRect();
		return {
			i,
			x: Math.round(b.left),
			w: Math.round(b.width),
			top: Math.round(b.top),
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
	const baseline = JSON.parse(fs.readFileSync('tmp-resp/product-trust/en-baseline.json', 'utf8'));
	const browser = await chromium.launch({ channel: 'chrome' });
	const { page, done } = await openPage(browser, {
		lang: 'en',
		path: '/product/blushbloome-petal-blush/',
		width: 1280,
		waitFor: '#product-info .dg-product-trust',
		styles: [
			fs.readFileSync(`${THEME}/style.css`, 'utf8'),
			fs.readFileSync(`${THEME}/assets/css/single-product.css`, 'utf8'),
		],
	});

	const now = await sweepWidths(page, WIDTHS, probe, { settle: 130 });
	for (const r of now) {
		const base = baseline[r.width];
		console.log(`\n@${r.width}`);
		console.log(`  hostH  ${base.hostH} → ${r.hostH}`);
		console.log(`  colGap ${base.colGap} → ${r.colGap}`);
		console.log(`  rows   ${base.rows} → ${r.rows}`);
		console.log(`  ovf    ${base.docOverflow} → ${r.docOverflow}`);
		for (let i = 0; i < Math.max(base.items.length, r.items.length); i += 1) {
			const a = base.items[i];
			const b = r.items[i];
			if (!a || !b) {
				console.log(`  item ${i}: missing on one side`);
				continue;
			}
			const diffs = Object.keys(b).filter((k) => a[k] !== b[k]);
			console.log(
				`  item ${i}: ${diffs.length === 0 ? 'identical' : diffs.map((k) => `${k} ${a[k]}→${b[k]}`).join(', ')}`
			);
		}
	}
	await done();
	await browser.close();
})();
