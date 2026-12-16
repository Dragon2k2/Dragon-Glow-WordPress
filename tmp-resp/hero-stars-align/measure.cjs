/* Measure the vertical alignment of the rating row against the stat values. */
const { chromium } = require('playwright');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const box = (el) => {
		const r = el.getBoundingClientRect();
		return { top: +r.top.toFixed(2), bottom: +r.bottom.toFixed(2), h: +r.height.toFixed(2), cx: +(r.top + r.height / 2).toFixed(2) };
	};
	const stats = document.querySelector('.dg-home-hero__stats');
	const values = [...document.querySelectorAll('.dg-home-hero__stat-value')].map((el) => ({ t: el.textContent.trim(), ...box(el) }));
	const stars = document.querySelector('.dg-home-hero__stat--rating .dg-stars');
	const count = document.querySelector('.dg-home-hero__stat--rating .dg-stars__count');
	const caption = document.querySelector('.dg-home-hero__stat-caption');
	const rating = document.querySelector('.dg-home-hero__stat--rating');
	const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')].map((el) => ({ t: el.textContent.trim(), ...box(el) }));
	// ink rows of the star glyphs (material symbols render as text)
	const star = document.querySelector('.dg-home-hero__stat--rating .dg-stars .material-symbols-outlined');
	return {
		stats: box(stats),
		alignItems: getComputedStyle(stats).alignItems,
		values,
		stars: box(stars),
		starGlyph: box(star),
		count: box(count),
		caption: box(caption),
		ratingCol: box(rating),
		labels,
		ratingCS: {
			display: getComputedStyle(rating).display,
			justify: getComputedStyle(rating).justifyContent,
			lineHeight: getComputedStyle(stars).lineHeight,
			starFont: getComputedStyle(star).fontSize,
		},
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const lang of ['en', 'de']) {
		const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
		await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
		await p.evaluate(() => document.fonts.ready);
		const r = await p.evaluate(probe);
		console.log(`\n===== ${lang.toUpperCase()} 1440px =====`);
		console.log('stat row align-items:', r.alignItems);
		console.log('values:', JSON.stringify(r.values.map((v) => `${v.t} top=${v.top} bottom=${v.bottom} cx=${v.cx}`)));
		console.log('star glyph:', JSON.stringify(r.starGlyph));
		console.log('stars row :', JSON.stringify(r.stars));
		console.log('count     :', JSON.stringify(r.count));
		console.log('caption   :', JSON.stringify(r.caption));
		console.log('rating col:', JSON.stringify(r.ratingCol), JSON.stringify(r.ratingCS));
		console.log('labels    :', JSON.stringify(r.labels.map((v) => `${v.t.slice(0, 18)} top=${v.top} cx=${v.cx}`)));
		await p.close();
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
