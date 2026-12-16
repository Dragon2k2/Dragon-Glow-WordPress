/* Visual proof: desktop BEFORE / AFTER with the candidate rule injected
   (the live host still serves the previous build). Reduced motion so the
   bouncing orb sits still in the screenshot. ~8s. */
const { chromium } = require('playwright');
const path = require('path');

const BASE = 'https://dragonglow.freehosting.dev';
const OUT = __dirname;
const CANDIDATE = `@media (min-width:1280px){
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame { height: 100%; }
}`;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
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

	const clip = { x: 40, y: 130, width: 1360, height: 780 };
	await p.screenshot({ path: path.join(OUT, 'desktop-before.png'), clip });
	await p.addStyleTag({ content: CANDIDATE });
	await p.waitForTimeout(300);
	await p.screenshot({ path: path.join(OUT, 'desktop-after.png'), clip });

	const info = await p.evaluate(() => {
		const q = (s) => document.querySelector(s);
		const f = q('.dg-home-hero__product-frame').getBoundingClientRect();
		const s = q('.dg-home-hero__stats').getBoundingClientRect();
		return { frameH: +f.height.toFixed(1), frameBottom: +f.bottom.toFixed(1), statsBottom: +s.bottom.toFixed(1), delta: +(f.bottom - s.bottom).toFixed(2) };
	});
	console.log(JSON.stringify(info));
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
