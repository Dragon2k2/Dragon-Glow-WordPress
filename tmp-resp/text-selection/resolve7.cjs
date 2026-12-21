/* Definitive test for the shop quick-add button, using a click blocker that is
   installed BEFORE any page script runs.

   Earlier attempts failed because the theme's handler or the form submit
   navigated mid-probe, destroying the JS context. `addInitScript` runs before
   the document's own scripts, so a capture-phase listener can cancel the
   default action of every click while leaving the browser's native selection
   behaviour (mousedown/mouseup) untouched.

   Usage: node tmp-resp/text-selection/resolve7.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { baseURL } = require('../lib/target.cjs');

const BLOCK_CLICKS = `(() => {
  /* Installed before page scripts: cancels the default action (navigation,
     form submit) for clicks, but never touches selection. */
  const stop = (e) => {
    if (e.type === 'click' && e.target && e.target.closest && e.target.closest('button, a, input[type=submit]')) {
      e.preventDefault();
    }
  };
  document.addEventListener('click', stop, true);
})();`;

async function probe(browser, path, selector, label) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
	await ctx.addInitScript(BLOCK_CLICKS);
	const page = await ctx.newPage();
	page.setDefaultTimeout(15000);

	await page.goto(`${baseURL}${path}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
	await page.waitForTimeout(900);

	const info = await page.evaluate((sel) => {
		const all = [...document.querySelectorAll(sel)];
		const vis = all.map((n) => ({ n, r: n.getBoundingClientRect() })).filter((x) => x.r.width > 4 && x.r.height > 4);
		if (!vis.length) return { error: `no visible match (${all.length} found)` };
		const { n } = vis[0];
		const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
		const nodes = [];
		let t;
		while ((t = walker.nextNode())) {
			const v = (t.nodeValue || '').trim();
			if (!v) continue;
			const rg = document.createRange();
			rg.selectNodeContents(t);
			const b = rg.getBoundingClientRect();
			if (b.width < 4 || b.height < 4) continue;
			nodes.push({ text: v.replace(/\s+/g, ' '), x: b.x, y: b.y, w: b.width, h: b.height });
		}
		const cs = getComputedStyle(n);
		let anchor = null;
		let p = n.parentElement;
		while (p && p !== document.documentElement) {
			if (p.tagName === 'A' && p.getAttribute('href')) anchor = 'a[href]';
			if (p.tagName === 'FORM') anchor = (anchor ? anchor + ' > ' : '') + 'form';
			p = p.parentElement;
		}
		return { nodes, us: cs.userSelect, pe: cs.pointerEvents, text: n.textContent.replace(/\s+/g, ' ').trim(), anchor };
	}, selector);

	if (info.error) {
		console.log(`\n── ${label}: ${info.error}`);
		await ctx.close();
		return null;
	}

	console.log(`\n── ${label}  us=${info.us} pe=${info.pe} ancestor=${info.anchor || 'none'}  "${info.text}"`);
	let ok = false;
	for (const n of info.nodes) {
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

		if (drag || dbl) ok = true;
		console.log(`   ${JSON.stringify(n.text).padEnd(20)} drag=${JSON.stringify(drag).padEnd(22)} dbl=${JSON.stringify(dbl)}`);
	}
	console.log(`   verdict: ${ok ? 'SELECTABLE' : 'BLOCKED'}`);
	await ctx.close();
	return ok;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const out = [];
	out.push(['quick-add Add to Cart', await probe(browser, '/shop/', 'main .dg-add-to-cart', 'quick-add')]);
	out.push(['filter count badge', await probe(browser, '/shop/', '.dg-filter-glass-item-count', 'filter badge')]);
	out.push(['card price (control)', await probe(browser, '/shop/', 'main .woocommerce-Price-amount.amount', 'card price')]);
	out.push(['nav link (control)', await probe(browser, '/', '.header-nav .dg-nav-primary a', 'nav link')]);
	console.log('\nSUMMARY');
	for (const [n, ok] of out) console.log(`   ${ok === null ? 'skip' : ok ? 'PASS' : 'FAIL'}  ${n}`);
	await browser.close();
})();
