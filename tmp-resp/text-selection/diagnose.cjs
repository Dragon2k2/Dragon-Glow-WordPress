/* Diagnose the 3 remaining BLOCKED targets.

   Shop card price/title sit under a card that also renders an absolutely
   positioned wishlist button (z-20) and a quick-add bar that may overlay the
   text on hover/focus. The account submit button starts with a Material
   Symbols ligature. Both patterns can make a drag land on the wrong node.

   For each target: the real topmost element at the drag start / mid / end,
   plus a retry that drags strictly along the glyph row.

   Usage: node tmp-resp/text-selection/diagnose.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CASES = [
	{ page: '/shop/', sel: '.dg-shop-card .woocommerce-Price-amount.amount', label: 'card price' },
	{ page: '/shop/', sel: '.dg-product-name', label: 'card title' },
	{ page: '/my-account/', sel: '.dg-login__submit', label: 'submit label' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	for (const c of CASES) {
		const { page, done } = await openPage(browser, { path: c.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		const el = page.locator(c.sel).first();
		await el.scrollIntoViewIfNeeded().catch(() => {});
		await page.waitForTimeout(200);

		const info = await page.evaluate((sel) => {
			const host = document.querySelector(sel);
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
			if (!best) return { error: 'no text node' };
			const y = best.y + best.h / 2;
			const d = (n) => (n ? `${n.tagName.toLowerCase()}.${(n.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.') || '(no class)'}` : 'null');
			const at = (x, yy) => {
				const n = document.elementFromPoint(x, yy);
				return { desc: d(n), isInsideHost: !!(n && host.contains(n)), isHost: n === host };
			};
			/* Which ancestors set pointer-events or sit above? */
			const overlays = [...host.querySelectorAll('*')]
				.filter((n) => {
					const cs = getComputedStyle(n);
					return cs.position === 'absolute' || cs.position === 'fixed' || cs.pointerEvents === 'none';
				})
				.map((n) => `${d(n)}[pos=${getComputedStyle(n).position},z=${getComputedStyle(n).zIndex},pe=${getComputedStyle(n).pointerEvents}]`)
				.slice(0, 6);
			return { rect: best, y, start: at(best.x + 2, y), mid: at(best.x + best.w / 2, y), end: at(best.x + best.w - 2, y), overlays };
		}, c.sel);

		console.log(`\n── ${c.label} (${c.sel})`);
		if (info.error) {
			console.log('   ', info.error);
			await done();
			continue;
		}
		console.log(`   glyph "${info.rect.text.slice(0, 30)}" at ${Math.round(info.rect.x)},${Math.round(info.rect.y)} ${Math.round(info.rect.w)}x${Math.round(info.rect.h)}`);
		console.log(`   start  → ${JSON.stringify(info.start)}`);
		console.log(`   mid    → ${JSON.stringify(info.mid)}`);
		console.log(`   end    → ${JSON.stringify(info.end)}`);
		console.log(`   overlays inside host: ${info.overlays.length ? info.overlays.join(' | ') : 'none'}`);

		/* Retry: drag along the glyph row only. */
		const y = info.rect.y + info.rect.h / 2;
		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(info.rect.x + 1, y);
		await page.mouse.down();
		await page.mouse.move(info.rect.x + info.rect.w - 1, y, { steps: 16 });
		await page.mouse.up();
		console.log('   retry drag result:', JSON.stringify(await page.evaluate(() => window.getSelection().toString().trim().slice(0, 40))));

		/* Force a selection programmatically to prove the text is selectable at all. */
		const forced = await page.evaluate((sel) => {
			const host = document.querySelector(sel);
			const range = document.createRange();
			range.selectNodeContents(host);
			const s = window.getSelection();
			s.removeAllRanges();
			s.addRange(range);
			const t = s.toString().trim().slice(0, 30);
			s.removeAllRanges();
			return t;
		}, c.sel);
		console.log('   programmatic selection:', JSON.stringify(forced));

		await done();
	}
	await browser.close();
})();
