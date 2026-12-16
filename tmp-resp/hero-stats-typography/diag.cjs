/* Narrow down the single hero element crossing the viewport at 1280px, and
   check whether the 15px figure is just the classic scrollbar (clientWidth
   shrinking), not real overflow. Also: is the wrap of the DE labels at 1024px
   acceptable (3 lines) or does it push the stats row taller than before? */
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
		const ctx = await browser.newContext({ viewport: { width: w, height: 1400 } });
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
			const de = document.documentElement;
			const body = document.body;
			const W = de.clientWidth;
			const heroHits = [];
			for (const el of document.querySelectorAll('.dg-home-hero *')) {
				const r = el.getBoundingClientRect();
				const cs = getComputedStyle(el);
				if (r.width < 2 || r.right <= W + 0.5) continue;
				if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') continue;
				heroHits.push({ cls: String(el.className || el.tagName).slice(0, 46), right: +r.right.toFixed(1), w: +r.width.toFixed(1), pos: cs.position });
			}
			const stats = document.querySelector('.dg-home-hero__stats');
			const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
			const boxOf = (el) => {
				const r = document.createRange();
				r.selectNodeContents(el);
				return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1).map((x) => ({ w: +x.width.toFixed(1), lines: 1 }));
			};
			return {
				clientW: W,
				scrollW: de.scrollWidth,
				innerW: window.innerWidth,
				docH: de.scrollHeight,
				realOvf: de.scrollWidth - W,
				heroHits,
				statCols: getComputedStyle(stats).gridTemplateColumns,
				statsW: +stats.getBoundingClientRect().width.toFixed(1),
				labelWidths: labels.map((l) => +l.getBoundingClientRect().width.toFixed(1)),
				labelText: labels.map((l) => l.textContent.trim()),
				overflowWrap: getComputedStyle(labels[0]).overflowWrap,
				hyphens: getComputedStyle(labels[0]).hyphens,
				wordBreak: getComputedStyle(labels[0]).wordBreak,
			};
		});
		console.log(`\n${lang} ${w}px`, JSON.stringify(out, null, 1));
		await ctx.close();
	}
	await browser.close();
})();
