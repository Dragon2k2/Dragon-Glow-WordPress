/* Which element causes the 43px horizontal overflow in German at 1024px?
   (Pre-existing: measured before the typography cleanup too.) ~5s. */
const { chromium } = require('playwright');
const fs = require('fs');

const css = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/home.css', 'utf8');
const st = fs.readFileSync('wp-content/themes/dragon-glow/style.css', 'utf8');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
	const p = await ctx.newPage();
	await p.emulateMedia({ reducedMotion: 'reduce' });
	await p.route('**/*', (r) => {
		const u = r.request().url();
		if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: css });
		if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: st });
		if (/analytics|gtag|facebook/.test(u)) return r.abort();
		return r.continue();
	});
	await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=de&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__stats');
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(400);
	const out = await p.evaluate(() => {
		const W = document.documentElement.clientWidth;
		const hits = [];
		for (const el of document.querySelectorAll('body *')) {
			const r = el.getBoundingClientRect();
			if (r.width > 0 && r.right > W + 0.5) {
				const cs = getComputedStyle(el);
				if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') continue;
				hits.push({
					tag: el.tagName.toLowerCase(),
					cls: (el.className && el.className.toString().slice(0, 80)) || '',
					right: +r.right.toFixed(1),
					width: +r.width.toFixed(1),
					overflowX: cs.overflowX,
				});
			}
		}
		return { W, scrollW: document.documentElement.scrollWidth, hits: hits.slice(0, 14) };
	});
	console.log(JSON.stringify(out, null, 1));
	await browser.close();
})();
