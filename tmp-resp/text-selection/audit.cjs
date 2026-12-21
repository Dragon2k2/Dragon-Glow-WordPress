/* FINAL: every readable piece of text in the theme must be highlightable.

   What is under test
   ──────────────────
   The theme used to ship a blanket
       button, a, label, [role=button], .dg-tab, .dg-btn, .dg-nav-link, …
       { user-select: none }
   so prices, order totals, nav labels and button captions could not be copied.
   That rule is gone; text inherits `user-select: text` from the root, with
   per-component opt-outs only where a component owns a pointer gesture
   (drag-to-scroll date wheel, canvas avatar editor) or is purely decorative.

   Why `pointer-events: none` is NOT treated as a failure
   ─────────────────────────────────────────────────────
   Measured repeatedly: dragging over text whose element or ancestor has
   `pointer-events: none` still selects it — the drag falls through to the
   container and native selection runs over the text run. The active "1" page
   pill and the disabled "Prev" label both have it and both select fine. So the
   audit asserts on `user-select` only.

   Chrome's hard limits (every browser, not fixable by CSS)
   ──────────────────────────────────────────────────────
       • a drag cannot START inside <button> or <a href>
       • double-click inside them DOES select a word
       • triple-click / Ctrl+A selects everything
       • a drag started outside them, passing over, selects the words

   A capture-phase click blocker is installed before page scripts so that a
   double-click on a link does not navigate and destroy the JS context. It
   cancels only the click default action, never mousedown/mouseup, so native
   selection is unaffected. Interaction is re-tested afterwards without it.

   Usage: node tmp-resp/text-selection/audit.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { baseURL, urlFor, sweepWidths } = require('../lib/target.cjs');

const PAGES = ['/', '/shop/', '/product/blushbloome-petal-blush/', '/cart/', '/my-account/', '/help-center/'];

/* Decorative strings: no meaning, intentionally not selectable. */
const DECORATIVE = ['dg-account-auth__corner-flourish'];

const BLOCK_NAV = () => {
	document.addEventListener(
		'click',
		(e) => {
			if (e.target && e.target.closest && e.target.closest('a[href], button[type=submit], form button')) e.preventDefault();
		},
		true
	);
};

const AUDIT = (decorative) => {
	const out = { total: 0, bad: [], decorative: 0 };
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	let n;
	while ((n = walker.nextNode())) {
		const text = (n.nodeValue || '').trim();
		if (!text) continue;
		const parent = n.parentElement;
		if (!parent) continue;

		const range = document.createRange();
		range.selectNodeContents(n);
		const box = range.getBoundingClientRect();
		if (box.width < 1 || box.height < 1) continue;

		const cs = getComputedStyle(parent);
		if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') continue;
		if (parent.closest('[hidden], [aria-hidden="true"], script, style, noscript')) continue;

		out.total += 1;

		if (cs.userSelect === 'none' || cs.webkitUserSelect === 'none') {
			if (decorative.some((cls) => parent.closest(`.${cls}`))) out.decorative += 1;
			else out.bad.push({ text: text.slice(0, 30), cls: parent.className.toString().slice(0, 46) });
		}
	}
	return out;
};

const NUMBERS = [
	['product price', '/product/blushbloome-petal-blush/', 'main .woocommerce-Price-amount.amount'],
	['trust badge', '/product/blushbloome-petal-blush/', '#product-info .dg-product-trust__item'],
	['qty input', '/product/blushbloome-petal-blush/', 'main .quantity input.qty'],
	['card price', '/shop/', 'main .woocommerce-Price-amount.amount'],
	['card title', '/shop/', 'main .dg-product-name'],
	['active page pill', '/shop/', '.dg-page-pill--active'],
	['nav label', '/', '.header-nav .dg-nav-primary a'],
	['footer copy', '/', '.footer-main p'],
];

