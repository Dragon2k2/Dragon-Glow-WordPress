/* Does the shop quick-add button label select?

   Replaces resolve3.cjs / resolve6.cjs, which hung forever and had to be killed
   twice. Measured cause, not guessed:

     With `javaScriptEnabled: false`, a Playwright `mouse.move(x, y, { steps: n })`
     made WHILE THE BUTTON IS DOWN never resolves. Reproduced on /shop/, / and
     /cart/ (3/3) — so it is not page-specific — and `steps: 0` returns in 2ms.
     A plain `mouse.move` with no button held is fine (240ms). Hypothesis: the
     intermediate moves cross Chromium's native drag threshold, and with page JS
     off the drag-and-drop handshake never completes, so CDP's input ack stalls
     forever. Not worth chasing further — the real lesson is that disabling page
     JS is the wrong tool here.

   Second bug, and why stray processes were left behind: neither script had
   try/finally, so after the hang `browser.close()` never ran, Playwright kept the
   event loop alive, node never exited, and the orphaned Chrome tree survived the
   kill.

   The navigation problem both scripts were dodging is fixed properly instead:
   catch `click` in the capture phase and preventDefault() it. Selection comes
   from mousedown/mousemove/mouseup, so the guard neutralises the theme's
   add-to-cart handler without touching the gesture under test.

   Usage: node tmp-resp/text-selection/quick-add.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');

const HARD_LIMIT_MS = 90_000;

/* Capture-phase click guard: stops navigation, keeps mousedown/mouseup intact. */
const CLICK_GUARD = () => {
	document.addEventListener(
		'click',
		(e) => {
			e.preventDefault();
			e.stopImmediatePropagation();
		},
		true
	);
};

const readSelection = (page) => page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());

/* The theme reveals sections with a scroll-driven animation, so a rect measured
   once goes stale: the first gesture worked, the next three landed on whatever
   had drifted under the old coordinates (measured — the button's own rect was
   identical, but `elementFromPoint` at the stale y returned a card title).
   Wait until the rect stops moving, then assert the point really hits the button
   before spending a gesture on it. */
async function stablePoint(page, selector, textIndex) {
	for (let attempt = 0; attempt < 40; attempt++) {
		const probe = await page.evaluate(
			({ sel, idx }) => {
				const host = document.querySelector(sel);
				if (!host) return null;
				host.scrollIntoView({ block: 'center', behavior: 'instant' });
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
					nodes.push({ text: v, x: b.x, y: b.y, w: b.width, h: b.height });
				}
				if (!nodes[idx]) return null;
				const t = nodes[idx];
				const px = t.x + t.w / 2;
				const py = t.y + t.h / 2;
				const hit = document.elementFromPoint(px, py);
				return {
					...t,
					point: { x: px, y: py },
					hitsSelf: !!hit && (hit === host || host.contains(hit)),
					hitTag: hit ? hit.tagName.toLowerCase() : 'null',
					us: getComputedStyle(host).userSelect,
					pe: getComputedStyle(host).pointerEvents,
					tag: host.tagName.toLowerCase(),
					label: host.textContent.replace(/\s+/g, ' ').trim(),
				};
			},
			{ sel: selector, idx: textIndex }
		);
		if (!probe) return null;
		if (probe.hitsSelf) return probe;
		await page.waitForTimeout(100);
	}
	return null;
}

