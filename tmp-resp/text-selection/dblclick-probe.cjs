/* Double-click DOES select inside <button>/<a href>, even though a drag
   cannot start there. Establish exactly what is reachable so the theme can
   promise something real:
     - dblclick selects one word
     - triple-click selects the paragraph/line
     - after a dblclick, drag extends the selection?

   Usage: node tmp-resp/text-selection/dblclick-probe.cjs
*/
'use strict';

const { chromium } = require('playwright');

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { font: 16px/2.6 system-ui; padding: 24px; }
  html, body { -webkit-user-select: text; user-select: text; }
  .b { padding: 8px 14px; border: 1px solid #888; display: inline-block; }
</style></head><body>
  <p>
    <button id="b1" class="b">Add to Cart $36.00</button>
    <a href="#" id="b2" class="b">Shop All Products</a>
    <span role="button" id="b3" class="b">Buy Now</span>
  </p>
</body></html>`;

async function read(page) {
	return page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
}
async function clear(page) {
	await page.evaluate(() => window.getSelection().removeAllRanges());
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const page = await browser.newPage({ viewport: { width: 900, height: 500 } });
	await page.setContent(HTML);

	for (const id of ['b1', 'b2', 'b3']) {
		const box = await page.locator(`#${id}`).boundingBox();
		const cx = box.x + box.width / 2;
		const cy = box.y + box.height / 2;

		await clear(page);
		await page.mouse.dblclick(cx, cy);
		const dbl = await read(page);

		await clear(page);
		await page.mouse.click(cx, cy, { clickCount: 3 });
		const triple = await read(page);

		/* dblclick then shift-click the far edge: extend the selection. */
		await clear(page);
		await page.mouse.dblclick(cx, cy);
		await page.keyboard.down('Shift');
		await page.mouse.click(box.x + box.width - 8, cy);
		await page.keyboard.up('Shift');
		const ext = await read(page);

		await clear(page);
		console.log(`  ${id}: dblclick=${JSON.stringify(dbl)}  triple=${JSON.stringify(triple)}  dbl+shift=${JSON.stringify(ext)}`);
	}

	/* Ctrl+A (select all) — does the whole page including buttons select? */
	await clear(page);
	await page.keyboard.press('Control+A');
	const all = await read(page);
	console.log(`  Ctrl+A → ${JSON.stringify(all)}`);

	await browser.close();
})();
