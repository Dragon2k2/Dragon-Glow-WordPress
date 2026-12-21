/* Last attempt to make <button> text selectable.

   Untested so far: `user-select: all` and `user-select: contain`, plus putting
   the words in an element that is not a form control. If none of these work,
   Chrome's refusal is a hard UA rule.

   Usage: node tmp-resp/text-selection/unlock-attempt.cjs
*/
'use strict';

const { chromium } = require('playwright');

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { font: 16px/2.4 system-ui; padding: 24px; }
  html, body { -webkit-user-select: text; user-select: text; }
  .row { display: block; }
  .b { padding: 6px 12px; border: 1px solid #888; }
  #a1 { user-select: all; }
  #a2 { user-select: contain; }
  #a3 { -webkit-user-select: all; }
  #a4 span { user-select: all; }
  #a5 { user-select: text; }
  #a5 span { user-select: text; display: inline-block; }
  #a6 { user-select: text; pointer-events: none; }
  #a7 { user-select: text; -webkit-user-drag: none; touch-action: auto; }
</style></head><body>
  <p><button id="a1" class="b">all 1,234</button>
     <button id="a2" class="b">contain 1,234</button>
     <button id="a3" class="b">webkit-all 1,234</button>
     <button id="a4" class="b"><span>inner-all 1,234</span></button>
     <button id="a5" class="b"><span>inner-text 1,234</span></button>
     <button id="a6" class="b">pe-none 1,234</button></p>
  <p><a href="#" id="a7" class="b">anchor 1,234</a>
     <span role="button" tabindex="0" id="a8" class="b">role-button 1,234</span>
     <span tabindex="0" id="a9" class="b">tabindex-span 1,234</span></p>
</body></html>`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const page = await browser.newPage({ viewport: { width: 1100, height: 600 } });
	await page.setContent(HTML);

	for (const id of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9']) {
		const box = await page.locator(`#${id}`).boundingBox();
		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(box.x + 3, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2, { steps: 10 });
		await page.mouse.up();
		const sel = await page.evaluate(() => window.getSelection().toString().trim());
		const us = await page.locator(`#${id}`).evaluate((n) => getComputedStyle(n).userSelect);
		console.log(`  ${id}  us=${us.padEnd(8)} ${sel ? `SELECTED "${sel}"` : 'nothing'}`);
		await page.evaluate(() => window.getSelection().removeAllRanges());
	}

	/* Double-click and triple-click fallbacks. */
	for (const id of ['a5', 'a7']) {
		const box = await page.locator(`#${id}`).boundingBox();
		await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
		const sel = await page.evaluate(() => window.getSelection().toString().trim());
		console.log(`  ${id} dblclick → ${sel ? `"${sel}"` : 'nothing'}`);
	}

	await browser.close();
})();
