/* Explain the suspicious BLOCKED results: targets whose computed user-select
   is `text` yet the drag produced no selection. For each, report what element
   actually sits under the drag start/end point, and whether an ancestor is
   `user-select: none`.

   Usage: node tmp-resp/text-selection/explain-blocked.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const CASES = [
	{ page: '/cart/', sel: 'main h1', label: 'cart h1' },
	{ page: '/checkout/', sel: 'main h1', label: 'checkout h1' },
	{ page: '/help-center/', sel: 'main p', label: 'help-center p' },
	{ page: '/my-account/', sel: 'main h1', label: 'account h1' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	for (const c of CASES) {
		const { page, done } = await openPage(browser, { path: c.page, width: 1440, waitFor: 'body' });
		await page.waitForTimeout(350);

		const info = await page.locator(c.sel).first().evaluate((node) => {
			const box = node.getBoundingClientRect();
			const describe = (el) =>
				el ? `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(/\s+/).filter(Boolean).slice(0, 3).join('.')}` : 'null';
			const chain = [];
			let p = node;
			while (p && p !== document.documentElement) {
				const cs = getComputedStyle(p);
				if (cs.userSelect === 'none' || cs.webkitUserSelect === 'none') {
					chain.push(`user-select:none at ${describe(p)}`);
				}
				p = p.parentElement;
			}
			const at = (x, y) => describe(document.elementFromPoint(x, y));
			const y = box.y + box.height / 2;
			return {
				box: { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) },
				selfUS: getComputedStyle(node).userSelect,
				noneAncestors: chain,
				startEl: at(box.x + 2, y),
				endEl: at(box.x + box.width - 2, y),
				midEl: at(box.x + box.width / 2, y),
				text: (node.textContent || '').trim().slice(0, 40),
			};
		});

		/* Retry the drag strictly inside the text line, away from the box edges. */
		await page.evaluate(() => window.getSelection().removeAllRanges());
		const { x, y, w, h } = info.box;
		await page.mouse.move(x + 6, y + h / 2);
		await page.mouse.down();
		await page.mouse.move(x + w - 6, y + h / 2, { steps: 10 });
		await page.mouse.up();
		const sel = await page.evaluate(() => window.getSelection().toString().trim());
		await page.evaluate(() => window.getSelection().removeAllRanges());

		console.log(`\n── ${c.label} (${c.page}) "${info.text}"`);
		console.log(`   box ${info.box.x},${info.box.y} ${info.box.w}x${info.box.h}  self user-select: ${info.selfUS}`);
		console.log(`   under start: ${info.startEl}`);
		console.log(`   under mid:   ${info.midEl}`);
		console.log(`   under end:   ${info.endEl}`);
		console.log(`   none ancestors: ${info.noneAncestors.length ? info.noneAncestors.join(' | ') : 'none'}`);
		console.log(`   drag result: ${JSON.stringify(sel.slice(0, 40))}`);

		await done();
	}
	await browser.close();
})();
