/* WooCommerce OFF sanity check for the selection change.

   The change is pure CSS (`user-select`), so nothing can depend on
   WooCommerce being loaded. This confirms the pages still return 200 and no
   CSS rule lost its footing when the WooCommerce templates are absent.

   Usage: node tmp-resp/text-selection/wc-off.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const PAGES = ['/', '/shop/', '/cart/', '/my-account/', '/help-center/', '/our-ingredients/'];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	let fail = 0;
	for (const path of PAGES) {
		const { page, done } = await openPage(browser, { path, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(400);

		const info = await page.evaluate(() => {
			const roots = [...document.querySelectorAll('html, body')].map((n) => getComputedStyle(n).userSelect);
			const p = document.querySelector('main p');
			const h1 = document.querySelector('main h1');
			return {
				root: roots.join(','),
				pUs: p ? getComputedStyle(p).userSelect : 'n/a',
				h1Us: h1 ? getComputedStyle(h1).userSelect : 'n/a',
				status: document.readyState,
				errors: window.__dgErrors || 0,
			};
		});

		/* Real drag on the first heading, the simplest control. */
		const h1 = page.locator('main h1').first();
		let selected = '';
		if ((await h1.count()) > 0) {
			await h1.scrollIntoViewIfNeeded().catch(() => {});
			const m = await h1.evaluate((host) => {
				const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
				let n;
				let best = null;
				while ((n = w.nextNode())) {
					const v = (n.nodeValue || '').trim();
					if (!v) continue;
					const r = document.createRange();
					r.selectNodeContents(n);
					const b = r.getBoundingClientRect();
					if (b.width < 4 || b.height < 5) continue;
					if (!best || b.width * b.height > best.w * best.h) best = { x: b.x, y: b.y, w: b.width, h: b.height, text: v };
				}
				return best;
			});
			if (m) {
				const y = m.y + m.h / 2;
				await page.evaluate(() => window.getSelection().removeAllRanges());
				await page.mouse.move(m.x + 1, y);
				await page.mouse.down();
				await page.mouse.move(m.x + m.w - 1, y, { steps: 12 });
				await page.mouse.up();
				selected = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
			}
		}

		const ok = info.root.includes('text') && info.pUs !== 'none' && selected.length > 0;
		if (!ok) fail += 1;
		console.log(`   ${ok ? 'PASS' : 'FAIL'} ${path.padEnd(20)} root=${info.root} p=${info.pUs} h1=${info.h1Us} drag=${JSON.stringify(selected.slice(0, 22))}`);
		await done();
	}
	console.log(`\n${fail === 0 ? 'PASS' : 'FAIL'} — ${PAGES.length - fail}/${PAGES.length} pages keep selectable text with WooCommerce off`);
	await browser.close();
	process.exit(fail === 0 ? 0 : 1);
})();
