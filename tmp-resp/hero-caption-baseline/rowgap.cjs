/* Focused probe: does converting the stats row to grid pull Tailwind's
   `gap-*` into a ROW gap (it was column-only while the row was flex)? */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';
const MODE = process.argv[2] || 'before';
const PROTOTYPE = MODE === 'after' ? fs.readFileSync(path.join(__dirname, 'prototype.css'), 'utf8') : '';

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [lang, w] of [['en', 1440], ['en', 640], ['de', 390]]) {
		const ctx = await b.newContext({ viewport: { width: w, height: 1000 } });
		const p = await ctx.newPage();
		await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
		await p.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|home))\.css/.test(l.href)) l.remove();
		}));
		for (const f of ['style.css', 'assets/css/main.css', 'assets/css/home.css']) {
			await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
		}
		if (PROTOTYPE) await p.addStyleTag({ content: PROTOTYPE });
		await p.evaluate(() => document.fonts.ready);
		await p.waitForTimeout(150);
		const out = await p.evaluate(() => {
			const stats = document.querySelector('.dg-home-hero__stats');
			const cs = getComputedStyle(stats);
			const v = document.querySelector('.dg-home-hero__stat-value');
			const l = document.querySelector('.dg-home-hero__stat-label');
			const c = document.querySelector('.dg-home-hero__stat-caption');
			const st = document.querySelector('.dg-home-hero__stat--rating .dg-stars');
			const r = (e) => { const x = e.getBoundingClientRect(); return `${Math.round(x.top)}..${Math.round(x.bottom)}`; };
			return {
				display: cs.display, gap: cs.gap, rowGap: cs.rowGap, colGap: cs.columnGap,
				value: r(v), label: r(l), stars: r(st), caption: r(c),
				valueToLabel: +(l.getBoundingClientRect().top - v.getBoundingClientRect().top).toFixed(2),
				starsToCaption: +(c.getBoundingClientRect().top - st.getBoundingClientRect().top).toFixed(2),
				statsH: +stats.getBoundingClientRect().height.toFixed(2),
			};
		});
		console.log(`${lang}/${w}: ${JSON.stringify(out)}`);
		await ctx.close();
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
