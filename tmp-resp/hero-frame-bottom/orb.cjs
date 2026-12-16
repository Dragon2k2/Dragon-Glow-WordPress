/* Deterministic orb + layout check: reduced-motion emulation kills
   `animate-bounce`, which otherwise shifts the orb by up to ±24px and makes
   the "orb vs frame bottom" measurement meaningless. ~6s. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const CANDIDATE = `@media (min-width:1280px){
  .dg-home-hero .dg-home-hero__visual { align-self: stretch; }
  .dg-home-hero .dg-home-hero__product-frame { height: 100%; }
}`;

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const q = (s) => document.querySelector(s);
		const rf = q('.dg-home-hero__product-frame').getBoundingClientRect();
		const rv = q('.dg-home-hero__visual').getBoundingClientRect();
		const ro = q('.dg-home-hero__orb').getBoundingClientRect();
		const rcard = q('.dg-home-hero__info-card').getBoundingClientRect();
		const rs1 = q('.dg-home-hero__sticker--1').getBoundingClientRect();
		const stats = q('.dg-home-hero__stats').getBoundingClientRect();
		return {
			frame: `${f(rf.width)}x${f(rf.height)}`,
			ratio: f(rf.width / rf.height),
			deltaBottom: f(rf.bottom - stats.bottom),
			visVsFrame: f(rv.bottom - rf.bottom),
			orbPastFrame: f(ro.bottom - rf.bottom),
			orbRightEdge: f(ro.right - rf.right),
			cardPastFrame: f(rcard.bottom - rf.bottom),
			stickerPast: f(rs1.top - rf.top),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	for (const lang of ['en', 'de']) {
		const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 } });
		const p = await ctx.newPage();
		// Reduced motion => `.animate-bounce { animation: none }` per theme CSS.
		await p.emulateMedia({ reducedMotion: 'reduce' });
		await p.route('**/*', (r) => {
			const t = r.request().resourceType();
			const u = r.request().url();
			if (/analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
			if (t === 'image' && !/hero-image/.test(u)) return r.abort();
			if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
			return r.continue();
		});
		await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__orb', { state: 'attached' });
		await p.evaluate(() => document.fonts.ready);
		await p.waitForTimeout(250);

		console.log(`\n### ${lang.toUpperCase()} BEFORE`);
		console.log(JSON.stringify(await probe(p)));
		await p.addStyleTag({ content: CANDIDATE });
		await p.waitForTimeout(200);
		console.log(`### ${lang.toUpperCase()} AFTER `);
		console.log(JSON.stringify(await probe(p)));
		await ctx.close();
	}
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
