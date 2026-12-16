/* One screenshot of the hero proof-stats row at the laptop tier (1100px),
   with the on-disk CSS served in place of the remote copies, so the shot
   matches the edited files rather than the cached remote asset. ~5s. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = 'wp-content/themes/dragon-glow';
const LOCAL = {
	'home.css': fs.readFileSync(path.join(ROOT, 'assets/css/home.css'), 'utf8'),
	'style.css': fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8'),
};

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [lang, w] of [
		['en', 1100],
		['de', 1100],
	]) {
		const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 });
		const p = await ctx.newPage();
		await p.emulateMedia({ reducedMotion: 'reduce' });
		await p.route('**/*', (r) => {
			const u = r.request().url();
			if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: LOCAL['home.css'] });
			if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: LOCAL['style.css'] });
			if (/analytics|gtag|facebook/.test(u)) return r.abort();
			if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni|material/i.test(u)) return r.abort();
			return r.continue();
		});
		await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__stats');
		await p.evaluate(() => document.fonts.ready);
		await p.waitForTimeout(400);
		const box = await p.locator('.dg-home-hero__stats').boundingBox();
		await p.screenshot({
			path: `tmp-resp/hero-stats-typography/stats-${lang}-${w}.png`,
			clip: { x: box.x - 24, y: box.y - 24, width: box.width + 48, height: box.height + 48 },
		});
		console.log(lang, w, JSON.stringify(box));
		await ctx.close();
	}
	await browser.close();
})();
