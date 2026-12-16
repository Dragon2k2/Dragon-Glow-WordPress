/* Desktop: does the product frame's BOTTOM border share a line with the stats
   row's BOTTOM border? One page load per language. ~7s. */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev';
const VIEWPORTS = [1440, 1280];
const LANGS = ['en', 'de'];

async function probe(p) {
	return p.evaluate(() => {
		const f = (v) => +v.toFixed(1);
		const q = (s) => document.querySelector(s);
		const frame = q('.dg-home-hero__product-frame');
		const stats = q('.dg-home-hero__stats');
		const copy = q('.dg-home-hero__copy');
		const vis = q('.dg-home-hero__visual');
		const orb = q('.dg-home-hero__orb');
		const rf = frame.getBoundingClientRect();
		const rs = stats.getBoundingClientRect();
		const rc = copy.getBoundingClientRect();
		const rv = vis.getBoundingClientRect();
		const ro = orb.getBoundingClientRect();
		return {
			frame: `${f(rf.width)}x${f(rf.height)}`,
			frameTop: f(rf.top),
			frameBottom: f(rf.bottom),
			statsBottom: f(rs.bottom),
			statsTop: f(rs.top),
			copyBottom: f(rc.bottom),
			copyH: f(rc.height),
			visH: f(rv.height),
			orbBottom: f(ro.bottom),
			orbSize: `${f(ro.width)}x${f(ro.height)}`,
			delta: f(rf.bottom - rs.bottom),
			ovf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	});
}

async function run(browser, lang) {
	const ctx = await browser.newContext({ viewport: { width: 1440, height: 1200 } });
	const p = await ctx.newPage();
	await p.route('**/*', (r) => {
		const t = r.request().resourceType();
		const u = r.request().url();
		if (t === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return r.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(250);
	const out = [];
	for (const w of VIEWPORTS) {
		await p.setViewportSize({ width: w, height: 1200 });
		await p.waitForTimeout(150);
		out.push({ w, ...(await probe(p)) });
	}
	await ctx.close();
	return out;
}

(async () => {
	const t0 = Date.now();
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const all = await Promise.all(LANGS.map((l) => run(browser, l).then((r) => [l, r])));
	for (const [lang, rows] of all) {
		console.log(`\n### ${lang.toUpperCase()}`);
		for (const r of rows) {
			console.log(
				`${String(r.w).padStart(5)}px frame=${r.frame.padEnd(9)} top=${String(r.frameTop).padStart(6)} bottom=${String(r.frameBottom).padStart(6)}` +
					` | stats top=${String(r.statsTop).padStart(6)} bottom=${String(r.statsBottom).padStart(6)}` +
					` | Δ(frame-stats)=${String(r.delta).padStart(7)}` +
					` | copyH=${r.copyH} visH=${r.visH} orb=${r.orbSize}@${r.orbBottom} ovf=${r.ovf}`
			);
		}
	}
	console.log(`\nelapsed ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
