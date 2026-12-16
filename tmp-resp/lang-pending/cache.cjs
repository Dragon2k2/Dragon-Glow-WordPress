/* Is the EN page HTML stale (page cache) or is the template really conditional? */
const { chromium } = require('playwright');
const BASE = 'https://dragonglow.freehosting.dev';

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const p = await b.newPage();
	for (const q of ['?dg_lang=en', '?dg_lang=de', `?dg_lang=en&cb=${Date.now()}`, `?dg_lang=de&cb=${Date.now()}`]) {
		await p.goto(BASE + '/' + q, { waitUntil: 'domcontentloaded', timeout: 90000 });
		const h = await p.evaluate(async (u) => (await fetch(u, { cache: 'no-store' })).text(), BASE + '/' + q);
		const ticks = (h.match(/dg-language__check/g) || []).length;
		const ver = (h.match(/header-nav\.css\?ver=([\d.]+)/) || [])[1];
		const optTags = (h.match(/<a class="dg-language__option"[^>]*>/g) || []).map((s) => (s.includes('aria-current') ? 'cur' : '--'));
		console.log(`${q.padEnd(28)} ticks=${ticks} ver=${ver} options=${JSON.stringify(optTags)}`);
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
