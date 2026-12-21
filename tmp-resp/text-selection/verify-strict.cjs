/* Strict verification: the selection must CONTAIN the target's own words.

   The previous version accepted any non-empty selection, which produced false
   PASSes: dragging from 60px left of the "Add to Cart" button swept the
   product title instead of the button label and was scored as success.
   A cross-drag only counts when the target text itself ends up selected.

   Grades
     SELECT   drag started on the words selects the words
     CROSS    a drag started outside the enclosing <button>/<a href> (and
              inside selectable content) selects the words
     BLOCKED  no reachable start point can select the words

   Interaction is re-checked so we do not trade selection for broken clicks.

   Usage: node tmp-resp/text-selection/verify-strict.cjs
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
			['tab label', 'main .dg-tab-btn'],
			['add-to-cart', 'main .single_add_to_cart_button'],
			['buy-now', 'main .dg-buy-now-btn'],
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
		],
	},
	{
		page: '/my-account/',
		targets: [
			['brand title', '.dg-account-auth__brand-title'],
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

const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();

async function measure(page, selector) {
	const el = page.locator(selector).first();
	if ((await el.count()) === 0) return null;
	await el.scrollIntoViewIfNeeded().catch(() => {});
	await page.waitForTimeout(140);
	return page.evaluate((sel) => {
		const host = document.querySelector(sel);
		if (!host) return null;
		const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
		let node;
		let best = null;
		while ((node = walker.nextNode())) {
			const value = (node.nodeValue || '').trim();
			if (!value) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const r = range.getBoundingClientRect();
			if (r.width < 4 || r.height < 6) continue;
			if (!best || r.width * r.height > best.w * best.h) {
				best = { x: r.x, y: r.y, w: r.width, h: r.height, text: value.replace(/\s+/g, ' ') };
			}
		}
		if (!best) return null;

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
		return { ...best, tag: host.tagName.toLowerCase(), userSelect: getComputedStyle(host).userSelect, blocker };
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

/* A drag counts only if the words themselves came out in the selection. */
function hits(target, selection) {
	const t = norm(target).slice(0, 24);
	if (!t) return false;
	return norm(selection).includes(t);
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
				console.log(`   (skip)   ${label.padEnd(16)} not on page / no text`);
				continue;
			}
			const y = r.y + r.h / 2;
			let verdict = null;
			let evidence = '';

			/* 1. Direct drag on the words. */
			const direct = await drag(page, r.x + 2, r.x + r.w - 2, y);
			if (hits(r.text, direct)) {
				verdict = 'SELECT';
				evidence = direct;
			}

			/* 2. Cross drag: try several start points to the left of the
			      enclosing button/link, and mirrored from the right. Accept the
			      first whose selection actually contains the words. */
			if (!verdict) {
				const leftLimit = r.blocker ? r.blocker.x - 2 : r.x - 2;
				const rightLimit = r.blocker ? r.blocker.x + r.blocker.w + 2 : r.x + r.w + 2;
				const candidates = [];
				for (const gap of [6, 20, 45, 80, 130]) {
					const x = leftLimit - gap;
					if (x > 3) candidates.push([x, r.x + r.w * 0.9]);
				}
				for (const gap of [6, 20, 45, 80]) {
					const x = rightLimit + gap;
					if (x < 1430) candidates.push([x, r.x + r.w * 0.1]);
				}
				for (const [x1, x2] of candidates) {
					const s = await drag(page, x1, x2, y);
					if (hits(r.text, s)) {
						verdict = 'CROSS';
						evidence = s;
						break;
					}
				}
			}

			if (!verdict) {
				verdict = 'BLOCKED';
				evidence = '';
				defects.push(`${group.page} ${label}`);
			}
			checked += 1;
			const note = r.blocker ? `in <${r.blocker.tag}>` : 'no blocker';
			console.log(
				`   ${verdict === 'BLOCKED' ? 'FAIL' : 'PASS'} ${verdict.padEnd(8)} <${r.tag.padEnd(6)}> ${label.padEnd(16)} ${note.padEnd(13)} ${JSON.stringify((evidence || '').slice(0, 30))}`
			);
		}
		await done();
	}

	console.log('\n── interaction regression');
	let reg = 0;

	{
		const { page, done } = await openPage(browser, { path: '/shop/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(600);
		for (const [name, sel] of [
			['quick-add', 'main .dg-add-to-cart'],
			['filter trigger', '.dg-filter-trigger'],
		]) {
			const el = page.locator(sel).first();
			if ((await el.count()) === 0) continue;
			await el.scrollIntoViewIfNeeded().catch(() => {});
			const before = norm(await el.textContent());
			await el.click();
			await page.waitForTimeout(800);
			/* Accept a text change OR a visible state change (drawer opening). */
			const changed =
				norm(await el.textContent()) !== before ||
				(await page.evaluate(() => document.querySelectorAll('[aria-expanded="true"], .is-open, [data-dg-open="true"]').length)) > 0;
			if (!changed) reg += 1;
			console.log(`   ${changed ? 'PASS' : 'FAIL'} ${name.padEnd(15)} click produced a state change`);
			await page.keyboard.press('Escape').catch(() => {});
			await page.waitForTimeout(250);
		}
		await done();
	}

	{
		const { page, done } = await openPage(browser, { path: '/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(500);
		const link = page.locator('.header-nav .dg-nav-primary a').nth(1);
		const href = await link.getAttribute('href');
		await link.click();
		await page.waitForTimeout(1200);
		const ok = page.url() !== `${baseURL}/` && /shop/.test(page.url());
		if (!ok) reg += 1;
		console.log(`   ${ok ? 'PASS' : 'FAIL'} nav click       ${href.slice(0, 40)} → ${page.url().replace(baseURL, '')}`);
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
			console.log(`   ${ok ? 'PASS' : 'FAIL'} tab click       activeIndex=${idx}`);
		}
		await done();
	}

	/* The date wheel opts out of selection on purpose — it must still drag. */
	{
		const { page, done } = await openPage(browser, { path: '/register/', width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		const cols = page.locator('.dg-dob-wheel__col');
		if ((await cols.count()) === 0) {
			console.log('   (skip) dob wheel — not rendered on /register/');
		} else {
			const col = cols.first();
			await col.scrollIntoViewIfNeeded().catch(() => {});
			const box = await col.boundingBox();
			if (box) {
				const before = await col.evaluate((n) => n.scrollTop);
				await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
				await page.mouse.down();
				await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 70, { steps: 10 });
				await page.mouse.up();
				await page.waitForTimeout(500);
				const after = await col.evaluate((n) => n.scrollTop);
				const us = await col.evaluate((n) => getComputedStyle(n).userSelect);
				const ok = after !== before && us === 'none';
				if (!ok) reg += 1;
				console.log(`   ${ok ? 'PASS' : 'FAIL'} dob wheel drag  scrollTop ${before}→${after}, user-select=${us}`);
			}
		}
		await done();
	}

	console.log(
		`\n${defects.length === 0 && reg === 0 ? 'OVERALL: PASS' : 'OVERALL: FAIL'} — ${checked - defects.length}/${checked} targets selectable, ${reg} regression(s)`
	);
	if (defects.length) console.log('   blocked:', defects.join(' | '));
	await browser.close();
	process.exit(defects.length === 0 && reg === 0 ? 0 : 1);
})();