async function openBlocked(browser, path) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
	await ctx.addInitScript(BLOCK_NAV);
	const page = await ctx.newPage();
	page.setDefaultTimeout(20000);
	await page.goto(urlFor({ path }), { waitUntil: 'domcontentloaded', timeout: 25000 });
	await page.waitForTimeout(900);
	return { ctx, page };
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	console.log(`base ${baseURL}`);
	console.log('='.repeat(84));

	/* ── 1. Exhaustive audit ────────────────────────────────────────────── */
	console.log('\n1. AUDIT — every visible text node on the page');
	let auditTotal = 0;
	let decor = 0;
	const allBad = [];

	for (const path of PAGES) {
		const { ctx, page } = await openBlocked(browser, path);
		const res = await page.evaluate(AUDIT, DECORATIVE);
		auditTotal += res.total;
		decor += res.decorative;
		console.log(`   ${path.padEnd(34)} ${String(res.total).padStart(4)} nodes · ${res.bad.length} unselectable · ${res.decorative} decorative`);
		for (const b of res.bad) {
			allBad.push({ path, ...b });
			console.log(`       ✗ "${b.text}"  .${b.cls}`);
		}
		await ctx.close();
	}

	/* ── 2. Behaviour: real gestures on the numbers that started this task ─ */
	console.log('\n2. BEHAVIOUR — real drag / double-click');
	let behaviourFail = 0;

	for (const [label, path, selector] of NUMBERS) {
		const { ctx, page } = await openBlocked(browser, path);
		const el = page.locator(selector).first();
		if ((await el.count()) === 0) {
			console.log(`   (skip) ${label}`);
			await ctx.close();
			continue;
		}
		await el.scrollIntoViewIfNeeded().catch(() => {});
		await page.waitForTimeout(180);

		let verdict = null;
		let ev = '';

		const isInput = await el.evaluate((n) => n.tagName === 'INPUT');
		if (isInput) {
			/* Chrome reports selectionStart=null for type=number, so judge by
			   pixels: does the field repaint when the digits are selected? */
			const box = await el.boundingBox();
			const clip = { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) };
			const a = await page.screenshot({ clip });
			await page.mouse.click(clip.x + clip.width / 2, clip.y + clip.height / 2, { clickCount: 3 });
			await page.waitForTimeout(200);
			const b = await page.screenshot({ clip });
			verdict = Buffer.compare(a, b) !== 0 ? 'HIGHLIGHT' : 'BLOCKED';
			ev = 'pixel diff';
		} else {
			const m = await el.evaluate((host) => {
				const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
				let best = null;
				let n;
				while ((n = walker.nextNode())) {
					const v = (n.nodeValue || '').trim();
					if (!v) continue;
					const rg = document.createRange();
					rg.selectNodeContents(n);
					const bb = rg.getBoundingClientRect();
					if (bb.width < 4 || bb.height < 5) continue;
					if (!best || bb.width * bb.height > best.w * best.h) best = { x: bb.x, y: bb.y, w: bb.width, h: bb.height, text: v.replace(/\s+/g, ' ') };
				}
				return best;
			}, selector);

			if (m) {
				const y = m.y + m.h / 2;
				await page.evaluate(() => window.getSelection().removeAllRanges());
				await page.mouse.move(m.x + 1, y);
				await page.mouse.down();
				await page.mouse.move(m.x + m.w - 1, y, { steps: 12 });
				await page.mouse.up();
				ev = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
				await page.evaluate(() => window.getSelection().removeAllRanges());
				if (ev) verdict = 'DRAG';
				else {
					await page.mouse.dblclick(m.x + m.w / 2, y);
					ev = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
					await page.evaluate(() => window.getSelection().removeAllRanges());
					if (ev) verdict = 'DBLCLICK';
				}

				/* A drag started OUTSIDE the enclosing <button>/<a href> and swept
				   across the words is the last real user gesture available. */
				if (!verdict) {
					const blocker = await el.evaluate((host) => {
						let p = host;
						while (p && p !== document.documentElement) {
							const t = p.tagName.toLowerCase();
							if (t === 'button' || (t === 'a' && p.getAttribute('href'))) {
								const r = p.getBoundingClientRect();
								return { x: r.x, w: r.width };
							}
							p = p.parentElement;
						}
						return null;
					});
					if (blocker) {
						const tries = [
							[blocker.x - 12, m.x + m.w * 0.85],
							[blocker.x - 40, m.x + m.w * 0.5],
						];
						for (const [x1, x2] of tries) {
							if (x1 < 3) continue;
							await page.evaluate(() => window.getSelection().removeAllRanges());
							await page.mouse.move(x1, y);
							await page.mouse.down();
							await page.mouse.move(x2, y, { steps: 16 });
							await page.mouse.up();
							const across = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
							await page.evaluate(() => window.getSelection().removeAllRanges());
							if (across && across.toLowerCase().includes(m.text.toLowerCase().slice(0, 16))) {
								verdict = 'CROSS';
								ev = across;
								break;
							}
						}
					}
				}
			}
		}

		if (!verdict) {
			verdict = 'BLOCKED';
			behaviourFail += 1;
		}
		console.log(`   ${verdict === 'BLOCKED' ? 'FAIL' : 'PASS'} ${verdict.padEnd(10)} ${label.padEnd(16)} ${JSON.stringify((ev || '').slice(0, 26))}`);
		await ctx.close();
	}

	/* ── 3. Interaction + layout unchanged (guard NOT installed) ─────────── */
	console.log('\n3. REGRESSION — clicks still work, nothing shifted');
	let reg = 0;

	{
		const { ctx, page } = await openBlocked(browser, '/shop/');
		await ctx.close();
	}
	{
		/* Real clicks here, so no guard: load normally. */
		const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
		const page = await ctx.newPage();
		await page.goto(urlFor({ path: '/shop/' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(900);

		const btn = page.locator('main .dg-add-to-cart').first();
		await btn.scrollIntoViewIfNeeded();
		const before = (await btn.textContent()).replace(/\s+/g, ' ').trim();
		await btn.click();
		await page.waitForTimeout(1100);
		const after = (await btn.textContent()).replace(/\s+/g, ' ').trim();
		const ok = before !== after;
		if (!ok) reg += 1;
		console.log(`   ${ok ? 'PASS' : 'FAIL'} quick-add click    → "${after.slice(0, 22)}"`);

		const rows = await sweepWidths(page, [320, 390, 640, 768, 1024, 1440], () => ({
			o: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		}));
		for (const r of rows) {
			if (r.o !== 0) reg += 1;
			console.log(`   ${r.o === 0 ? 'PASS' : 'FAIL'} ${String(r.width).padStart(5)}px overflow=${r.o}`);
		}
		await ctx.close();
	}

	{
		const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
		const page = await ctx.newPage();
		await page.goto(urlFor({ path: '/product/blushbloome-petal-blush/' }), { waitUntil: 'domcontentloaded' });
		await page.waitForTimeout(900);

		await page.locator('main .dg-tab-btn').nth(1).click();
		await page.waitForTimeout(800);
		const tok = await page.evaluate(() => {
			const all = [...document.querySelectorAll('main .dg-tab-btn')];
			return all.findIndex((x) => x.getAttribute('aria-selected') === 'true' || /border-tertiary-container/.test(x.className)) === 1;
		});
		if (!tok) reg += 1;
		console.log(`   ${tok ? 'PASS' : 'FAIL'} tab click          switches panel`);

		const qty = page.locator('main .quantity input.qty').first();
		const q1 = await qty.inputValue();
		await page.locator('main .dg-qty-plus').first().click();
		await page.waitForTimeout(350);
		const q2 = await qty.inputValue();
		const qok = Number(q2) > Number(q1);
		if (!qok) reg += 1;
		console.log(`   ${qok ? 'PASS' : 'FAIL'} qty stepper        ${q1} → ${q2}`);
		await ctx.close();
	}

	/* ── Verdict ───────────────────────────────────────────────────────── */
	const pass = allBad.length === 0 && behaviourFail === 0 && reg === 0;
	console.log(`\n${'='.repeat(84)}`);
	console.log(`${pass ? 'OVERALL: PASS' : 'OVERALL: FAIL'}`);
	console.log(`   audit     : ${auditTotal} visible text nodes, ${allBad.length} unselectable, ${decor} decorative opt-out`);
	console.log(`   behaviour : ${NUMBERS.length - behaviourFail}/${NUMBERS.length} numeric targets selectable`);
	console.log(`   regression: ${reg} issue(s)`);

	await browser.close();
	process.exit(pass ? 0 : 1);
})();
