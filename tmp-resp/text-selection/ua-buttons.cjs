/* Isolated UA-behaviour test: after removing a blanket `user-select: none`,
   can Chrome actually highlight text inside <button>, <a>, <label>,
   <summary>, <span role=button>? Chrome applies special handling to form
   controls, so this must be measured, not assumed.

   Usage: node tmp-resp/text-selection/ua-buttons.cjs
*/
'use strict';

const { chromium } = require('playwright');

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { font: 16px/1.6 system-ui; padding: 24px; }
  /* Exactly the theme's base rules, minus the blanket none. */
  html, body { -webkit-user-select: text; user-select: text; }
  .box { display: inline-block; margin: 6px; padding: 8px 14px; border: 1px solid #999; }
  /* Candidate fix: opt text-bearing controls back in explicitly. */
  .fix button, .fix a, .fix label, .fix summary,
  .fix [role="button"], .fix [role="tab"] { -webkit-user-select: text; user-select: text; }
</style></head><body>
  <div class="plain">
    <button id="p-btn" class="box">Add to Cart 1,234.00</button>
    <a href="#" id="p-a" class="box">Home</a>
    <label id="p-label" class="box">Remember me 30</label>
    <summary id="p-summary" class="box">Bank details</summary>
    <span role="button" id="p-role" class="box">Buy Now 99</span>
    <span id="p-span" class="box">Plain span 42</span>
  </div>
  <hr>
  <div class="fix">
    <button id="f-btn" class="box">Add to Cart 1,234.00</button>
    <a href="#" id="f-a" class="box">Home</a>
    <label id="f-label" class="box">Remember me 30</label>
    <summary id="f-summary" class="box">Bank details</summary>
    <span role="button" id="f-role" class="box">Buy Now 99</span>
    <span id="f-span" class="box">Plain span 42</span>
  </div>
</body></html>`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
	await page.setContent(HTML);

	const ids = ['p-btn', 'p-a', 'p-label', 'p-summary', 'p-role', 'p-span', 'f-btn', 'f-a', 'f-label', 'f-summary', 'f-role', 'f-span'];
	console.log('element            computed   drag result');
	for (const id of ids) {
		const box = await page.locator(`#${id}`).boundingBox();
		const us = await page.locator(`#${id}`).evaluate((n) => getComputedStyle(n).userSelect);
		await page.evaluate(() => window.getSelection().removeAllRanges());
		await page.mouse.move(box.x + 3, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2, { steps: 8 });
		await page.mouse.up();
		const sel = await page.evaluate(() => window.getSelection().toString().trim());
		console.log(`  ${id.padEnd(16)} ${us.padEnd(10)} ${sel ? `SELECTED "${sel}"` : 'nothing'}`);
		await page.evaluate(() => window.getSelection().removeAllRanges());
	}

	await browser.close();
})();
