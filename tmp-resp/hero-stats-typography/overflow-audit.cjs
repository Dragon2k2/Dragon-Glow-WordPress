/* Is the horizontal overflow at 1024px (DE) / 1280px (EN+DE) caused by the
   hero proof stats? List the widest offenders whose box crosses the viewport. */
const { chromium } = require('playwright');
const fs = require('fs');

const home = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/home.css', 'utf8');
const style = fs.readFileSync('wp-content/themes/dragon-glow/style.css', 'utf8');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [lang, w] of [
		['en', 1280],
		['de', 1024],
	]) {
		const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
		const p = await ctx.newPage();
		await p.emulateMedia({ reducedMotion: 'reduce' });
		await p.route('**/*', (r) => {
			const u = r.request().url();
			if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: home });
			if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: style });
			if (/analytics|gtag|facebook/.test(u)) return r.abort();
			if (r.request().resourceType() === 'image') return r.abort();
			return r.continue();
		});
		await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__stats');
		await p.evaluate(() => document.fonts.ready);
		await p.waitForTimeout(320);
		const out = await p.evaluate(() => {
			const W = document.documentElement.clientWidth;
			const hits = [];
			for (const el of document.querySelectorAll('body *')) {
				const r = el.getBoundingClientRect();
				const cs = getComputedStyle(el);
				if (r.width < 2 || r.right <= W + 0.5) continue;
				if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') continue;
				const insideHero = !!el.closest('.dg-home-hero');
				hits.push({ hero: insideHero, tag: el.tagName.toLowerCase(), cls: String(el.className || '').slice(0, 60), right: +r.right.toFixed(1) });
			}
			hits.sort((a, b) => b.right - a.right);
			return { W, scrollW: document.documentElement.scrollWidth, total: hits.length, heroHits: hits.filter((h) => h.hero).length, top: hits.slice(0, 4) };
		});
		console.log(`\n${lang} ${w}px`, JSON.stringify(out, null, 1));
		await ctx.close();
	}
	await browser.close();
})();