async function run() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const { page, done } = await openPage(browser, {
			path: '/shop/',
			width: 1440,
			waitFor: 'main .dg-add-to-cart',
		});
		page.setDefaultTimeout(15_000);

		/* Installed after load, not via addInitScript: addInitScript only applies
		   to FUTURE navigations, and this harness deliberately loads once. */
		await page.evaluate(CLICK_GUARD);

		const selector = 'main .dg-add-to-cart';
		const first = await stablePoint(page, selector, 0);
		if (!first) {
			console.log('\nFAIL — quick-add button never became a stable hit target');
			await done();
			return false;
		}

		console.log(`\n── quick-add  <${first.tag}>  user-select=${first.us}  pointer-events=${first.pe}`);
		console.log(`   label: "${first.label}"`);

		/* Text nodes are the badge icon (a ligature run) and the words. Only the
		   words carry a meaning a user would copy, but both are text nodes, so
		   both get the same two gestures. */
		const wordCount = await page.evaluate(
			(sel) => {
				const host = document.querySelector(sel);
				const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
				let n, c = 0;
				while ((n = walker.nextNode())) if ((n.nodeValue || '').trim()) c++;
				return c;
			},
			selector
		);

		let pass = 0;
		const total = wordCount * 2;

		for (let i = 0; i < wordCount; i++) {
			/* Re-measure immediately before each gesture: the previous one may have
			   scrolled or the reveal animation may still be settling. */
			const target = await stablePoint(page, selector, i);
			if (!target) {
				console.log(`   node[${i}] → skipped, never a stable hit target`);
				continue;
			}
			const { point } = target;

			await page.evaluate(() => window.getSelection().removeAllRanges());
			await page.mouse.dblclick(point.x, point.y);
			const dbl = await readSelection(page);
			await page.evaluate(() => window.getSelection().removeAllRanges());
			if (dbl) pass++;
			console.log(`   dblclick  ${JSON.stringify(target.text).padEnd(16)} → ${JSON.stringify(dbl)}`);

			/* Second gesture: triple-click selects the whole line, which is what a
			   user does to copy a button label. Cross-drag was the first choice
			   (and is proven for links in audit.cjs) but it only works when there
			   is selectable text to the LEFT of the control — measured: this
			   button sits at x≈274 with nothing but padding beside it, so the
			   mousedown starts on empty space and no selection ever begins. */
			const again = await stablePoint(page, selector, i);
			if (!again) continue;
			await page.evaluate(() => window.getSelection().removeAllRanges());
			await page.mouse.click(again.point.x, again.point.y, { clickCount: 3 });
			const triple = await readSelection(page);
			await page.evaluate(() => window.getSelection().removeAllRanges());
			const head = target.text.toLowerCase().slice(0, 4);
			if (triple && triple.toLowerCase().includes(head)) pass++;
			console.log(`   tripleclk ${JSON.stringify(target.text).padEnd(16)} → ${JSON.stringify(triple)}`);
		}

		/* REGRESSION — guard removed, a real click must still add to cart. */
		const plain = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'main .dg-add-to-cart' });
		plain.page.setDefaultTimeout(15_000);
		const quick = plain.page.locator('main .dg-add-to-cart').first();
		await quick.scrollIntoViewIfNeeded();
		await plain.page.waitForTimeout(500);
		const before = (await quick.innerText()).trim();
		await quick.click();
		await plain.page.waitForTimeout(2500);
		const after = (await quick.innerText()).trim();
		const clicked = before !== after;
		console.log(`\n   regression: click still works → "${before.replace(/\n/g, ' ')}" → "${after.replace(/\n/g, ' ')}" ${clicked ? 'PASS' : 'FAIL'}`);
		await plain.done();

		await done();
		const ok = pass === total && clicked;
		console.log(`\n${ok ? 'PASS' : 'FAIL'} — ${pass}/${total} selection gestures, click regression ${clicked ? 'ok' : 'broken'}`);
		return ok;
	} finally {
		/* Never skip this: an unclosed Chromium keeps node alive forever. */
		await browser.close();
	}
}

const timer = setTimeout(() => {
	console.error(`\nABORT — exceeded ${HARD_LIMIT_MS}ms hard limit`);
	process.exit(1);
}, HARD_LIMIT_MS);
timer.unref();

run()
	.then((ok) => process.exit(ok ? 0 : 1))
	.catch((err) => {
		console.error(`\nERROR — ${err.message.split('\n')[0]}`);
		process.exit(1);
	});
