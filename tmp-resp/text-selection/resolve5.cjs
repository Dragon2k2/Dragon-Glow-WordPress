/* Close the last two questions.

   B. shop quick-add — setting type="button" did not stop the navigation, so the
      theme must be navigating from its own handler or an anchor wrapper.
      Block document-level navigations at the network layer instead, which
      keeps the JS context alive for the whole probe.

   C. filter count badge — first VISIBLE instance only (the first DOM match is
      a 0×0 node inside the closed drawer).

   Usage: node tmp-resp/text-selection/resolve5.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

async function blockDocs(page) {
	await page.route('**/*', (route) => {
		if (route.request().resourceType() === 'document') return route.abort().catch(() => {});
		return route.continue().catch(() => {});
	});
}

async function probe(page, selector, label) {
	const el = page.locator(selector).first();
	if ((await el.count()) === 0) return console.log(`\n── ${label}: absent`);
	await el.scrollIntoViewIfNeeded().catch(() => {});
	await page.waitForTimeout(200);
	const m = await el.evaluate((host) => {
		const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
		const nodes = [];
		let n;
		while ((n = walker.nextNode())) {
			const v = (n.nodeValue || '').trim();
			if (!v) continue;
			const rg = document.createRange();
			rg.selectNodeContents(n);
			const b = rg.getBoundingClientRect();
			if (b.width < 4 || b.height < 5) continue;
			nodes.push({ text: v.replace(/\s+/g, ' '), x: b.x, y: b.y, w: b.width, h: b.height });
		}
		const cs = getComputedStyle(host);
		return { nodes, us: cs.userSelect, pe: cs.pointerEvents, text: host.textContent.replace(/\s+/g, ' ').trim() };
	});
	console.log(`\n── ${label}  us=${m.us} pe=${m.pe}  "${m.text}"`);
	let ok = false;
	for (const n of m.nodes) {
		const y = n.y + n.h / 2;
		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(n.x + 1, y);
		await page.mouse.down();
		await page.mouse.move(n.x + n.w - 1, y, { steps: 12 });
		await page.mouse.up();
		const drag = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
		await page.evaluate(() => window.getSelection().removeAllRanges());

		await page.mouse.dblclick(n.x + n.w / 2, y);
		const dbl = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
		await page.evaluate(() => window.getSelection().removeAllRanges());

		if (drag || dbl) ok = true;
		console.log(`   ${JSON.stringify(n.text).padEnd(18)} drag=${JSON.stringify(drag).padEnd(22)} dbl=${JSON.stringify(dbl)}`);
	}
	console.log(`   verdict: ${ok ? 'SELECTABLE' : 'BLOCKED'}`);
	return ok;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });

	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		await blockDocs(page);
		await probe(page, 'main .dg-add-to-cart', 'quick-add Add to Cart');

		const badge = await page.evaluate(() => {
			const vis = [...document.querySelectorAll('.dg-filter-glass-item-count')]
				.map((n) => ({ n, r: n.getBoundingClientRect() }))
				.filter((x) => x.r.width > 2 && x.r.height > 2);
			if (!vis.length) return null;
			const { n, r } = vis[0];
			return { text: n.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height, us: getComputedStyle(n).userSelect, pe: getComputedStyle(n).pointerEvents };
		});
		if (!badge) {
			console.log('\n── filter count badge: no visible instance at 1440px');
		} else {
			console.log(`\n── filter count badge "${badge.text}" ${Math.round(badge.w)}x${Math.round(badge.h)} us=${badge.us} pe=${badge.pe}`);
			const y = badge.y + badge.h / 2;
			await page.evaluate(() => window.getSelection().removeAllRanges());
			await page.mouse.move(badge.x + 1, y);
			await page.mouse.down();
			await page.mouse.move(badge.x + badge.w - 1, y, { steps: 8 });
			await page.mouse.up();
			const direct = await page.evaluate(() => window.getSelection().toString().trim());
			await page.evaluate(() => window.getSelection().removeAllRanges());

			await page.mouse.move(badge.x - 120, y);
			await page.mouse.down();
			await page.mouse.move(badge.x + badge.w + 20, y, { steps: 16 });
			await page.mouse.up();
			const across = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
			console.log(`   drag directly over badge → ${JSON.stringify(direct)}`);
			console.log(`   select whole filter row  → ${JSON.stringify(across.slice(0, 60))}`);
			console.log(`   verdict: ${direct || across.includes(badge.text) ? 'SELECTABLE' : 'BLOCKED (ancestor is pointer-events:none)'}`);
		}
		await done();
	}

	await browser.close();
})();
