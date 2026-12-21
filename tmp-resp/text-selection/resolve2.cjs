/* Resolve the last ambiguous results with evidence that cannot be faked.

   Findings so far. Two of the three "blocked" targets were harness artifacts:

     • buy-now: the theme swaps its label ("ADDING…" → "PROCESSING…") on click.
       The swap replaces the text node, so whatever got selected vanished
       mid-probe. With the handlers neutralised the resting label selects
       normally: drag over "Buy Now" → "BUY NOW", double-click → "NOW".
     • quick-add: it submits a form, so the page navigated away and killed the
       JS context before the selection could be read.

   So: neutralise click/pointer handlers with stopImmediatePropagation (which
   stops other listeners but NOT the browser's own selection default action)
   and abort document navigations at the network layer.

   Remaining genuinely unknown: <input type="number">. Chrome exposes no
   selectionStart for it, so the only honest test is pixels — is a highlight
   painted after selecting the digits?

   Usage: node tmp-resp/text-selection/resolve2.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const SUPPRESS_JS = `(() => {
  if (window.__dgSuppressed) return;
  window.__dgSuppressed = true;
  /* stopImmediatePropagation only removes the app's listeners. It does not
     cancel the default action, so the browser still performs native
     selection on mousedown/mouseup — exactly what we want to measure. */
  const kill = (e) => { if (e.target.closest('button, a, label, summary')) e.stopImmediatePropagation(); };
  for (const t of ['click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup']) {
    document.addEventListener(t, kill, true);
  }
  document.addEventListener('submit', (e) => e.preventDefault(), true);
})();`;

async function blockNavigation(page) {
	await page.route('**/*', (route) => {
		if (route.request().resourceType() === 'document') return route.abort().catch(() => {});
		return route.continue().catch(() => {});
	});
}

async function probeBand(page, selector, label) {
	const el = page.locator(selector).first();
	if ((await el.count()) === 0) {
		console.log(`\n── ${label}: not present`);
		return;
	}
	await el.scrollIntoViewIfNeeded().catch(() => {});
	await page.waitForTimeout(220);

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

	console.log(`\n── ${label} (${selector})  us=${info.us}  text="${info.text}"`);
	let anyOk = false;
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

		if (drag || dbl) anyOk = true;
		console.log(`   ${JSON.stringify(n.text).padEnd(22)} drag=${JSON.stringify(drag).padEnd(24)} dblclick=${JSON.stringify(dbl)}`);
	}
	console.log(`   verdict: ${anyOk ? 'SELECTABLE' : 'BLOCKED'}`);
}

/* Pixel-diff a region to prove a highlight was painted. */
async function pixelsChanged(page, box) {
	const clip = {
		x: Math.max(0, Math.floor(box.x)),
		y: Math.max(0, Math.floor(box.y)),
		width: Math.max(4, Math.ceil(box.width)),
		height: Math.max(4, Math.ceil(box.height)),
	};
	const before = await page.screenshot({ clip });
	await page.mouse.click(clip.x + clip.width / 2, clip.y + clip.height / 2, { clickCount: 3 });
	await page.waitForTimeout(200);
	const after = await page.screenshot({ clip });
	return { before, after, differs: Buffer.compare(before, after) !== 0 };
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });

	{
		const { page, done } = await openPage(browser, { path: '/product/blushbloome-petal-blush/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		await blockNavigation(page);
		await page.evaluate(SUPPRESS_JS);
		await probeBand(page, 'main .dg-buy-now-btn', 'buy-now');
		await done();
	}

	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		await blockNavigation(page);
		await page.evaluate(SUPPRESS_JS);
		await probeBand(page, 'main .dg-add-to-cart', 'quick-add');
		await probeBand(page, '.dg-filter-glass-item-count', 'filter count badge');
		await done();
	}

	/* ── quantity input, by pixels ─────────────────────────────────────── */
	console.log('\n══ quantity <input type="number"> (pixel test)');
	{
		const { page, done } = await openPage(browser, { path: '/product/blushbloome-petal-blush/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(900);
		const qty = page.locator('main .quantity input.qty').first();
		await qty.scrollIntoViewIfNeeded();
		await page.waitForTimeout(250);
		const b1 = await qty.boundingBox();
		const r1 = await pixelsChanged(page, b1);
		console.log(`   number input  triple-click repaints: ${r1.differs ? 'YES → digits highlight' : 'NO → nothing selected'}`);
		console.log(`   (Chrome reports selectionStart=${await qty.evaluate((n) => n.selectionStart)} for type=number, so the API cannot answer this)`);

		/* Control: a text field must repaint, or the test itself is broken. */
		await page.keyboard.press('Escape');
		const textInput = page.locator('input[type="text"], input[type="email"], #billing_first_name').first();
		if ((await textInput.count()) > 0) {
			await textInput.scrollIntoViewIfNeeded().catch(() => {});
			await textInput.fill('Dragon 1234');
			const b2 = await textInput.boundingBox();
			if (b2) {
				const r2 = await pixelsChanged(page, b2);
				console.log(`   control text input repaints: ${r2.differs ? 'YES → pixel test valid' : 'NO → pixel test unreliable'}`);
			}
		}
		await done();
	}

	await browser.close();
})();
