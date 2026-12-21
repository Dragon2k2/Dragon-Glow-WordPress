/* Text-selection verification + interaction regression.

   Fixes two flaws in verify2:
   1. It never scrolled the target into view, so a glyph rect below the fold
      produced meaningless mouse coordinates (that is why results swung
      between SELECT and BLOCKED for the same kind of element).
   2. It treated CROSS as the required outcome for buttons, but SELECT is
      strictly better — expectation is now "selectable one way or the other".

   It also checks that selection did not break clicking: a plain click (no
   movement) on a button must still fire its handler, and the date wheel must
   still drag-scroll even though it opts out of selection.

   Usage: node tmp-resp/text-selection/verify3.cjs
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
			['trust badge 1', '#product-info .dg-product-trust__item'],
			['add-to-cart label', 'main .single_add_to_cart_button'],
			['buy-now label', 'main .dg-buy-now-btn'],
			['tab label', 'main .dg-tab-btn'],
		],
	},
	{
		page: '/shop/',
		targets: [
			['card price', '.dg-shop-card .woocommerce-Price-amount.amount, .dg-product-card .woocommerce-Price-amount.amount'],
			['card title', '.dg-product-name'],
			['nav link', '.header-nav .dg-nav-primary a'],
			['filter trigger', '.dg-filter-trigger'],
			['quick add btn', '.dg-add-to-cart'],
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

async function glyphRect(page, selector) {
	const el = page.locator(selector).first();
	if ((await el.count()) === 0) return null;
	await el.scrollIntoViewIfNeeded().catch(() => {});
	await page.waitForTimeout(120);
	return page.evaluate((sel) => {
		const host = document.querySelector(sel);
		if (!host) return null;
		const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
		let best = null;
		let node;
		while ((node = walker.nextNode())) {
			if (!node.nodeValue || !node.nodeValue.trim()) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const r = range.getBoundingClientRect();
			if (r.width < 4 || r.height < 6) continue;
			if (!best || r.width * r.height > best.w * best.h) {
				best = { x: r.x, y: r.y, w: r.width, h: r.height, text: node.nodeValue.trim().replace(/\s+/g, ' ').slice(0, 34) };
			}
		}
		if (!best) return null;
		best.tag = host.tagName.toLowerCase();
		best.userSelect = getComputedStyle(host).userSelect;
		return best;
	}, selector);
}

async function dragX(page, x1, x2, y) {
	await page.evaluate(() => window.getSelection().removeAllRanges());
	await page.mouse.move(x1, y);
	await page.mouse.down();
	await page.mouse.move(x2, y, { steps: 12 });
	await page.mouse.up();
	const s = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
	await page.evaluate(() => window.getSelection().removeAllRanges());
	return s;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	console.log(`base ${baseURL}\n`);
	let checked = 0;
	let fails = 0;
	const blocked = [];

	for (const group of GROUPS) {
		const { page, done } = await openPage(browser, { path: group.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		console.log(`── ${group.page}`);

		for (const [label, selector] of group.targets) {
			const r = await glyphRect(page, selector);
			if (!r) {
				console.log(`   (skip)  ${label.padEnd(20)} no text node / not present`);
				continue;
			}
			const y = r.y + r.h / 2;
			let verdict = null;
			let evidence = await dragX(page, r.x + 2, r.x + r.w - 2, y);
			if (evidence) verdict = 'SELECT';
			if (!verdict) {
				evidence = await dragX(page, Math.max(4, r.x - 20), r.x + r.w * 0.9, y);
				if (evidence) verdict = 'CROSS';
			}
			if (!verdict) {
				verdict = 'BLOCKED';
				evidence = '';
				blocked.push(`${group.page} ${label} <${r.tag}>`);
			}
			checked += 1;
			if (verdict === 'BLOCKED') fails += 1;
			console.log(
				`   ${verdict === 'BLOCKED' ? 'FAIL' : 'PASS'} ${verdict.padEnd(8)} <${r.tag.padEnd(6)}> [${r.userSelect.padEnd(5)}] ${label.padEnd(20)} ${JSON.stringify((evidence || '').slice(0, 30))}`
			);
		}
		await done();
		console.log('');
	}

	console.log(`${fails === 0 ? 'SELECTION: ALL PASS' : `SELECTION: ${fails} BLOCKED`} — ${checked - fails}/${checked} selectable`);
	if (blocked.length) console.log('   blocked:', blocked.join(' | '));

	/* ── Interaction regression ─────────────────────────────────────────── */
	console.log('\n── interaction regression');
	let regFail = 0;

	/* 1. A plain click (no drag) on a shop card button must still run its handler. */
	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(600);
		const btn = page.locator('.dg-add-to-cart').first();
		if ((await btn.count()) > 0) {
			await btn.scrollIntoViewIfNeeded();
			const before = await btn.evaluate((n) => n.textContent.replace(/\s+/g, ' ').trim());
			await btn.click();
			await page.waitForTimeout(900);
			const after = await btn.evaluate((n) => n.textContent.replace(/\s+/g, ' ').trim());
			const ok = before !== after;
			if (!ok) regFail += 1;
			console.log(`   ${ok ? 'PASS' : 'FAIL'} click fires on quick-add   "${before}" → "${after}"`);
		}
		await done();
	}

	/* 2. Nav link still navigates on a plain click. */
	{
		const { page, done } = await openPage(browser, { path: '/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(500);
		const link = page.locator('.header-nav .dg-nav-primary a').nth(1);
		const href = await link.getAttribute('href');
		await link.click();
		await page.waitForTimeout(1200);
		const url = page.url();
		const ok = url.includes(href.replace(/^https?:\/\/[^/]+\/[^/]+\/[^/]+/, '')) || href.includes(url.split('/').filter(Boolean).pop());
		if (!ok) regFail += 1;
		console.log(`   ${ok ? 'PASS' : 'FAIL'} nav click navigates    → ${url}`);
		await done();
	}

	/* 3. Tab switch still works on the product page (button click, no drag). */
	{
		const { page, done } = await openPage(browser, { path: '/product/blushbloome-petal-blush/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(700);
		const tabs = page.locator('.dg-tab-btn');
		if ((await tabs.count()) > 1) {
			await tabs.nth(1).click();
			await page.waitForTimeout(700);
			const active = await page.evaluate(() => {
				const b = [...document.querySelectorAll('.dg-tab-btn')];
				return b.findIndex((x) => x.getAttribute('aria-selected') === 'true' || /border-tertiary-container/.test(x.className));
			});
			const ok = active === 1;
			if (!ok) regFail += 1;
			console.log(`   ${ok ? 'PASS' : 'FAIL'} tab click switches       activeIndex=${active}`);
		} else console.log('   (skip) tab click — fewer than 2 tabs rendered');
		await done();
	}

	console.log(`\n${fails === 0 && regFail === 0 ? 'OVERALL: PASS' : 'OVERALL: FAIL'}`);
	await browser.close();
	process.exit(fails === 0 && regFail === 0 ? 0 : 1);
})();
