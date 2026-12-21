/* Does the DESKTOP primary nav have an active state when a page is current?

   The user asked: "kiểm tra xem đã có sẵn code của màu active khi click vào các
   <li> của thẻ đó chưa?" — check whether .dg-nav-primary items already get an
   active colour when their page is open.

   Measures, on localhost, for each route:
     - which <li> carry `current-menu-item` / `current_page_item`
     - what aria-current the <a> carries
     - computed colour of the <li> > <a> > <span> label, plus the resting label
     - whether ANY rule in the loaded stylesheets matches the active item's
       label with a different colour

   Usage: node tmp-resp/shop-badge/nav-primary-active.cjs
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

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const route of ROUTES) {
			const { page, done } = await openPage(browser, { path: route.path, width: 1280, waitFor: '.dg-nav-primary' });
			page.setDefaultTimeout(20000);
			await page.waitForTimeout(500);

			const data = await page.evaluate(() => {
				const ul = document.querySelector('.dg-nav-primary > ul');
				if (!ul) return { error: 'no .dg-nav-primary > ul' };
				const items = [...ul.children].map((li) => {
					const a = li.querySelector('a');
					const span = a ? a.querySelector('span') : null;
					return {
						text: (span || a || li).textContent.trim(),
						liClass: li.className,
						aria: a ? a.getAttribute('aria-current') : null,
						href: a ? a.getAttribute('href') : null,
						spanColor: span ? getComputedStyle(span).color : null,
						spanWeight: span ? getComputedStyle(span).fontWeight : null,
						aColor: a ? getComputedStyle(a).color : null,
					};
				});
				return { items };
			});

			if (data.error) {
				console.log(`\n${route.path}  ERROR: ${data.error}`);
				await done();
				continue;
			}

			console.log(`\n── ${route.path}  (expect active: "${route.want}")`);
			for (const it of data.items) {
				const cur = /\bcurrent-menu-item\b|\bcurrent_page_item\b/.test(it.liClass);
				console.log(
					`   ${cur ? '●' : '○'} ${it.text.padEnd(10)} current=${cur ? 'YES' : 'no '} aria=${String(it.aria).padEnd(10)} span=${it.spanColor} w=${it.spanWeight}`
				);
			}

			/* Which stylesheet rules actually target the active label? Ask the CSSOM. */
			const activeRule = await page.evaluate(() => {
				const hit = [];
				for (const sheet of document.styleSheets) {
					let rules;
					try {
						rules = sheet.cssRules;
					} catch {
						continue;
					}
					const walk = (list) => {
						for (const r of list) {
							if (r.cssRules) {
								walk(r.cssRules);
								continue;
							}
							if (!r.selectorText || !r.style) continue;
							const sel = r.selectorText;
							if (!/current-menu-item|current_page_item/.test(sel)) continue;
							const el = document.querySelector('.dg-nav-primary li[class*="current-menu-item"], .dg-nav-primary li[class*="current_page_item"]');
							if (!el) continue;
							let matches = false;
							try {
								matches = el.matches(sel.replace(/>\s*a\b/g, ' > a').replace(/\s+/g, ' ')) ||
									!!el.querySelector(sel.split(',')[0].replace(/^.*?\s/, '').trim());
							} catch {
								matches = false;
							}
							hit.push({ sel, color: r.style.color || '(none)', matches });
						}
					};
					walk(rules);
				}
				return hit;
			});

			if (activeRule.length) {
				console.log('   CSS rules mentioning current-* in loaded sheets:');
				for (const r of activeRule) console.log(`     ${r.matches ? 'MATCH' : '  -  '} ${r.sel}  color=${r.color}`);
			} else {
				console.log('   CSS: no loaded rule targets current-menu-item (desktop nav)');
			}

			await done();
		}
	} finally {
		await browser.close();
	}
})();
