/* Visual proof: one page load, screenshot the hero top edge at 1440 and 1280
   with the fix applied, plus a zoomed strip around badge top + frame top. ~6s. */
const { chromium } = require('playwright');
const path = require('path');

const BASE = 'https://dragonglow.freehosting.dev';
const OUT = __dirname;
const FIX = `@media (min-width: 1280px){.dg-home-hero .dg-home-hero__visual{align-self:start}}`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
	const p = await ctx.newPage();
	await p.route('**/*', (r) => {
		const t = r.request().resourceType();
		const u = r.request().url();
		if (/analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
		if (t === 'image' && !/hero-image/.test(u)) return r.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`${BASE}/?dg_lang=en`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(300);

	for (const w of [1440, 1280]) {
		await p.setViewportSize({ width: w, height: 900 });
		await p.waitForTimeout(150);
		await p.screenshot({ path: path.join(OUT, `before-${w}.png`), clip: { x: 0, y: 100, width: w, height: 520 } });
	}

	await p.addStyleTag({ content: FIX });
	await p.waitForTimeout(200);

	for (const w of [1440, 1280]) {
		await p.setViewportSize({ width: w, height: 900 });
		await p.waitForTimeout(150);
		await p.screenshot({ path: path.join(OUT, `after-${w}.png`), clip: { x: 0, y: 100, width: w, height: 520 } });
	}

	// Where the two top edges land, and a hairline ruler to eyeball them.
	const info = await p.evaluate(() => {
		const b = document.querySelector('.dg-home-hero__badge').getBoundingClientRect();
		const f = document.querySelector('.dg-home-hero__product-frame').getBoundingClientRect();
		return { badgeTop: +b.top.toFixed(2), frameTop: +f.top.toFixed(2), delta: +(f.top - b.top).toFixed(2), frame: `${f.width}x${f.height}` };
	});
	console.log(JSON.stringify(info));
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
