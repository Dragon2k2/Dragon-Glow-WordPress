/* Close out the three remaining questions, each with a decisive test.

   A. <input type="number"> — does Chrome highlight its digits at all?
      Tested in isolation (no theme, no CDN, no JS) so the answer is about the
      platform, with a text input as a positive control.

   B. shop "Add to Cart" quick-add — it lives in a form, so a double-click
      submits and navigates away mid-probe. Set `type="button"` on it first:
      that removes the navigation without touching paint, text or selection.

   C. filter count badge ("1", "3", …) — it has `pointer-events: none`, and the
      first match in the DOM belongs to a hidden filter drawer (0×0 box). Pick
      the first VISIBLE one.

   Usage: node tmp-resp/text-selection/resolve4.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, baseURL } = require('../lib/target.cjs');

async function pixelDiff(page, box, action) {
	const clip = {
		x: Math.max(0, Math.floor(box.x)),
		y: Math.max(0, Math.floor(box.y)),
		width: Math.max(4, Math.ceil(box.width)),
		height: Math.max(4, Math.ceil(box.height)),
	};
	const before = await page.screenshot({ clip });
	await action(clip);
	await page.waitForTimeout(200);
	const after = await page.screenshot({ clip });
	return Buffer.compare(before, after) !== 0;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });

	/* ── A. number input in isolation ─────────────────────────────────── */
	console.log('══ A. <input type="number"> — does Chrome highlight the digits?');
	{
		const ctx = await browser.newContext({ viewport: { width: 800, height: 300 } });
		const page = await ctx.newPage();
		await page.setContent(`<!doctype html><html><body style="font:16px system-ui;padding:24px">
			<label>number <input id="num" type="number" value="1234" style="width:120px;font-size:16px"></label>
			<label>text &nbsp;<input id="txt" type="text" value="1234" style="width:120px;font-size:16px"></label>
		</body></html>`);

		for (const [id, name] of [['num', 'number input'], ['txt', 'text input (control)']]) {
			const box = await page.locator(`#${id}`).boundingBox();
			const changed = await pixelDiff(page, box, async (clip) => {
				await page.mouse.click(clip.x + clip.width / 2, clip.y + clip.height / 2, { clickCount: 3 });
			});
			console.log(`   ${name.padEnd(22)} triple-click repaints: ${changed ? 'YES → highlight painted' : 'NO → no highlight'}`);
		}

		/* drag across the digits */
		for (const [id, name] of [['num', 'number input'], ['txt', 'text input (control)']]) {
			const box = await page.locator(`#${id}`).boundingBox();
			const changed = await pixelDiff(page, box, async () => {
				await page.mouse.move(box.x + 4, box.y + box.height / 2);
				await page.mouse.down();
				await page.mouse.move(box.x + box.width - 24, box.y + box.height / 2, { steps: 12 });
				await page.mouse.up();
			});
			console.log(`   ${name.padEnd(22)} drag repaints:         ${changed ? 'YES → highlight painted' : 'NO → no highlight'}`);
		}
		await ctx.close();
	}

	/* ── B. quick-add with the form submit removed ────────────────────── */
	console.log('\n══ B. shop quick-add "Add to Cart" (submit disabled so nothing navigates)');
	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		await page.evaluate(() => {
			document.querySelectorAll('form').forEach((f) => f.setAttribute('onsubmit', 'return false'));
			document.querySelectorAll('main .dg-add-to-cart').forEach((b) => b.setAttribute('type', 'button'));
		});
		const el = page.locator('main .dg-add-to-cart').first();
		await el.scrollIntoViewIfNeeded();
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
				if (b.width < 4) continue;
				nodes.push({ text: v.replace(/\s+/g, ' '), x: b.x, y: b.y, w: b.width, h: b.height });
			}
			return { nodes, us: getComputedStyle(host).userSelect };
		});
		console.log(`   us=${m.us}`);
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
			console.log(`   ${JSON.stringify(n.text).padEnd(16)} drag=${JSON.stringify(drag).padEnd(20)} dblclick=${JSON.stringify(dbl)}`);
		}
		await done();
	}

	/* ── C. visible filter count badge ───────────────────────────────── */
	console.log('\n══ C. filter count badge (first VISIBLE one, pointer-events:none)');
	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		const found = await page.evaluate(() => {
			const all = [...document.querySelectorAll('.dg-filter-glass-item-count')];
			const vis = all
				.map((n) => ({ n, r: n.getBoundingClientRect() }))
				.filter((x) => x.r.width > 2 && x.r.height > 2);
			if (!vis.length) return null;
			const { n, r } = vis[0];
			return {
				text: n.textContent.trim(),
				x: r.x, y: r.y, w: r.width, h: r.height,
				us: getComputedStyle(n).userSelect,
				pe: getComputedStyle(n).pointerEvents,
				total: all.length,
				visible: vis.length,
			};
		});
		if (!found) {
			console.log('   (skip) no visible count badge at 1440px');
		} else {
			console.log(`   badge "${found.text}" ${Math.round(found.w)}x${Math.round(found.h)}  us=${found.us} pe=${found.pe}  (${found.visible}/${found.total} visible)`);
			const y = found.y + found.h / 2;

			await page.evaluate(() => window.getSelection().removeAllRanges());
			await page.mouse.move(found.x + 1, y);
			await page.mouse.down();
			await page.mouse.move(found.x + found.w - 1, y, { steps: 8 });
			await page.mouse.up();
			console.log(`   drag over badge        → ${JSON.stringify(await page.evaluate(() => window.getSelection().toString().trim()))}`);

			/* The realistic gesture: select the whole filter row the badge sits in. */
			await page.evaluate(() => window.getSelection().removeAllRanges());
			await page.mouse.move(found.x - 120, y);
			await page.mouse.down();
			await page.mouse.move(found.x + found.w + 20, y, { steps: 16 });
			await page.mouse.up();
			console.log(`   select the filter row  → ${JSON.stringify(await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim().slice(0, 60)))}`);
		}
		await done();
	}

	await browser.close();
})();
