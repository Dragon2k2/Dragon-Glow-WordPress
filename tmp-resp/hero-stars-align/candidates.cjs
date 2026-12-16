/* Try candidate fixes live and measure which one actually puts the star row on
   the same line as the "72 Hrs" value, at every width, in both languages. */
const { chromium } = require('playwright');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const rect = (el) => {
		if (!el) return null;
		const r = el.getBoundingClientRect();
		return { top: +r.top.toFixed(2), bottom: +r.bottom.toFixed(2), h: +r.height.toFixed(2), cx: +((r.top + r.bottom) / 2).toFixed(2) };
	};
	const value = document.querySelector('.dg-home-hero__stat-value');
	const stars = document.querySelector('.dg-home-hero__stat--rating .dg-stars');
	const glyph = document.querySelector('.dg-home-hero__stat--rating .dg-stars .material-symbols-outlined');
	const rating = document.querySelector('.dg-home-hero__stat--rating');
	return {
		value: rect(value),
		stars: rect(stars),
		glyph: rect(glyph),
		rating: rect(rating),
		// baseline distance: how far the star row's top sits below the value's top
		delta: +(rect(stars).top - rect(value).top).toFixed(2),
		align: getComputedStyle(document.querySelector('.dg-home-hero__stats')).alignItems,
		overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
		statsH: rect(document.querySelector('.dg-home-hero__stats')).h,
	};
};

const CANDIDATES = {
	none: '',
	baseline: '.dg-home-hero .dg-home-hero__stats { align-items: baseline; }',
	'baseline+nowrap': '.dg-home-hero .dg-home-hero__stats { align-items: baseline; } .dg-home-hero__stat--rating { align-self: baseline; }',
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [name, css] of Object.entries(CANDIDATES)) {
		console.log(`\n########## ${name} ##########`);
		for (const [lang, w] of [['en', 1440], ['en', 1024], ['en', 390], ['de', 1440], ['de', 390]]) {
			const p = await b.newPage({ viewport: { width: w, height: 900 } });
			await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
			if (css) await p.addStyleTag({ content: css });
			await p.evaluate(() => document.fonts.ready);
			const r = await p.evaluate(probe);
			console.log(`  ${lang} ${String(w).padStart(4)}px  align=${r.align.padEnd(8)} Δtop(stars−value)=${String(r.delta).padStart(6)}  value=${JSON.stringify(r.value)}  stars=${JSON.stringify(r.stars)}  glyph=${JSON.stringify(r.glyph)}  overflow=${r.overflow}`);
			await p.close();
		}
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
