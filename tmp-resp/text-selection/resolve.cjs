/* Resolve the last three ambiguous results with evidence that cannot be faked.

   1. buy-now / quick-add — the theme's own JS replaces the button markup the
      moment it is activated (label becomes "PROCESSING…" / "Added"), which
      destroys any selection. That is reactivity, not a selection defect, but a
      real user hits the same thing. So: suppress the click handlers (capture +
      stopImmediatePropagation, which leaves the browser's own mousedown/up
      selection intact) and probe the resting label.

   2. quantity <input type="number"> — Chrome exposes neither
      `selectionStart` (always null for number inputs) nor
      `window.getSelection()` for it. The only honest test is pixels: is there
      a highlight painted after selecting the digits?

   Usage: node tmp-resp/text-selection/resolve.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

/* Keep the browser's selection machinery, drop the theme's click handlers. */
const SUPPRESS_JS = `(() => {
  if (window.__dgSuppressed) return;
  window.__dgSuppressed = true;
  const kill = (e) => { if (e.target.closest('button, a')) { e.stopImmediatePropagation(); } };
  for (const type of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) {
    document.addEventListener(type, kill, true);
  }
})();`;

async function probeBand(page, selector, label) {
	const el = page.locator(selector).first();
	await el.scrollIntoViewIfNeeded().catch(() => {});
	await page.waitForTimeout(200);

	const info = await el.evaluate((host) => {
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
		return { nodes, us: getComputedStyle(host).userSelect, text: host.textContent.replace(/\s+/g, ' ').trim() };
	});

	console.log(`\n── ${label} (${selector})  us=${info.us}  resting text="${info.text}"`);
	for (const n of info.nodes) {
		const y = n.y + n.h / 2;
		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(n.x + 1, y);
		await page.mouse.down();
		await page.mouse.move(n.x + n.w - 1, y, { steps: 14 });
		await page.mouse.up();
		const drag = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
		await page.evaluate(() => window.getSelection().removeAllRanges());

		await page.mouse.dblclick(n.x + n.w / 2, y);
		const dbl = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
		await page.evaluate(() => window.getSelection().removeAllRanges());

		console.log(`   ${JSON.stringify(n.text).padEnd(20)} drag=${JSON.stringify(drag).padEnd(22)} dblclick=${JSON.stringify(dbl)}`);
	}
}

/* Pixel-diff a region to prove a highlight was painted. */
async function pixelsChanged(page, box) {
	const clip = { x: Math.max(0, Math.floor(box.x)), y: Math.max(0, Math.floor(box.y)), width: Math.ceil(box.width), height: Math.ceil(box.height) };
	const before = await page.screenshot({ clip });
	await page.mouse.click(clip.x + clip.width / 2, clip.y + clip.height / 2, { clickCount: 3 });
	await page.waitForTimeout(150);
	const after = await page.screenshot({ clip });
	await page.mouse.click(5, 5); /* drop focus so the highlight clears */
	return { before, after, differs: Buffer.compare(before, after) !== 0 };
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });

	{
		const { page, done } = await openPage(browser, { path: '/product/blushbloome-petal-blush/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		await page.evaluate(SUPPRESS_JS);
		console.log('(click handlers suppressed — testing the resting label)');
		await probeBand(page, 'main .dg-buy-now-btn', 'buy-now');
		await done();
	}

	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		await page.evaluate(SUPPRESS_JS);
		console.log('(click handlers suppressed — testing the resting label)');
		await probeBand(page, 'main .dg-add-to-cart', 'quick-add');
		await done();
	}

	/* ── quantity input, by pixels ─────────────────────────────────────── */
	console.log('\n── quantity <input type="number"> (pixel test)');
	{
		const { page, done } = await openPage(browser, { path: '/product/blushbloome-petal-blush/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		const input = page.locator('main .quantity input.qty').first();
		await input.scrollIntoViewIfNeeded();
		await page.waitForTimeout(200);
		const box = await input.boundingBox();
		const res = await pixelsChanged(page, box);
		console.log(`   triple-click repainted the field: ${res.differs ? 'YES → text highlight painted' : 'NO → nothing selected'}`);

		/* Same treatment for a plain text input as a control. */
		const id = page.locator('#billing_first_name, input[type="email"], input[type="text"]').first();
		if ((await id.count()) > 0) {
			await id.scrollIntoViewIfNeeded().catch(() => {});
			const b2 = await id.boundingBox();
			if (b2) {
				await id.fill('Dragon 1234');
				const r2 = await pixelsChanged(page, b2);
				console.log(`   control (text input): ${r2.differs ? 'YES (test is valid)' : 'NO (test unreliable)'}`);
			}
		}
		await done();
	}

	await browser.close();
})();
