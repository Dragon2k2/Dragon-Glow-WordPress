/* Are the two /shop/ pagination nodes genuinely unselectable?

   The audit flagged them for `pointer-events: none`:
     • .dg-page-pill--active  (the current page number, e.g. "1")
     • .dg-pager-btn--disabled (the "Prev" label on page 1)

   But an isolated test earlier proved text inside a `pointer-events: none`
   element CAN still be selected, because the drag passes through to the
   container and native selection runs over the text run. So the flag alone
   proves nothing — this measures with a real drag.

   Usage: node tmp-resp/text-selection/pager.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CASES = [
	['active page pill', '.dg-page-pill--active'],
	['disabled Prev btn', '.dg-pager-btn--disabled'],
	['clickable page pill', '.dg-page-pill:not(.dg-page-pill--active)'],
	['enabled Next btn', '.dg-pager-btn:not(.dg-pager-btn--disabled)'],
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	/* Stop clicks from navigating so the context survives. */
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await ctx.addInitScript(() => {
		document.addEventListener('click', (e) => { if (e.target.closest('a, button')) e.preventDefault(); }, true);
	});
	const page = await ctx.newPage();
	await page.goto(`${require('../lib/target.cjs').baseURL}/shop/`, { waitUntil: 'domcontentloaded' });
	await page.waitForTimeout(900);

	for (const [label, selector] of CASES) {
		const el = page.locator(selector).first();
		if ((await el.count()) === 0) {
			console.log(`\n── ${label}: absent`);
			continue;
		}
		await el.scrollIntoViewIfNeeded().catch(() => {});
		await page.waitForTimeout(150);

		const m = await el.evaluate((host) => {
			const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
			let best = null;
			let n;
			while ((n = walker.nextNode())) {
				const v = (n.nodeValue || '').trim();
				if (!v) continue;
				const rg = document.createRange();
				rg.selectNodeContents(n);
				const b = rg.getBoundingClientRect();
				if (b.width < 3 || b.height < 4) continue;
				if (!best || b.width * b.height > best.w * best.h) best = { x: b.x, y: b.y, w: b.width, h: b.height, text: v.replace(/\s+/g, ' ') };
			}
			const cs = getComputedStyle(host);
			const r = host.getBoundingClientRect();
			return { node: best, us: cs.userSelect, pe: cs.pointerEvents, box: { x: r.x, y: r.y, w: r.width, h: r.height } };
		});
		if (!m.node) {
			console.log(`\n── ${label}: no text node`);
			continue;
		}
		const y = m.node.y + m.node.h / 2;

		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(m.node.x + 1, y);
		await page.mouse.down();
		await page.mouse.move(m.node.x + m.node.w - 1, y, { steps: 10 });
		await page.mouse.up();
		const direct = await page.evaluate(() => window.getSelection().toString().trim());
		await page.evaluate(() => window.getSelection().removeAllRanges());

		/* Also from outside the pill, sweeping across it. */
		await page.mouse.move(m.box.x - 25, y);
		await page.mouse.down();
		await page.mouse.move(m.box.x + m.box.w + 25, y, { steps: 16 });
		await page.mouse.up();
		const across = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
		await page.evaluate(() => window.getSelection().removeAllRanges());

		console.log(`\n── ${label}  "${m.node.text}"  us=${m.us} pe=${m.pe}`);
		console.log(`   drag on glyphs   → ${JSON.stringify(direct)}`);
		console.log(`   drag across pill → ${JSON.stringify(across.slice(0, 50))}`);
		console.log(`   verdict: ${direct || across.includes(m.node.text) ? 'SELECTABLE' : 'NOT selectable'}`);
	}

	await ctx.close();
	await browser.close();
})();
