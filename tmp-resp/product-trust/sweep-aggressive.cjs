/* 1) Report the <html lang> attribute per language (so a German-scoped rule is
      even possible).
   2) For German, sweep aggressive gap/icon/letter-spacing configs to find the
      largest readable label font that still keeps one row at the narrow bands.

   Usage: node tmp-resp/product-trust/sweep-aggressive.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const WIDTHS = [1024, 1050, 1080, 1099, 1100, 1152, 1200, 1279, 1280, 1440, 1920];

/* [colGap, iconPx, iconGap, letterSpacing] */
const CONFIGS = [
	[20, 20, 4, 'normal'],
	[8, 16, 4, 'normal'],
	[6, 14, 3, 'normal'],
	[4, 14, 2, 'normal'],
	[4, 12, 2, 'normal'],
	[4, 12, 2, '-0.01em'],
	[6, 13, 3, '-0.005em'],
];

const SETUP = `(() => {
  const host = document.querySelector('#product-info .dg-product-trust');
  const items = [...host.querySelectorAll('.dg-product-trust__item')];
  window.__apply = (font, gap, icon, iconGap, ls) => {
    host.style.columnGap = gap + 'px';
    for (const it of items) {
      it.style.fontSize = font + 'px';
      it.style.gap = iconGap + 'px';
      it.style.letterSpacing = ls;
      it.querySelector('.material-symbols-outlined').style.fontSize = icon + 'px';
      it.lastElementChild.style.letterSpacing = ls;
    }
  };
  window.__rows = () => new Set(items.map((i) => Math.round(i.getBoundingClientRect().top))).size;
  return true;
})()`;

async function fit(page, cfg) {
	const [gap, icon, iconGap, ls] = cfg;
	let lo = 8;
	let hi = 16;
	let best = null;
	while (hi - lo > 0.25) {
		const mid = Math.round(((lo + hi) / 2) * 4) / 4;
		const rows = await page.evaluate(
			([f, g, i, ig, l]) => {
				window.__apply(f, g, i, ig, l);
				return window.__rows();
			},
			[String(mid), gap, icon, iconGap, ls]
		);
		if (rows === 1) {
			best = mid;
			lo = mid;
		} else hi = mid;
	}
	return best;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });

	for (const lang of ['en', 'de']) {
		const { page, done } = await openPage(browser, {
			lang,
			path: '/product/blushbloome-petal-blush/',
			width: 1280,
			waitFor: '#product-info .dg-product-trust',
		});
		const meta = await page.evaluate(() => ({
			lang: document.documentElement.lang,
			cls: document.documentElement.className,
			bodyCls: document.body.className.slice(0, 120),
		}));
		console.log(`${lang.toUpperCase()} html.lang = "${meta.lang}" html.class = "${meta.cls}"`);
		await done();
	}

	const { page, done } = await openPage(browser, {
		lang: 'de',
		path: '/product/blushbloome-petal-blush/',
		width: 1024,
		waitFor: '#product-info .dg-product-trust',
	});
	await page.evaluate(SETUP);

	console.log('\nDE — largest label font keeping ONE row (band → config)');
	console.log('width  ' + CONFIGS.map((c) => `g${c[0]}/i${c[1]}/${c[2]}${c[3] === 'normal' ? '' : '/ls'}`.padEnd(15)).join(''));
	for (const w of WIDTHS) {
		await page.setViewportSize({ width: w, height: 1000 });
		await page.waitForTimeout(110);
		const cells = [];
		for (const cfg of CONFIGS) cells.push(await fit(page, cfg));
		console.log(String(w).padEnd(6) + cells.map((c) => String(c ?? '—').padEnd(15)).join(''));
	}

	await done();
	await browser.close();
})();
