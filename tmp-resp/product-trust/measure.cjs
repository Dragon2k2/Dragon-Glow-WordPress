/* Measure the single-product trust badge row (EN vs DE) at every breakpoint.
   Reports per-item geometry + which items share a row, so we can see exactly
   where the German labels push a badge onto its own line.

   Usage: node tmp-resp/product-trust/measure.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('../lib/target.cjs');

const WIDTHS = [320, 390, 640, 768, 900, 1024, 1100, 1200, 1279, 1280, 1440, 1920];

function probe() {
	const host = document.querySelector('#product-info .dg-product-trust');
	if (!host) return { missing: true };
	const items = [...host.querySelectorAll('.dg-product-trust__item')];
	const hostStyle = getComputedStyle(host);
	const rows = items.map((item, i) => {
		const b = item.getBoundingClientRect();
		const label = item.lastElementChild;
		const lb = label.getBoundingClientRect();
		const cs = getComputedStyle(item);
		const lines = (() => {
			const r = document.createRange();
			r.selectNodeContents(label);
			return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
		})();
		return {
			i,
			text: label.textContent.trim(),
			x: Math.round(b.left),
			right: Math.round(b.right),
			w: Math.round(b.width),
			top: Math.round(b.top),
			h: Math.round(b.height),
			labelW: Math.round(lb.width),
			labelLines: lines,
			font: cs.fontSize,
			icon: getComputedStyle(item.querySelector('.material-symbols-outlined')).fontSize,
		};
	});
	// Group items by visual row.
	const rowTops = [];
	for (const r of rows) {
		if (!rowTops.some((t) => Math.abs(t - r.top) < 4)) rowTops.push(r.top);
	}
	rowTops.sort((a, b) => a - b);
	const rowMap = rows.map((r) => rowTops.findIndex((t) => Math.abs(t - r.top) < 4));
	return {
		display: hostStyle.display,
		flexWrap: hostStyle.flexWrap,
		justify: hostStyle.justifyContent,
		columnGap: hostStyle.columnGap,
		rowGap: hostStyle.rowGap,
		hostW: Math.round(host.getBoundingClientRect().width),
		hostH: Math.round(host.getBoundingClientRect().height),
		itemsWidth: rows.reduce((s, r) => s + r.w, 0),
		rowCount: rowTops.length,
		rows,
		rowMap,
		docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
	};
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	for (const lang of ['en', 'de']) {
		const { page, done } = await openPage(browser, {
			lang,
			path: '/product/blushbloome-petal-blush/',
			waitFor: '#product-info .dg-product-trust',
		});
		console.log(`\n===== ${lang.toUpperCase()} =====`);
		const out = await sweepWidths(page, WIDTHS, probe, { settle: 140 });
		for (const r of out) {
			if (r.missing) {
				console.log(`  @${r.width} MISSING`);
				continue;
			}
			const rowsTxt = r.rows
				.map((it) => `#${it.i}(row${r.rowMap[it.i]} ${it.w}px "${it.text}" ${it.font} lines${it.labelLines})`)
				.join(' | ');
			console.log(
				`  @${String(r.width).padEnd(4)} host ${r.hostW}x${r.hostH} rows ${r.rowCount} wrap ${r.flexWrap} gap ${r.columnGap} ovf ${r.docOverflow}\n        ${rowsTxt}`
			);
		}
		await done();
	}
	await browser.close();
})();
