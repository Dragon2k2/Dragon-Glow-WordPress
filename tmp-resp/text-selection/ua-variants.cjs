/* Chrome refuses text selection inside <button> / <a href> even with
   user-select: text. Find which extra property unlocks it. Candidates:
   -webkit-user-drag, draggable=false, appearance, and the parent's
   selectability.

   Usage: node tmp-resp/text-selection/ua-variants.cjs
*/
'use strict';

const { chromium } = require('playwright');

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { font: 16px/1.6 system-ui; padding: 20px; }
  html, body { -webkit-user-select: text; user-select: text; }
  .box { display: inline-block; margin: 5px; padding: 8px 14px; border: 1px solid #888; }
  .text { -webkit-user-select: text; user-select: text; }
  .nodrag { -webkit-user-drag: none; }
  .noappear { appearance: none; -webkit-appearance: none; }
</style></head><body>
  <button id="v1" class="box text">btn baseline</button>
  <button id="v2" class="box text nodrag" draggable="false">btn nodrag</button>
  <button id="v3" class="box text noappear" draggable="false">btn nodrag+appear</button>
  <button id="v4" class="box text nodrag noappear" draggable="false" style="all:unset;display:inline-block;padding:8px 14px;border:1px solid #888">btn allunset</button>
  <a href="#" id="v5" class="box text">a href</a>
  <a href="#" id="v6" class="box text nodrag" draggable="false">a href nodrag</a>
  <a id="v7" class="box text">a no-href</a>
  <a href="#" id="v8" class="box text nodrag" draggable="false" style="all:unset;display:inline-block;padding:8px 14px;border:1px solid #888">a allunset</a>
  <div id="v9" class="box text" role="button" tabindex="0">div role=button</div>
  <button id="v10" class="box text nodrag" draggable="false"><span class="text">btn inner span</span></button>
  <button id="v11" class="box text nodrag" draggable="false"><span class="text" style="display:block">btn inner block</span></button>
  <a href="#" id="v12" class="box text nodrag" draggable="false"><span class="text">a inner span</span></a>
</body></html>`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
	await page.setContent(HTML);

	const ids = Array.from({ length: 12 }, (_, i) => `v${i + 1}`);
	for (const id of ids) {
		const box = await page.locator(`#${id}`).boundingBox();
		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(box.x + 3, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2, { steps: 8 });
		await page.mouse.up();
		const sel = await page.evaluate(() => window.getSelection().toString().trim());
		const label = await page.locator(`#${id}`).evaluate((n) => `${n.tagName.toLowerCase()} "${n.textContent.trim().slice(0, 22)}"`);
		console.log(`  ${id.padEnd(4)} ${(sel ? 'SELECTED' : 'nothing').padEnd(8)} ${label}`);
		await page.evaluate(() => window.getSelection().removeAllRanges());
	}

	await browser.close();
})();
