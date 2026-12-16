/* Why does the hero grid collapse when the on-disk theme CSS is injected?
   Loads the live page, logs the grid/column state, then re-loads with the
   on-disk CSS swapped in and logs the same state again. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const THEME_CSS = ['style.css', 'assets/css/main.css', 'assets/css/home.css'];
const BASE = 'https://dragonglow.freehosting.dev';

async function state(p, tag) {
	const s = await p.evaluate(() => {
		const hero = document.querySelector('.dg-home-hero');
		const copy = document.querySelector('.dg-home-hero__copy');
		const visual = document.querySelector('.dg-home-hero__visual');
		const ch = getComputedStyle(hero);
		const cc = getComputedStyle(copy);
		const cv = visual ? getComputedStyle(visual) : null;
		const tw = [...document.querySelectorAll('style')].map((s) => s.textContent.length);
		return {
			heroDisplay: ch.display,
			gridCols: ch.gridTemplateColumns,
			gap: ch.columnGap,
			copyCols: cc.gridColumn,
			copyW: +copy.getBoundingClientRect().width.toFixed(1),
			visualCols: cv ? cv.gridColumn : null,
			visualW: visual ? +visual.getBoundingClientRect().width.toFixed(1) : null,
			styleTags: tw.length,
			twBytes: tw.reduce((a, b) => a + b, 0),
			hasTw: !!window.tailwind,
			lang: document.documentElement.lang,
			viewport: window.innerWidth,
		};
	});
	console.log(`  [${tag}]`, JSON.stringify(s));
	return s;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	for (const lang of ['en']) {
		for (const inject of [false, true]) {
			const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
			const p = await ctx.newPage();
			await p.route('**/*', (route) => {
				const u = route.request().url();
				const type = route.request().resourceType();
				if (type === 'image' || /analytics|gtag|facebook|doubleclick/.test(u)) return route.abort();
				if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return route.abort();
				return route.continue();
			});
			await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
			await p.evaluate(() => document.fonts.ready);
			await p.waitForTimeout(200);
			console.log(`\n=== ${lang.toUpperCase()} inject=${inject} ===`);
			await state(p, 'live');
			if (inject) {
				await p.evaluate(() => {
					document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
						if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
					});
				});
				await state(p, 'removed-links');
				for (const f of THEME_CSS) await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
				await p.waitForTimeout(150);
				await state(p, 'injected');
			}
			await ctx.close();
		}
	}
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
