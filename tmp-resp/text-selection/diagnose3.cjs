/* Diagnose the remaining failures from final.cjs.

   1. buy-now / quick-add buttons — drag, dblclick and cross-drag all failed.
      Find out whether a child swallows pointerdown, or the button is
      covered, or the text node chosen is the Material Symbols ligature.
   2. quantity <input> — Chrome's Selection API returns null for
      selectionStart on `type=number`, so my check could never pass. Determine
      whether the user can actually select the digits.
   3. numeric spans with pointer-events:none — does a drag over them still
      select? (The isolated test said yes; verify on the real page.)

   Usage: node tmp-resp/text-selection/diagnose3.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CASES = [
	{ page: '/product/blushbloome-petal-blush/', sel: 'main .dg-buy-now-btn', label: 'buy-now' },
	{ page: '/shop/', sel: 'main .dg-add-to-cart', label: 'quick-add' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });

	for (const c of CASES) {
		const { page, done } = await openPage(browser, { path: c.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		await page.evaluate(() => {
			window.__g = (e) => {
				const t = e.target.closest('a, button');
				if (t) e.preventDefault();
			};
			document.addEventListener('click', window.__g, true);
		});
		const el = page.locator(c.sel).first();
		await el.scrollIntoViewIfNeeded().catch(() => {});
		await page.waitForTimeout(180);

		const info = await el.evaluate((host) => {
			const d = (n) => (n ? `${n.tagName.toLowerCase()}.${(n.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.') || '(none)'}` : 'null');
			const r = host.getBoundingClientRect();
			const cs = getComputedStyle(host);
			/* Every text node with its box. */
			const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
			const nodes = [];
			let n;
			while ((n = walker.nextNode())) {
				const v = (n.nodeValue || '').trim();
				if (!v) continue;
				const rg = document.createRange();
				rg.selectNodeContents(n);
				const b = rg.getBoundingClientRect();
				nodes.push({ text: v.replace(/\s+/g, ' '), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) });
			}
			const y = r.y + r.height / 2;
			const samples = [0.15, 0.35, 0.5, 0.7, 0.9].map((p) => {
				const node = document.elementFromPoint(r.x + r.width * p, y);
				return `${Math.round(r.width * p)}px→${d(node)}${host.contains(node) ? '' : ' (OUTSIDE)'}`;
			});
			return {
				box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
				us: cs.userSelect,
				pe: cs.pointerEvents,
				display: cs.display,
				overflow: cs.overflow,
				nodes,
				samples,
			};
		});

		console.log(`\n══ ${c.label} ${c.sel}`);
		console.log(`   box ${info.box.x},${info.box.y} ${info.box.w}x${info.box.h}  us=${info.us} pe=${info.pe} display=${info.display} overflow=${info.overflow}`);
		console.log(`   text nodes:`);
		for (const n of info.nodes) console.log(`     ${JSON.stringify(n.text)} @${n.x},${n.y} ${n.w}x${n.h}`);
		console.log(`   elementFromPoint across the button:`);
		for (const s of info.samples) console.log(`     ${s}`);

		/* Try dragging on each text node. */
		for (const n of info.nodes) {
			if (n.w < 4) continue;
			const y = n.y + n.h / 2;
			await page.evaluate(() => window.getSelection().removeAllRanges());
			await page.mouse.move(n.x + 1, y);
			await page.mouse.down();
			await page.mouse.move(n.x + n.w - 1, y, { steps: 14 });
			await page.mouse.up();
			const s = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
			await page.evaluate(() => window.getSelection().removeAllRanges());
			console.log(`   drag on ${JSON.stringify(n.text)} → ${s ? JSON.stringify(s) : 'nothing'}`);

			await page.mouse.dblclick(n.x + n.w / 2, y);
			const d = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
			await page.evaluate(() => window.getSelection().removeAllRanges());
			console.log(`   dblclick on ${JSON.stringify(n.text)} → ${d ? JSON.stringify(d) : 'nothing'}`);
		}

		/* Programmatic proof that the DOM allows it. */
		const forced = await el.evaluate((host) => {
			const rg = document.createRange();
			rg.selectNodeContents(host);
			const s = window.getSelection();
			s.removeAllRanges();
			s.addRange(rg);
			const t = s.toString().replace(/\s+/g, ' ').trim();
			s.removeAllRanges();
			return t;
		});
		console.log(`   programmatic → ${JSON.stringify(forced)}`);

		await done();
	}

	/* ── quantity input ──────────────────────────────────────────────── */
	console.log(`\n══ quantity input`);
	{
		const { page, done } = await openPage(browser, { path: '/product/blushbloome-petal-blush/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		const input = page.locator('main .quantity input.qty').first();
		await input.scrollIntoViewIfNeeded();
		const meta = await input.evaluate((n) => ({
			type: n.type,
			value: n.value,
			us: getComputedStyle(n).userSelect,
			selStart: n.selectionStart,
			selEnd: n.selectionEnd,
			readOnly: n.readOnly,
		}));
		console.log(`   type=${meta.type} value=${meta.value} us=${meta.us} readonly=${meta.readOnly} selectionStart=${meta.selStart}`);

		const box = await input.boundingBox();
		await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount: 3 });
		const picked = await page.evaluate(() => {
			const el = document.querySelector('main .quantity input.qty');
			return {
				start: el.selectionStart,
				end: el.selectionEnd,
				slice: el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0),
			};
		});
		console.log(`   triple-click → ${JSON.stringify(picked)}`);

		/* Keyboard: focus, Home, Shift+End. */
		await input.focus();
		await page.keyboard.press('End');
		await page.keyboard.down('Shift');
		await page.keyboard.press('Home');
		await page.keyboard.up('Shift');
		const kb = await page.evaluate(() => {
			const el = document.querySelector('main .quantity input.qty');
			return { start: el.selectionStart, end: el.selectionEnd };
		});
		console.log(`   shift+Home → ${JSON.stringify(kb)}`);
		await done();
	}

	/* ── pointer-events:none numeric spans ───────────────────────────── */
	console.log(`\n══ numeric spans with pointer-events:none`);
	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(600);
		const target = page.locator('.dg-filter-glass-item-count').first();
		if ((await target.count()) > 0) {
			await target.scrollIntoViewIfNeeded().catch(() => {});
			const info = await target.evaluate((n) => {
				const r = n.getBoundingClientRect();
				const d = (x) => {
					const el = document.elementFromPoint(x, r.y + r.height / 2);
					return el ? `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.')}` : 'null';
				};
				return { x: r.x, y: r.y, w: r.width, h: r.height, text: n.textContent.trim(), left: d(r.x + 2), mid: d(r.x + r.width / 2) };
			});
			console.log(`   ${JSON.stringify(info.text)} @${Math.round(info.x)},${Math.round(info.y)} ${Math.round(info.w)}x${Math.round(info.h)}`);
			console.log(`   elementFromPoint: left→${info.left}  mid→${info.mid}`);

			const y = info.y + info.h / 2;
			await page.evaluate(() => window.getSelection().removeAllRanges());
			await page.mouse.move(info.x + 1, y);
			await page.mouse.down();
			await page.mouse.move(info.x + info.w - 1, y, { steps: 10 });
			await page.mouse.up();
			console.log(`   drag → ${JSON.stringify(await page.evaluate(() => window.getSelection().toString().trim()))}`);

			/* The real user gesture: select the whole filter label around it. */
			await page.evaluate(() => window.getSelection().removeAllRanges());
			await page.mouse.move(info.x - 80, y);
			await page.mouse.down();
			await page.mouse.move(info.x + info.w + 10, y, { steps: 16 });
			await page.mouse.up();
			console.log(`   cross drag over label → ${JSON.stringify(await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim()))}`);
		}
		await done();
	}

	await browser.close();
})();
