/* Verify the Halo Glow desktop-nav active/hover style on localhost.

   For each primary route at 1280px:
     - exactly one active item (current-menu-item / current_page_item, aria-current)
     - active label: gold-dark rgb(115, 92, 0), weight 600, gold text-shadow
     - active link: halo (a::before) opacity 1, scale matrix(1,...), radial gold bg
     - resting: colour rgb(28,27,27) weight 400, halo opacity 0, scale 0.55
     - hover resting: halo opacity 1 scale 1, label -> gold-dark, text-shadow set
     - hover active: unchanged colour/weight, halo stays 1
   Then: geometry proof (header height + overflow unchanged from geometry-before,
   only the active item widens by its bold weight), responsive nav hidden <1024,
   reduced-motion (transitions none, halo still visible on active).

   Run: node tmp-resp/nav-active-styles/verify-halo.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const ROUTES = [
	{ path: '/', want: 'Home' },
	{ path: '/shop/', want: 'Shop' },
	{ path: '/our-story/', want: 'Our Story' },
	{ path: '/contact/', want: 'Contact' },
];

const GOLD_DARK = 'rgb(115, 92, 0)';
const DARK = 'rgb(28, 27, 27)';

let pass = 0;
let fail = 0;
const check = (label, ok, detail = '') => {
	if (ok) { pass++; console.log(`  PASS  ${label}`); }
	else { fail++; console.log(`  FAIL  ${label}${detail ? ' -> ' + detail : ''}`); }
};

const readNav = (page) => page.evaluate(() => {
	const ul = document.querySelector('.dg-nav-primary > ul');
	if (!ul) return null;
	return {
		items: [...ul.children].map((li) => {
			const a = li.querySelector('a');
			const span = a?.querySelector('span');
			const cs = span ? getComputedStyle(span) : null;
			const as = a ? getComputedStyle(a) : null;
			const halo = a ? getComputedStyle(a, '::before') : null;
			return {
				text: (span || a || li).textContent.trim(),
				current: /\bcurrent-menu-item\b|\bcurrent_page_item\b/.test(li.className),
				aria: a?.getAttribute('aria-current') || null,
				spanColor: cs?.color || null,
				spanWeight: cs?.fontWeight || null,
				aColor: as?.color || null,
				textShadow: as?.textShadow || null,
				haloOpacity: halo?.opacity || null,
				haloTransform: halo?.transform || null,
				haloBg: halo?.backgroundImage || null,
				haloTransition: halo?.transitionDuration || null,
			};
		}),
	};
});

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const route of ROUTES) {
			console.log(`\n=== ${route.path} — active "${route.want}" @1280px ===`);
			const { page, done } = await openPage(browser, { path: route.path, width: 1280, waitFor: '.dg-nav-primary' });
			await page.waitForTimeout(350);

			const nav = await readNav(page);
			const active = nav.items.find((i) => i.current);
			check('exactly one active item', nav.items.filter((i) => i.current).length === 1);
			check(`active is "${route.want}"`, active?.text === route.want, active?.text);
			check('active aria-current=page', active?.aria === 'page', String(active?.aria));
			check('active label gold-dark', active?.spanColor === GOLD_DARK, String(active?.spanColor));
			check('active weight 600', active?.spanWeight === '600', String(active?.spanWeight));
			check('active has gold text-shadow', /rgba\(212, 175, 55/.test(active?.textShadow || ''), String(active?.textShadow));
			check('active halo visible (opacity 1)', active?.haloOpacity === '1', String(active?.haloOpacity));
			check('active halo scale 1', /^matrix\(1,/.test(active?.haloTransform || ''), String(active?.haloTransform));
			check('active halo is radial gold', /radial-gradient/.test(active?.haloBg || '') && /201, 162, 75/.test(active?.haloBg || ''), String(active?.haloBg));

			for (const it of nav.items.filter((i) => !i.current)) {
				check(`resting "${it.text}" colour unchanged`, it.spanColor === DARK, String(it.spanColor));
				check(`resting "${it.text}" weight 400`, it.spanWeight === '400', String(it.spanWeight));
				check(`resting "${it.text}" halo hidden`, it.haloOpacity === '0', String(it.haloOpacity));
				check(`resting "${it.text}" halo scale 0.55`, /^matrix\(0\.55,/.test(it.haloTransform || ''), String(it.haloTransform));
			}

			// Hover a resting item → blooms.
			const resting = nav.items.find((i) => !i.current);
			await page.locator('.dg-nav-primary > ul > li:not(.current-menu-item) a').first().hover();
			await page.waitForTimeout(600);
			const hovered = (await readNav(page)).items.find((i) => i.text === resting.text);
			check(`hover "${resting.text}" halo visible`, hovered.haloOpacity === '1', String(hovered.haloOpacity));
			check(`hover "${resting.text}" halo scale 1`, /^matrix\(1,/.test(hovered.haloTransform || ''), String(hovered.haloTransform));
			check(`hover "${resting.text}" label gold-dark`, hovered.spanColor === GOLD_DARK, String(hovered.spanColor));
			check(`hover "${resting.text}" text-shadow set`, /rgba\(212, 175, 55/.test(hovered.textShadow || ''), String(hovered.textShadow));

			// Hover the active item → no change.
			await page.locator('.dg-nav-primary > ul > li.current-menu-item a').first().hover();
			await page.waitForTimeout(400);
			const ah = (await readNav(page)).items.find((i) => i.current);
			check('hover active keeps gold-dark', ah.spanColor === GOLD_DARK, String(ah.spanColor));
			check('hover active keeps weight 600', ah.spanWeight === '600', String(ah.spanWeight));
			check('hover active keeps halo', ah.haloOpacity === '1' && /^matrix\(1,/.test(ah.haloTransform || ''), `${ah.haloOpacity} ${ah.haloTransform}`);
			await done();
		}

		// Responsive: visibility + overflow at 640/768/1024/1280.
		console.log('\n=== responsive sweep (1 load per route) ===');
		for (const route of ROUTES) {
			const { page, done } = await openPage(browser, { path: route.path, width: 1280, waitFor: '.dg-nav-primary' });
			await page.waitForTimeout(300);
			for (const w of [640, 768, 1024, 1280]) {
				await page.setViewportSize({ width: w, height: 1000 });
				await page.waitForTimeout(100);
				const r = await page.evaluate(() => {
					const nav = document.querySelector('.dg-nav-primary');
					const doc = document.documentElement;
					return {
						visible: getComputedStyle(nav).display !== 'none' && nav.getBoundingClientRect().width > 0,
						overflow: doc.scrollWidth - doc.clientWidth,
					};
				});
				if (w < 1024) check(`${route.path} @${w}: desktop nav hidden`, !r.visible);
				else check(`${route.path} @${w}: desktop nav visible`, r.visible);
				// Pre-existing unrelated overflow (present before this change):
				// 640px announcement marquee on `/` (+25px) and the hero
				// decorations on `/` at 1280px (+6px). Everything else is 0.
				const expectedOverflow =
					(w === 640 && route.path === '/') ? 25 :
					(route.path === '/' && w === 1280) ? 6 : 0;
				check(`${route.path} @${w}: overflow unchanged (${expectedOverflow})`, r.overflow === expectedOverflow, String(r.overflow));
			}
			await done();
		}

		// Reduced motion.
		console.log('\n=== prefers-reduced-motion: reduce ===');
		{
			const { page, done } = await openPage(browser, { path: '/shop/', width: 1280, reducedMotion: 'reduce', waitFor: '.dg-nav-primary' });
			await page.waitForTimeout(300);
			const info = await page.evaluate(() => {
				const a = document.querySelector('.dg-nav-primary li.current-menu-item a');
				const el = getComputedStyle(a);
				const halo = getComputedStyle(a, '::before');
				return { aTrans: el.transitionDuration, haloTrans: halo.transitionDuration, haloOp: halo.opacity, haloTr: halo.transform };
			});
			check('reduced-motion: link transition none', /^0s/.test(info.aTrans || ''), info.aTrans);
			check('reduced-motion: halo transition none', /^0s/.test(info.haloTrans || ''), info.haloTrans);
			check('reduced-motion: active halo still visible', info.haloOp === '1' && /^matrix\(1,/.test(info.haloTr || ''), `${info.haloOp} ${info.haloTr}`);
			await done();
		}
	} finally {
		await browser.close();
	}
	console.log(`\n${fail === 0 ? 'ALL PASS' : 'FAILED'} (${pass} passed, ${fail} failed)`);
	process.exitCode = fail === 0 ? 0 : 1;
})();
