/* Final verification: text selection across the theme.

   Chrome/Edge/Safari refuse to START a text selection anywhere inside a
   <button> or an <a href> subtree, whatever `user-select` says. That is a UA
   rule, not something CSS can change. So each target is graded:

     SELECT  a drag started on the words selects them           (best)
     CROSS   a drag started outside the enclosing button/link    (only way
             and passing over the words selects them             possible there)
     BLOCKED neither — a real defect

   The CROSS drag deliberately starts to the LEFT of the enclosing
   button/link box, not merely left of the glyph, otherwise it lands inside
   the same subtree and Chrome still refuses.

   Also verifies interaction still works (click, nav, tab, date wheel drag).

   Usage: node tmp-resp/text-selection/verify-final.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage, baseURL } = require('../lib/target.cjs');

const GROUPS = [
	{
		page: '/product/blushbloome-petal-blush/',
		targets: [
			['price amount', 'main .woocommerce-Price-amount.amount'],
			['h1 title', 'main h1'],
			['trust badge', '#product-info .dg-product-trust__item'],
			['add-to-cart', 'main .single_add_to_cart_button'],
			['buy-now', 'main .dg-buy-now-btn'],
			['tab label', 'main .dg-tab-btn'],
		],
	},
	{
		page: '/shop/',
		targets: [
			['card price', 'main .woocommerce-Price-amount.amount'],
			['card title', 'main .dg-product-name'],
			['nav link', '.header-nav .dg-nav-primary a'],
			['filter trigger', '.dg-filter-trigger'],
			['quick add', 'main .dg-add-to-cart'],
			['filter heading', 'main .dg-filter-glass-heading'],
		],
	},
	{
		page: '/my-account/',
		targets: [
			['brand title', '.dg-account-auth__brand-title'],
			['login title', '.dg-login__title'],
			['checkbox label', '.dg-account-checkbox'],
			['submit label', '.dg-login__submit'],
		],
	},
	{
		page: '/',
		targets: [
			['hero heading', 'main h1'],
			['body copy', 'main p'],
			['footer copy', '.footer-main p'],
		],
	},
];

/* Measure the glyph box and the nearest blocking ancestor box. */
async function measure(page, selector) {
	const el = page.locator(selector).first();
	if ((await el.count()) === 0) return null;
	await el.scrollIntoViewIfNeeded().catch(() => {});
	await page.waitForTimeout(120);
	return page.evaluate((sel) => {
		const host = document.querySelector(sel);
		if (!host) return null;
		const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
		let node;
		let best = null;
		while ((node = walker.nextNode())) {
			if (!node.nodeValue || !node.nodeValue.trim()) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const r = range.getBoundingClientRect();
			if (r.width < 4 || r.height < 6) continue;
			if (!best || r.width * r.height > best.w * best.h) {
				best = { x: r.x, y: r.y, w: r.width, h: r.height, text: node.nodeValue.trim().replace(/\s+/g, ' ').slice(0, 30) };
			}
		}
		if (!best) return null;

		/* Nearest ancestor that blocks selection start, and its box. */
		let blocker = null;
		let p = host;
		while (p && p !== document.documentElement) {
			const tag = p.tagName.toLowerCase();
			const href = p.getAttribute && p.getAttribute('href');
			if (tag === 'button' || (tag === 'a' && href)) {
				const br = p.getBoundingClientRect();
				blocker = { tag, x: br.x, y: br.y, w: br.width, h: br.height };
				break;
			}
			p = p.parentElement;
		}

		return {
			...best,
			tag: host.tagName.toLowerCase(),
			userSelect: getComputedStyle(host).userSelect,
			pointerEvents: getComputedStyle(host).pointerEvents,
			blocker,
		};
	}, selector);
}

