/* Visual proof of the frame-bottom trim, plus a hairline marker drawn exactly
   on the hydration glyph foot so the alignment is eyeball-checkable.
   Reduced motion => the bouncing orb holds still. ~8s. */
const { chromium } = require('playwright');
const path = require('path');

const BASE = 'https://dragonglow.freehosting.dev';
const OUT = __dirname;
const CANDIDATE = `@media (min-width:1280px){
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame {
    align-self: flex-start;
    height: calc(100% - 5px);
  }
}`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 });
	const p = await ctx.newPage();
	await p.emulateMedia({ reducedMotion: 'reduce' });
	await p.route('**/*', (r) => {
		const t = r.request().resourceType();
		const u = r.request().url();
		if (/analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`${BASE}/?dg_lang=en`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(400);

	// Apply the shipped rule, then draw one 1px red line at the glyph foot of
	// "Continuous Lipid Hydration" across the full hero width.
	await p.addStyleTag({ content: CANDIDATE });
	await p.waitForTimeout(250);
	const y = await p.evaluate(() => {
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const hyd = labels.find((e) => /Lipid|Hydrat/i.test(e.textContent)) || labels[1];
		const r = document.createRange();
		r.selectNodeContents(hyd);
		const rects = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		const foot = Math.max(...rects.map((x) => x.bottom));
		const marker = document.createElement('div');
		marker.style.cssText = `position:fixed;left:0;right:0;top:${foot}px;height:1px;background:red;opacity:.85;z-index:2147483647;pointer-events:none`;
		document.body.appendChild(marker);
		return +foot.toFixed(2);
	});

	const clip = { x: 40, y: Math.max(0, y - 620), width: 1360, height: 700 };
	await p.screenshot({ path: path.join(OUT, 'frame-bottom-after.png'), clip });

	const info = await p.evaluate(() => {
		const q = (s) => document.querySelector(s);
		const f = q('.dg-home-hero__product-frame').getBoundingClientRect();
		return { frameBottom: +f.bottom.toFixed(2), frameH: +f.height.toFixed(2) };
	});
	console.log(JSON.stringify({ markerY: y, ...info, delta: +(info.frameBottom - y).toFixed(2) }));
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
