/* Diagnose horizontal overflow at DE laptop width: which elements stick out. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const THEME_CSS = ['style.css', 'assets/css/main.css', 'assets/css/home.css'];
const BASE = 'https://dragonglow.freehosting.dev';

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await browser.newContext({ viewport: { width: 1024, height: 1000 }, deviceScaleFactor: 1 });
	const p = await ctx.newPage();
	await p.route('**/*', (route) => {
		const u = route.request().url();
		if (route.request().resourceType() === 'image' || /analytics|gtag/.test(u)) return route.abort();
		if (/fonts\.(googleapis|gstatic)/.test(u) && !/playfair|montserrat|jakarta|bodoni/i.test(u)) return route.abort();
		return route.continue();
	});
	await p.goto(`${BASE}/?dg_lang=de`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
	await p.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of THEME_CSS) await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(200);

	const out = await p.evaluate(() => {
		const cw = document.documentElement.clientWidth;
		const copy = document.querySelector('.dg-home-hero > div');
		const wrap = document.querySelector('.dg-home-hero .flex.flex-wrap.items-center.gap-4.pt-2.w-full');
		const heroGrid = document.querySelector('.dg-home-hero');
		const offenders = [];
		document.querySelectorAll('body *').forEach((el) => {
			const r = el.getBoundingClientRect();
			if (r.width > 0 && r.right > cw + 1) {
				offenders.push({
					tag: el.tagName.toLowerCase(),
					cls: (el.className || '').toString().slice(0, 70),
					right: +r.right.toFixed(1),
					w: +r.width.toFixed(1),
				});
			}
		});
		const rect = (el) => (el ? { w: +el.getBoundingClientRect().width.toFixed(1), left: +el.getBoundingClientRect().left.toFixed(1) } : null);
		return {
			clientWidth: cw,
			scrollWidth: document.documentElement.scrollWidth,
			heroGrid: { ...rect(heroGrid), cols: getComputedStyle(heroGrid).gridTemplateColumns },
			copy: rect(copy),
			wrap: rect(wrap),
			offenders: offenders.slice(0, 12),
			offenderCount: offenders.length,
		};
	});
	console.log(JSON.stringify(out, null, 2));
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exit(1);
});
