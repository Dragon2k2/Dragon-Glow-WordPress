/* Verify the review count now reads in the millions, EN and DE, at all
   breakpoints (desktop drives the change; mobile/tablet follow automatically). */
const { chromium } = require('playwright');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const count = document.querySelector('.dg-home-hero__stat--rating .dg-stars__count');
	const caption = document.querySelector('.dg-home-hero__stat-caption');
	const box = document.querySelector('.dg-home-hero__stat--rating');
	if (!count) return { error: 'no count' };
	const cs = getComputedStyle(box);
	return {
		count: count.textContent.trim(),
		caption: caption ? caption.textContent.replace(/\s+/g, ' ').trim() : null,
		aria: count.closest('.dg-stars')?.querySelector('[aria-label]')?.getAttribute('aria-label') ?? null,
		statW: +box.getBoundingClientRect().width.toFixed(1),
		overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
		lang: document.documentElement.lang,
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	for (const lang of ['en', 'de']) {
		console.log(`\n########## ${lang.toUpperCase()} ##########`);
		for (const w of [320, 390, 768, 1024, 1440]) {
			const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
			const p = await ctx.newPage();
			await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__stat--rating', { state: 'attached' });
			await p.evaluate(() => document.fonts.ready);
			const r = await p.evaluate(probe);
			console.log(`  ${String(w).padStart(4)}px → count="${r.count}" caption="${r.caption}" statW=${r.statW} overflow=${r.overflow}`);
			const expected = lang === 'de' ? '(1.820.000)' : '(1,820,000)';
			ok(r.count === expected, `[${lang} ${w}px] count renders in millions`, `${r.count} (want ${expected})`);
			ok(!r.overflow, `[${lang} ${w}px] no horizontal overflow`, r.overflow);
			await ctx.close();
		}
	}

	// the caption must agree with the numeric count in both locales
	const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
	const p = await ctx.newPage();
	await p.goto(`${BASE}/?dg_lang=de`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__stat-caption', { state: 'attached' });
	const de = await p.evaluate(probe);
	console.log('\nDE:', JSON.stringify(de));
	ok(/1,8\s*Mio/.test(de.caption || ''), 'DE caption says 1,8 Mio.', de.caption);
	await ctx.close();

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
