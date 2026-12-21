/* Find, per viewport width, the largest trust-badge label font-size that still
   keeps all three badges on ONE row (German is the long-text case). Sweeps a
   few gap/icon configurations so the fix can pick the least-shrinking one.

   Usage: node tmp-resp/product-trust/sweep-fit.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [1024, 1080, 1100, 1152, 1200, 1279, 1280, 1366, 1440, 1920];

/* [columnGap(px), icon(px)] candidates, most generous first. */
const CONFIGS = [
	[20, 20],
	[16, 20],
	[12, 20],
	[12, 18],
	[8, 18],
	[8, 16],
];

const SET = `(() => {
  const host = document.querySelector('#product-info .dg-product-trust');
  const items = [...host.querySelectorAll('.dg-product-trust__item')];
  window.__apply = (font, gap, icon) => {
    host.style.columnGap = gap + 'px';
    host.style.flexWrap = 'wrap';
    for (const it of items) {
      it.style.fontSize = font + 'px';
      it.querySelector('.material-symbols-outlined').style.fontSize = icon + 'px';
    }
  };
  window.__rows = () => {
    const tops = items.map((i) => Math.round(i.getBoundingClientRect().top));
    return new Set(tops).size;
  };
  window.__overflow = () =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth;
  return true;
})()`;

async function largestFittingFont(page, gap, icon) {
	/* Bisect on 0.25px steps between 8 and 16. */
	let lo = 8;
	let hi = 16;
	let best = null;
	while (hi - lo > 0.25) {
		const mid = Math.round(((lo + hi) / 2) * 4) / 4;
		const rows = await page.evaluate(
			([f, g, i]) => {
				window.__apply(f, g, i);
				return window.__rows();
			},
			[`${mid}`, gap, icon]
		);
		if (rows === 1) {
			best = mid;
			lo = mid;
		} else {
			hi = mid;
		}
	}
	await page.evaluate(([f, g, i]) => window.__apply(f, g, i), [String(best ?? lo), gap, icon]);
	const final = await page.evaluate(() => ({
		rows: window.__rows(),
		ovf: window.__overflow(),
		host: Math.round(document.querySelector('#product-info .dg-product-trust').getBoundingClientRect().width),
	}));
	return { font: best, ...final };
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const { page, done } = await openPage(browser, {
		lang: 'de',
		path: '/product/blushbloome-petal-blush/',
		width: 1024,
		waitFor: '#product-info .dg-product-trust',
	});
	await page.evaluate(SET);

	console.log('DE — largest label font-size that keeps ONE row');
	console.log('width  hostW  ' + CONFIGS.map(([g, i]) => `gap${g}/ic${i}`.padEnd(12)).join(''));

	const table = {};
	for (const w of WIDTHS) {
		await page.setViewportSize({ width: w, height: 1000 });
		await page.waitForTimeout(120);
		const cells = [];
		for (const [gap, icon] of CONFIGS) {
			const r = await largestFittingFont(page, gap, icon);
			cells.push(r);
		}
		table[w] = cells;
		const host = cells[0].host;
		console.log(
			`${String(w).padEnd(6)} ${String(host).padEnd(6)} ` +
				cells.map((c) => `${c.font ?? '—'}/${c.rows}r`.padEnd(12)).join('')
		);
	}

	await page.evaluate(() => window.__apply(11, 8, 16));
	await done();
	await browser.close();
})();
