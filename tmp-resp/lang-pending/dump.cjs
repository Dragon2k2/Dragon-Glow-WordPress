/* Dump the exact panel markup + response headers for each language URL,
   to tell a stale-cache page apart from a conditional template. */
const { chromium } = require('playwright');
const BASE = 'https://dragonglow.freehosting.dev';

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const p = await b.newPage();
	for (const q of ['?dg_lang=en', '?dg_lang=de', '']) {
		const res = await p.goto(BASE + '/' + q, { waitUntil: 'domcontentloaded', timeout: 90000 });
		const hdrs = res ? await res.allHeaders() : {};
		const finalUrl = p.url();
		const panel = await p.evaluate(() => {
			const n = document.querySelector('.dg-language__panel');
			return n ? n.innerHTML.replace(/\s+/g, ' ').trim() : 'NO PANEL';
		});
		console.log(`\n=== req "${q || '(none)'}" → ${finalUrl}`);
		console.log('  cache headers:', JSON.stringify({
			'x-cache': hdrs['x-cache'], age: hdrs['age'], 'cache-control': hdrs['cache-control'],
			'last-modified': hdrs['last-modified'], 'cf-cache-status': hdrs['cf-cache-status'],
			server: hdrs['server'], vary: hdrs['vary'],
		}));
		console.log('  panel:', panel.slice(0, 700));
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
