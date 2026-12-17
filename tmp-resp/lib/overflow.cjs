/* Narrow the overflow report: is the drawer (off-canvas, translated) the only
   cause, or is there genuine content overflow? Also reports what the browser
   itself considers scrollable.

   Run: node tmp-resp/lib/overflow3.cjs */
'use strict';

const { chromium } = require('playwright');
const { openPage, sweepWidths } = require('./target.cjs');

const WIDTHS = [1440, 1280, 1024, 768, 640, 390, 320];

const probe = () => {
	const docW = document.documentElement.clientWidth;
	const drawer = document.querySelector('.dg-mobile-menu');
	const dRect = drawer && drawer.getBoundingClientRect();
	const dCs = drawer && getComputedStyle(drawer);

	// Genuine overflow = document scrolls AND the widest culprit is not inside
	// the off-canvas drawer.
	const hits = [];
	for (const el of document.querySelectorAll('body *')) {
		const cs = getComputedStyle(el);
		if (cs.position === 'fixed') continue;
		if (drawer && drawer.contains(el)) continue; // drawer handled separately
		const r = el.getBoundingClientRect();
		if (r.width < 1 || r.height < 1) continue;
		let clipped = false;
		for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
			const ps = getComputedStyle(p);
			if (ps.overflowX !== 'visible' && p.getBoundingClientRect().right <= docW + 0.5) {
				clipped = true;
				break;
			}
		}
		const over = r.right - docW;
		if (over > 0.5 && !clipped) hits.push({ over: +over.toFixed(1), tag: el.tagName.toLowerCase(), cls: (el.getAttribute('class') || '').slice(0, 55) });
	}
	hits.sort((a, b) => b.over - a.over);

	return {
		scrollOver: document.documentElement.scrollWidth - docW,
		drawerLeft: dRect ? +dRect.left.toFixed(0) : null,
		drawerTransform: dCs ? dCs.transform : null,
		drawerVisibility: dCs ? dCs.visibility : null,
		drawerInert: drawer ? drawer.hasAttribute('inert') || drawer.getAttribute('aria-hidden') : null,
		contentHits: hits.slice(0, 3),
	};
};

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	for (const lang of ['en', 'de']) {
		const { page, done } = await openPage(browser, { lang, width: 1440, waitFor: '.dg-home-hero__stats' });
		const rows = await sweepWidths(page, WIDTHS, probe);
		console.log(`\n### ${lang.toUpperCase()}`);
		for (const r of rows) {
			console.log(
				`  ${String(r.width).padStart(5)}px  scrollOver=${String(r.scrollOver).padStart(4)}` +
					`  drawer@${String(r.drawerLeft).padStart(5)} aria-hidden=${r.drawerInert}` +
					`  contentHits=${r.contentHits.length}`
			);
			for (const t of r.contentHits) console.log(`          +${String(t.over).padStart(6)}  ${t.tag}.${t.cls}`);
		}
		await done();
	}
	await browser.close();
})();
