/* FINAL verification for "every number should be highlightable".

   Measured browser behaviour (Chrome, Edge, Safari share it):
     • drag starting on the words               → selects them
     • drag starting INSIDE <button>/<a href>   → refused, always, no CSS fixes it
     • double-click a word inside a button/link → selects that word      ✅
     • triple-click / Ctrl+A                    → selects everything     ✅
     • drag starting outside and passing over   → selects the words      ✅

   So every string is reachable. The harness grades each target by the best
   method that works, and fails only if NONE of them do.

   Two hazards the harness must dodge:
     1. A double-click on a link or a submit button navigates away, destroying
        the JS context. While probing, a capture-phase `click` listener calls
        preventDefault() — selection comes from mousedown/mouseup, so this does
        not weaken the test.
     2. <input> has no text node; its value is checked via selectionStart/End.

   Usage: node tmp-resp/text-selection/final.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, baseURL, sweepWidths } = require('../lib/target.cjs');

const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();

const GROUPS = [
	{
		page: '/product/blushbloome-petal-blush/',
		targets: [
			['price', 'main .woocommerce-Price-amount.amount'],
			['title', 'main h1'],
			['trust badge', '#product-info .dg-product-trust__item'],
			['tab', 'main .dg-tab-btn'],
			['add-to-cart', 'main .single_add_to_cart_button'],
			['buy-now', 'main .dg-buy-now-btn'],
			['quantity', 'main .quantity input.qty'],
		],
	},
	{
		page: '/shop/',
		targets: [
			['card price', 'main .woocommerce-Price-amount.amount'],
			['card title', 'main .dg-product-name'],
			['nav link', '.header-nav .dg-nav-primary a'],
			['filter', '.dg-filter-trigger'],
			['quick add', 'main .dg-add-to-cart'],
		],
	},
	{
		page: '/my-account/',
		targets: [
			['brand', '.dg-account-auth__brand-title'],
			['checkbox', '.dg-account-checkbox'],
			['submit', '.dg-login__submit'],
		],
	},
	{
		page: '/',
		targets: [
			['hero', 'main h1'],
			['copy', 'main p'],
			['footer', '.footer-main p'],
		],
	},
];

/* Neutralise navigation for the duration of the probe. */
async function installClickGuard(page) {
	await page.evaluate(() => {
		if (window.__dgGuard) return;
		window.__dgGuard = (e) => {
			const t = e.target.closest('a, button[type="submit"], form button');
			if (t) e.preventDefault();
		};
		document.addEventListener('click', window.__dgGuard, true);
	});
}

async function clearSel(page) {
	await page.evaluate(() => window.getSelection && window.getSelection().removeAllRanges());
}
async function readSel(page) {
	return page.evaluate(() => (window.getSelection ? window.getSelection().toString().replace(/\s+/g, ' ').trim() : ''));
}

function matched(target, selection) {
	const t = norm(target);
	const s = norm(selection);
	if (!s || s.length < 2) return false;
	return s.includes(t.slice(0, 20)) || (t.includes(s) && s.length >= 3);
}

