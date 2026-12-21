/* Confirm the ancestor explanation for the 3 remaining BLOCKED targets.

   Chrome refuses to START a selection anywhere inside a <button> or an
   <a href> subtree, no matter what user-select says on the inner element.
   If a shop card wraps its price and title in a link, that alone explains it.

   Also tries a CROSS drag that starts well outside the card, which is the
   only way such text can ever be highlighted.

   Usage: node tmp-resp/text-selection/ancestors.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CASES = [
	{ page: '/shop/', sel: '.woocommerce-Price-amount.amount', label: 'card price' },
	{ page: '/shop/', sel: '.dg-product-name', label: 'card title' },
	{ page: '/my-account/', sel: '.dg-login__submit', label: 'submit label' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	for (const c of CASES) {
		const { page, done } = await openPage(browser, { path: c.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(800);
		const el = page.locator(c.sel).first();
		await el.scrollIntoViewIfNeeded().catch(() => {});
		await page.waitForTimeout(200);

		const chain = await el.evaluate((host) => {
			const out = [];
			let p = host;
			while (p && p !== document.documentElement) {
				const tag = p.tagName.toLowerCase();
				const href = p.getAttribute && p.getAttribute('href');
				const cs = getComputedStyle(p);
				const flags = [];
				if (tag === 'button') flags.push('BUTTON');
				if (href) flags.push(`HREF=${href.slice(0, 40)}`);
				if (cs.userSelect === 'none') flags.push('user-select:none');
				if (p.hasAttribute('draggable')) flags.push(`draggable=${p.getAttribute('draggable')}`);
				if (flags.length) out.push(`${tag}.${(p.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 2).join('.') || '(none)'} → ${flags.join(', ')}`);
				p = p.parentElement;
			}
			return out;
		});

		console.log(`\n── ${c.label} (${c.sel})`);
		console.log(`   blocking ancestors: ${chain.length ? '\n     ' + chain.join('\n     ') : 'NONE'}`);

		/* Cross drag from outside the enclosing block, sweeping over the glyph. */
		const rect = await el.evaluate((host) => {
			const r = host.getBoundingClientRect();
			return { x: r.x, y: r.y, w: r.width, h: r.height };
		});
		const y = rect.y + rect.h / 2;
		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(Math.max(3, rect.x - 40), y);
		await page.mouse.down();
		await page.mouse.move(rect.x + rect.w * 0.8, y, { steps: 18 });
		await page.mouse.up();
		const cross = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim().slice(0, 60));
		await page.evaluate(() => window.getSelection().removeAllRanges());
		console.log(`   cross drag (start ${Math.max(3, Math.round(rect.x - 40))}px, y=${Math.round(y)}):`, JSON.stringify(cross));

		await done();
	}
	await browser.close();
})();
