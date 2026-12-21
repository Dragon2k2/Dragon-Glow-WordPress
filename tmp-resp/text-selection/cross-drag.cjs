/* Chrome refuses to START a text selection inside <button> / <a href>.
   Does it allow a selection that merely CROSSES them (start outside, drag
   through)? That decides what the theme can promise.

   Usage: node tmp-resp/text-selection/cross-drag.cjs
*/
'use strict';

const { chromium } = require('playwright');

const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { font: 16px/2.2 system-ui; padding: 20px; }
  html, body { -webkit-user-select: text; user-select: text; }
  .box { display: inline-block; padding: 6px 12px; border: 1px solid #888; margin: 0 4px; }
  .text { -webkit-user-select: text; user-select: text; }
</style></head><body>
  <p><span id="pre">alpha &nbsp;</span><button id="btn" class="box text">BUTTON 1,234</button><span id="post"> omega</span></p>
  <p><span id="pre2">alpha &nbsp;</span><a href="#" id="link" class="box text">LINK 42</a><span id="post2"> omega</span></p>
  <p><span id="pre3">alpha &nbsp;</span><span id="span" class="box text">SPAN 99</span><span id="post3"> omega</span></p>
</body></html>`;

async function dragAcross(page, fromId, toId) {
	const a = await page.locator(`#${fromId}`).boundingBox();
	const b = await page.locator(`#${toId}`).boundingBox();
	await page.evaluate(() => window.getSelection().removeAllRanges());
	await page.mouse.move(a.x + 8, a.y + a.height / 2);
	await page.mouse.down();
	await page.mouse.move(b.x + b.width - 4, b.y + b.height / 2, { steps: 14 });
	await page.mouse.up();
	const sel = await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim());
	await page.evaluate(() => window.getSelection().removeAllRanges());
	return sel;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome' });
	const page = await browser.newPage({ viewport: { width: 900, height: 500 } });
	await page.setContent(HTML);

	console.log('drag pre → after button :', JSON.stringify(await dragAcross(page, 'pre', 'post')));
	console.log('drag pre → after link   :', JSON.stringify(await dragAcross(page, 'pre2', 'post2')));
	console.log('drag pre → after span   :', JSON.stringify(await dragAcross(page, 'pre3', 'post3')));

	/* Also: start inside the button, drag out to the following text. */
	const btn = await page.locator('#btn').boundingBox();
	const post = await page.locator('#post').boundingBox();
	await page.evaluate(() => window.getSelection().removeAllRanges());
	await page.mouse.move(btn.x + 6, btn.y + btn.height / 2);
	await page.mouse.down();
	await page.mouse.move(post.x + 40, post.y + post.height / 2, { steps: 12 });
	await page.mouse.up();
	console.log(
		'drag from inside button → after:',
		JSON.stringify(await page.evaluate(() => window.getSelection().toString().replace(/\s+/g, ' ').trim()))
	);

	await browser.close();
})();
