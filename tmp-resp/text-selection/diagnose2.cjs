/* Diagnose the 3 remaining BLOCKED targets, defensively.

   /shop/ has no `.dg-shop-card` wrapper (the earlier inspect dump shows the
   price span and `.dg-product-name` as siblings), so the old selector matched
   nothing and the run crashed. Selectors are now resolved by walking out from
   the text itself.

   For each: the topmost element under the glyph row, then a real drag along
   the row, then a programmatic selection to prove the DOM allows it.

   Usage: node tmp-resp/text-selection/diagnose2.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CASES = [
	{ page: '/shop/', sel: '.woocommerce-Price-amount.amount', label: 'card price', nth: 0 },
	{ page: '/shop/', sel: '.dg-product-name', label: 'card title', nth: 0 },
	{ page: '/my-account/', sel: '.dg-login__submit', label: 'submit label', nth: 0 },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	for (const c of CASES) {
		const { page, done } = await openPage(browser, { path: c.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		const el = page.locator(c.sel).nth(c.nth);
		const count = await el.count();
		if (count === 0) {
			console.log(`\n── ${c.label}: selector ${c.sel} matched nothing`);
			await done();
			continue;
		}
		await el.scrollIntoViewIfNeeded().catch(() => {});
		await page.waitForTimeout(250);

		const info = await el.evaluate((host) => {
			const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
			let node;
			let best = null;
			while ((node = walker.nextNode())) {
				if (!node.nodeValue || !node.nodeValue.trim()) continue;
				const range = document.createRange();
				range.selectNodeContents(node);
				const r = range.getBoundingClientRect();
				if (r.width < 4 || r.height < 6) continue;
				if (!best || r.width * r.height > best.w * best.h) best = { x: r.x, y: r.y, w: r.width, h: r.height, text: node.nodeValue.trim() };
			}
			if (!best) return { error: 'no text node inside host' };
			const y = best.y + best.h / 2;
			const d = (n) => (n ? `${n.tagName.toLowerCase()}.${(n.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.') || '(none)'}` : 'null');
			const at = (x, yy) => {
				const n = document.elementFromPoint(x, yy);
				return { desc: d(n), inside: !!(n && host.contains(n)) };
			};
			return {
				rect: best,
				y,
				host: d(host),
				userSelect: getComputedStyle(host).userSelect,
				start: at(best.x + 2, y),
				mid: at(best.x + best.w / 2, y),
				end: at(best.x + best.w - 2, y),
			};
		});

		console.log(`\n── ${c.label} (${c.sel})`);
		if (info.error) {
			console.log('   ', info.error);
			await done();
			continue;
		}
		console.log(`   host ${info.host} user-select=${info.userSelect}`);
		console.log(`   glyph "${info.rect.text.slice(0, 28)}" @${Math.round(info.rect.x)},${Math.round(info.rect.y)} ${Math.round(info.rect.w)}x${Math.round(info.rect.h)}`);
		console.log(`   under start ${JSON.stringify(info.start)}  mid ${JSON.stringify(info.mid)}  end ${JSON.stringify(info.end)}`);

		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(info.rect.x + 1, info.y);
		await page.mouse.down();
		await page.mouse.move(info.rect.x + info.rect.w - 1, info.y, { steps: 16 });
		await page.mouse.up();
		console.log('   drag along row  :', JSON.stringify(await page.evaluate(() => window.getSelection().toString().trim().slice(0, 40))));

		const forced = await el.evaluate((host) => {
			const range = document.createRange();
			range.selectNodeContents(host);
			const s = window.getSelection();
			s.removeAllRanges();
			s.addRange(range);
			const t = s.toString().trim().slice(0, 30);
			s.removeAllRanges();
			return t;
		});
		console.log('   programmatic    :', JSON.stringify(forced));

		await done();
	}
	await browser.close();
})();
