/* Final gate: the exact three German configurations planned for shipping,
   measured at every width in their band (not just the band edge).

   Usage: node tmp-resp/product-trust/verify-plan.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

/* [label, fontPx, colGapPx, iconPx, iconGapPx, widths] */
const PLAN = [
	['narrow 1024-1099', 10, 4, 14, 3, [1024, 1040, 1080, 1099]],
	['mid 1100-1199', 11, 6, 14, 3, [1100, 1120, 1152, 1199]],
	['wide >=1280', 13, 8, 16, 4, [1280, 1366, 1440, 1600, 1920]],
];

const SETUP = `(() => {
  const host = document.querySelector('#product-info .dg-product-trust');
  const items = [...host.querySelectorAll('.dg-product-trust__item')];
  window.__apply = (font, gap, icon, itemGap) => {
    host.style.columnGap = gap + 'px';
    for (const it of items) {
      it.style.fontSize = font + 'px';
      it.style.gap = itemGap + 'px';
      it.querySelector('.material-symbols-outlined').style.fontSize = icon + 'px';
    }
  };
  window.__slack = () => {
    const hostW = host.getBoundingClientRect().width;
    const sum = items.reduce((s, i) => s + i.getBoundingClientRect().width, 0);
    const gap = parseFloat(getComputedStyle(host).columnGap) || 0;
    return {
      rows: new Set(items.map((i) => Math.round(i.getBoundingClientRect().top))).size,
      slack: Math.round((hostW - sum - gap * (items.length - 1)) * 10) / 10,
      itemH: Math.round(items[0].getBoundingClientRect().height * 10) / 10,
      textLines: (() => {
        const r = document.createRange();
        r.selectNodeContents(items[0].lastElementChild);
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
      })(),
    };
  };
  return true;
})()`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const { page, done } = await openPage(browser, {
		lang: 'de',
		path: '/product/blushbloome-petal-blush/',
		width: 1024,
		waitFor: '#product-info .dg-product-trust',
	});
	await page.evaluate(SETUP);

	let fails = 0;
	for (const [label, font, gap, icon, ig, widths] of PLAN) {
		console.log(`\n${label} → font ${font}px gap ${gap}px icon ${icon}px itemGap ${ig}px`);
		for (const w of widths) {
			await page.setViewportSize({ width: w, height: 1000 });
			await page.waitForTimeout(110);
			const r = await page.evaluate(
				([f, g, i, g2]) => {
					window.__apply(f, g, i, g2);
					return window.__slack();
				},
				[font, gap, icon, ig]
			);
			const ok = r.rows === 1 && r.slack >= 10 && r.textLines === 1;
			if (!ok) fails += 1;
			console.log(
				`  @${String(w).padEnd(5)} rows ${r.rows} slack ${String(r.slack).padEnd(6)} itemH ${String(r.itemH).padEnd(5)} labelLines ${r.textLines} ${ok ? 'PASS' : 'FAIL'}`
			);
		}
	}

	console.log(fails === 0 ? '\nPLAN OK — every width keeps one row with >=10px free' : `\n${fails} BAD WIDTH(S)`);
	await done();
	await browser.close();
})();
