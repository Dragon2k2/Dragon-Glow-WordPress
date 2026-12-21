/* Where does the count badge's `pointer-events: none` come from, and does it
   actually prevent selection?

   `pointer-events` inherits, so a `none` on any ancestor reaches the badge.
   The badge lives inside the filter drawer, which is hidden on desktop until
   opened — the earlier probe found 16 instances but 0 visible, which is why
   the count kept reading 0×0.

   This opens the filter drawer first, then measures.

   Usage: node tmp-resp/text-selection/badge.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
	await page.waitForTimeout(800);

	/* Why were all 16 hidden? Report each one's chain of hiding. */
	const before = await page.evaluate(() => {
		return [...document.querySelectorAll('.dg-filter-glass-item-count')].slice(0, 4).map((n) => {
			const r = n.getBoundingClientRect();
			const chain = [];
			let p = n;
			while (p && p !== document.documentElement) {
				const cs = getComputedStyle(p);
				if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || cs.pointerEvents === 'none') {
					chain.push(
						`${p.tagName.toLowerCase()}.${(p.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.')} display=${cs.display} vis=${cs.visibility} op=${cs.opacity} pe=${cs.pointerEvents}`
					);
				}
				p = p.parentElement;
			}
			return { text: n.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), chain };
		});
	});
	console.log('── badges as found (drawer closed):');
	for (const b of before) {
		console.log(`   "${b.text}" ${b.w}x${b.h}`);
		for (const c of b.chain) console.log(`      ${c}`);
	}

	/* Open the filter drawer. */
	const trigger = page.locator('.dg-filter-trigger').first();
	if ((await trigger.count()) > 0) {
		await trigger.click();
		await page.waitForTimeout(900);
		console.log('\n   drawer opened via .dg-filter-trigger');
	}

	const after = await page.evaluate(() => {
		const vis = [...document.querySelectorAll('.dg-filter-glass-item-count')]
			.map((n) => ({ n, r: n.getBoundingClientRect() }))
			.filter((x) => x.r.width > 2 && x.r.height > 2);
		if (!vis.length) return { visible: 0, total: document.querySelectorAll('.dg-filter-glass-item-count').length };
		const { n, r } = vis[0];
		const chain = [];
		let p = n;
		while (p && p !== document.documentElement) {
			const cs = getComputedStyle(p);
			if (cs.pointerEvents === 'none' || cs.userSelect === 'none') {
				chain.push(`${p.tagName.toLowerCase()}.${(p.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.')} pe=${cs.pointerEvents} us=${cs.userSelect}`);
			}
			p = p.parentElement;
		}
		const cs = getComputedStyle(n);
		return {
			visible: vis.length,
			total: document.querySelectorAll('.dg-filter-glass-item-count').length,
			text: n.textContent.trim(),
			x: r.x, y: r.y, w: r.width, h: r.height,
			us: cs.userSelect,
			pe: cs.pointerEvents,
			chain,
		};
	});

	console.log(`\n── after opening: ${after.visible}/${after.total} visible`);
	if (!after.visible) {
		await done();
		await browser.close();
		return;
	}
	console.log(`   badge "${after.text}" ${Math.round(after.w)}x${Math.round(after.h)} us=${after.us} pe=${after.pe}`);
	console.log(`   inherited restrictions: ${after.chain.length ? '\n      ' + after.chain.join('\n      ') : 'none'}`);

	const y = after.y + after.h / 2;
	await page.evaluate(() => window.getSelection().removeAllRanges());
	await page.mouse.move(after.x + 1, y);
	await page.mouse.down();
	await page.mouse.move(after.x + after.w - 1, y, { steps: 8 });
	await page.mouse.up();
	const direct = await page.evaluate(() => window.getSelection().toString().trim());
	await page.evaluate(() => window.getSelection().removeAllRanges());

	await page.mouse.move(after.x - 100, y);
	await page.mouse.down();
	await page.mouse.move(after.x + after.w + 10, y, { steps: 16 });
	await page.mouse.up();
	const across = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
	await page.evaluate(() => window.getSelection().removeAllRanges());

	console.log(`   drag directly over badge → ${JSON.stringify(direct)}`);
	console.log(`   select across the row    → ${JSON.stringify(across.slice(0, 50))}`);

	await done();
	await browser.close();
})();