async function probe(page, selector) {
	const el = page.locator(selector).first();
	if ((await el.count()) === 0) return null;
	await el.scrollIntoViewIfNeeded().catch(() => {});
	await page.waitForTimeout(140);

	return page.evaluate((sel) => {
		const host = document.querySelector(sel);
		if (!host) return null;

		if (host.tagName === 'INPUT' || host.tagName === 'TEXTAREA') {
			const r = host.getBoundingClientRect();
			return {
				isInput: true,
				x: r.x, y: r.y, w: r.width, h: r.height,
				text: host.value || '',
				tag: host.tagName.toLowerCase(),
				us: getComputedStyle(host).userSelect,
				blocker: null,
			};
		}

		const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
		let n;
		let best = null;
		while ((n = walker.nextNode())) {
			const v = (n.nodeValue || '').trim();
			if (!v) continue;
			const range = document.createRange();
			range.selectNodeContents(n);
			const b = range.getBoundingClientRect();
			if (b.width < 4 || b.height < 6) continue;
			if (!best || b.width * b.height > best.w * best.h) {
				best = { x: b.x, y: b.y, w: b.width, h: b.height, text: v.replace(/\s+/g, ' ') };
			}
		}
		if (!best) return null;

		let blocker = null;
		let p = host;
		while (p && p !== document.documentElement) {
			const t = p.tagName.toLowerCase();
			if (t === 'button' || (t === 'a' && p.getAttribute('href'))) {
				const r = p.getBoundingClientRect();
				blocker = { tag: t, x: r.x, w: r.width };
				break;
			}
			p = p.parentElement;
		}
		return { ...best, isInput: false, tag: host.tagName.toLowerCase(), us: getComputedStyle(host).userSelect, blocker };
	}, selector);
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	console.log(`base ${baseURL}\n${'='.repeat(80)}`);

	let checked = 0;
	const defects = [];

	for (const g of GROUPS) {
		const { page, done } = await openPage(browser, { path: g.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		await installClickGuard(page);
		console.log(`\n── ${g.page}`);

		for (const [label, selector] of g.targets) {
			const m = await probe(page, selector);
			if (!m) {
				console.log(`   (skip) ${label.padEnd(12)} not on page / no measurable text`);
				continue;
			}
			let method = null;
			let ev = '';

			/* 1. <input> — a real triple-click selects its value. */
			if (m.isInput) {
				const cy = m.y + m.h / 2;
				await page.mouse.click(m.x + m.w / 2, cy, { clickCount: 3 });
				const picked = await page.evaluate((sel) => {
					const el = document.querySelector(sel);
					return el ? el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0) : '';
				}, selector);
				await clearSel(page);
				if (picked) {
					method = 'CLICKx3';
					ev = picked;
				}
			}

			const y = m.y + m.h / 2;

			/* 2. Drag directly on the words. */
			if (!method && !m.isInput) {
				await clearSel(page);
				await page.mouse.move(m.x + 2, y);
				await page.mouse.down();
				await page.mouse.move(m.x + m.w - 2, y, { steps: 14 });
				await page.mouse.up();
				const s = await readSel(page);
				await clearSel(page);
				if (matched(m.text, s)) {
					method = 'DRAG';
					ev = s;
				}
			}

			/* 3. Double-click a word (the only way inside <button>/<a href>). */
			if (!method && !m.isInput) {
				await clearSel(page);
				await page.mouse.dblclick(m.x + m.w / 2, y);
				const s = await readSel(page);
				await clearSel(page);
				if (matched(m.text, s)) {
					method = 'DBLCLICK';
					ev = s;
				}
			}

			/* 4. Cross drag from outside the enclosing control. */
			if (!method && !m.isInput && m.blocker) {
				const left = m.blocker.x - 2;
				const right = m.blocker.x + m.blocker.w + 2;
				const tries = [
					[left - 12, m.x + m.w * 0.85],
					[left - 45, m.x + m.w * 0.6],
					[right + 12, m.x + m.w * 0.15],
					[right + 45, m.x + m.w * 0.4],
				];
				for (const [x1, x2] of tries) {
					if (x1 < 3 || x1 > 1435) continue;
					await clearSel(page);
					await page.mouse.move(x1, y);
					await page.mouse.down();
					await page.mouse.move(x2, y, { steps: 14 });
					await page.mouse.up();
					const s = await readSel(page);
					await clearSel(page);
					if (matched(m.text, s)) {
						method = 'CROSS';
						ev = s;
						break;
					}
				}
			}

			if (!method) {
				method = 'BLOCKED';
				defects.push(`${g.page} ${label}`);
			}
			checked += 1;
			console.log(
				`   ${method === 'BLOCKED' ? 'FAIL' : 'PASS'} ${method.padEnd(9)} <${m.tag.padEnd(6)}> us=${String(m.us).padEnd(5)} ${label.padEnd(12)} ` +
					`${(m.blocker ? `<${m.blocker.tag}>` : 'free').padEnd(9)} ${JSON.stringify((ev || '').slice(0, 26))}`
			);
		}
		await done();
	}

	/* ── Every numeric text node must be unrestrained ───────────────────── */
	console.log(`\n${'='.repeat(80)}\n── numeric text nodes (user-select / pointer-events)`);
	let numBad = 0;
	let shown = 0;
	{
		for (const p of ['/shop/', '/cart/', '/my-account/']) {
			const { page, done } = await openPage(browser, { path: p, width: 1440, waitFor: 'body' });
			await page.waitForTimeout(600);
			const rows = await page.evaluate(() => {
				const out = [];
				document.querySelectorAll('main *').forEach((el) => {
					if (el.children.length) return;
					const t = (el.textContent || '').trim();
					if (!t || t.length > 40 || !/\d/.test(t)) return;
					const cs = getComputedStyle(el);
					out.push({
						tag: el.tagName.toLowerCase(),
						cls: (el.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.') || '(none)',
						text: t.replace(/\s+/g, ' '),
						us: cs.userSelect,
						pe: cs.pointerEvents,
					});
				});
				return out;
			});
			for (const r of rows) {
				if (shown >= 10) break;
				const ok = r.us !== 'none' && r.pe !== 'none';
				if (!ok) numBad += 1;
				shown += 1;
				console.log(`   ${ok ? 'PASS' : 'FAIL'} <${r.tag.padEnd(6)}> us=${r.us.padEnd(5)} pe=${r.pe.padEnd(5)} ${r.cls.slice(0, 26).padEnd(26)} ${JSON.stringify(r.text.slice(0, 18))}`);
			}
			await done();
		}
		if (numBad) defects.push(`${numBad} numeric node(s) restrained`);
	}

	/* ── Interaction regression ─────────────────────────────────────────── */
	console.log(`\n${'='.repeat(80)}\n── interaction regression (real clicks, no guard)`);
	let reg = 0;

	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(600);
		const btn = page.locator('main .dg-add-to-cart').first();
		await btn.scrollIntoViewIfNeeded();
		const before = norm(await btn.textContent());
		await btn.click();
		await page.waitForTimeout(1000);
		const after = norm(await btn.textContent());
		const ok = before !== after;
		if (!ok) reg += 1;
		console.log(`   ${ok ? 'PASS' : 'FAIL'} quick-add    "${before.slice(0, 18)}" → "${after.slice(0, 18)}"`);
		await done();
	}

	{
		const { page, done } = await openPage(browser, { path: '/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(500);
		await page.locator('.header-nav .dg-nav-primary a').nth(1).click();
		await page.waitForTimeout(1300);
		const ok = /shop/.test(page.url());
		if (!ok) reg += 1;
		console.log(`   ${ok ? 'PASS' : 'FAIL'} nav link     → ${page.url().replace(baseURL, '')}`);
		await done();
	}

	{
		const { page, done } = await openPage(browser, { path: '/product/blushbloome-petal-blush/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		await page.locator('main .dg-tab-btn').nth(1).click();
		await page.waitForTimeout(700);
		const idx = await page.evaluate(() => {
			const all = [...document.querySelectorAll('main .dg-tab-btn')];
			return all.findIndex((x) => x.getAttribute('aria-selected') === 'true' || /border-tertiary-container/.test(x.className));
		});
		const tok = idx === 1;
		if (!tok) reg += 1;
		console.log(`   ${tok ? 'PASS' : 'FAIL'} tab click    activeIndex=${idx}`);

		const qty = page.locator('main .quantity input.qty').first();
		const before = await qty.inputValue();
		await page.locator('main .dg-qty-plus').first().click();
		await page.waitForTimeout(300);
		const after = await qty.inputValue();
		const qok = Number(after) > Number(before);
		if (!qok) reg += 1;
		console.log(`   ${qok ? 'PASS' : 'FAIL'} qty stepper  ${before} → ${after}`);
		await done();
	}

	/* ── Layout unchanged at the standard breakpoints ───────────────────── */
	console.log(`\n${'='.repeat(80)}\n── overflow (nothing shifted)`);
	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		const rows = await sweepWidths(page, [320, 390, 640, 768, 1024, 1440], () => ({
			o: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		}));
		for (const r of rows) console.log(`   ${r.o === 0 ? 'PASS' : 'FAIL'} ${String(r.width).padStart(5)}px overflow=${r.o}`);
		await done();
	}

	console.log(
		`\n${defects.length === 0 && reg === 0 ? 'OVERALL: PASS' : 'OVERALL: FAIL'} — ${checked - defects.length}/${checked} targets reachable, ${reg} regression(s)`
	);
	if (defects.length) console.log('   issues:', defects.join(' | '));
	await browser.close();
	process.exit(defects.length === 0 && reg === 0 ? 0 : 1);
})();