async function drag(page, x1, x2, y) {
	await page.evaluate(() => window.getSelection().removeAllRanges());
	await page.mouse.move(x1, y);
	await page.mouse.down();
	await page.mouse.move(x2, y, { steps: 14 });
	await page.mouse.up();
	const s = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
	await page.evaluate(() => window.getSelection().removeAllRanges());
	return s;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	console.log(`base ${baseURL}`);
	let checked = 0;
	const defects = [];

	for (const group of GROUPS) {
		const { page, done } = await openPage(browser, { path: group.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		console.log(`\n── ${group.page}`);

		for (const [label, selector] of group.targets) {
			const r = await measure(page, selector);
			if (!r) {
				console.log(`   (skip)   ${label.padEnd(18)} not on page / no text`);
				continue;
			}
			const y = r.y + r.h / 2;
			let verdict = null;
			let evidence = '';

			evidence = await drag(page, r.x + 2, r.x + r.w - 2, y);
			if (evidence) verdict = 'SELECT';

			/* CROSS: start left of the blocking ancestor, sweep across the words. */
			if (!verdict && r.blocker) {
				const startX = Math.max(4, r.blocker.x - 60);
				if (startX < r.x) evidence = await drag(page, startX, r.x + r.w * 0.85, y);
				else evidence = await drag(page, r.x + r.w + 60, r.x + r.w * 0.15, y); /* no room left: sweep right-to-left */
				if (evidence) verdict = 'CROSS';
			}

			if (!verdict) {
				verdict = 'BLOCKED';
				evidence = '';
				defects.push(`${group.page} ${label}`);
			}
			checked += 1;
			const note = r.blocker ? `inside <${r.blocker.tag}>` : 'no blocker';
			console.log(
				`   ${verdict === 'BLOCKED' ? 'FAIL' : 'PASS'} ${verdict.padEnd(8)} <${r.tag.padEnd(6)}> us=${r.userSelect.padEnd(5)} ${label.padEnd(18)} ${note.padEnd(16)} ${JSON.stringify((evidence || '').slice(0, 26))}`
			);
		}
		await done();
	}

	/* ── Interaction regression ───────────────────────────────────────── */
	console.log('\n── interaction regression');
	let reg = 0;

	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(600);
		const btn = page.locator('main .dg-add-to-cart').first();
		if ((await btn.count()) > 0) {
			await btn.scrollIntoViewIfNeeded();
			const before = (await btn.textContent()).replace(/\s+/g, ' ').trim();
			await btn.click();
			await page.waitForTimeout(900);
			const after = (await btn.textContent()).replace(/\s+/g, ' ').trim();
			const ok = before !== after;
			if (!ok) reg += 1;
			console.log(`   ${ok ? 'PASS' : 'FAIL'} quick-add click    "${before}" → "${after}"`);
		}
		await done();
	}

	{
		const { page, done } = await openPage(browser, { path: '/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(500);
		const link = page.locator('.header-nav .dg-nav-primary a').nth(1);
		await link.click();
		await page.waitForTimeout(1200);
		const ok = /\/shop\/?/.test(page.url());
		if (!ok) reg += 1;
		console.log(`   ${ok ? 'PASS' : 'FAIL'} nav click          → ${page.url().replace(baseURL, '')}`);
		await done();
	}

	{
		const { page, done } = await openPage(browser, { path: '/product/blushbloome-petal-blush/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		const tabs = page.locator('main .dg-tab-btn');
		if ((await tabs.count()) > 1) {
			await tabs.nth(1).click();
			await page.waitForTimeout(700);
			const idx = await page.evaluate(() => {
				const b = [...document.querySelectorAll('main .dg-tab-btn')];
				return b.findIndex((x) => x.getAttribute('aria-selected') === 'true' || /border-tertiary-container/.test(x.className));
			});
			const ok = idx === 1;
			if (!ok) reg += 1;
			console.log(`   ${ok ? 'PASS' : 'FAIL'} tab click          activeIndex=${idx}`);
		}
		await done();
	}

	/* Date wheel must still drag-scroll (it opts out of selection on purpose). */
	{
		const { page, done } = await openPage(browser, { path: '/my-account/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		const col = page.locator('.dg-dob-wheel__col').first();
		if ((await col.count()) === 0) {
			console.log('   (skip) dob wheel — not on this page (needs register/DOB step)');
		} else {
			const box = await col.boundingBox();
			const before = await col.evaluate((n) => n.scrollTop);
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
			await page.mouse.down();
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 60, { steps: 10 });
			await page.mouse.up();
			await page.waitForTimeout(400);
			const after = await col.evaluate((n) => n.scrollTop);
			const us = await col.evaluate((n) => getComputedStyle(n).userSelect);
			const ok = after !== before && us === 'none';
			if (!ok) reg += 1;
			console.log(`   ${ok ? 'PASS' : 'FAIL'} dob wheel drag     scrollTop ${before}→${after}, user-select=${us}`);
		}
		await done();
	}

	console.log(
		`\n${defects.length === 0 && reg === 0 ? 'OVERALL: PASS' : 'OVERALL: FAIL'} — ${checked - defects.length}/${checked} targets selectable, ${reg} regression(s)`
	);
	if (defects.length) console.log('   still blocked:', defects.join(' | '));
	await browser.close();
	process.exit(defects.length === 0 && reg === 0 ? 0 : 1);
})();
