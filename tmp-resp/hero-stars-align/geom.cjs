/* Precise geometry of the stats row: who is where, and why the rating column
   sits lower than the stat values. */
const { chromium } = require('playwright');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const rect = (el) => {
		const r = el.getBoundingClientRect();
		return { top: +r.top.toFixed(2), bottom: +r.bottom.toFixed(2), h: +r.height.toFixed(2) };
	};
	const stats = document.querySelector('.dg-home-hero__stats');
	const scs = getComputedStyle(stats);
	const kids = [...stats.children].map((el) => {
		const cs = getComputedStyle(el);
		return {
			cls: el.className.split(' ').slice(0, 2).join(' '),
			...rect(el),
			display: cs.display,
			alignSelf: cs.alignSelf,
			marginTop: cs.marginTop,
			paddingTop: cs.paddingTop,
			rowGap: cs.rowGap,
		};
	});
	const rating = document.querySelector('.dg-home-hero__stat--rating');
	return {
		stats: { ...rect(stats), display: scs.display, alignItems: scs.alignItems, gap: scs.gap, grid: scs.gridTemplateColumns },
		kids,
		ratingKids: [...rating.children].map((el) => ({ cls: el.className.split(' ').slice(0, 2).join(' '), ...rect(el), marginTop: getComputedStyle(el).marginTop })),
		values: [...document.querySelectorAll('.dg-home-hero__stat-value')].map((el) => ({ t: el.textContent.trim(), ...rect(el), lh: getComputedStyle(el).lineHeight, fs: getComputedStyle(el).fontSize })),
		labels: [...document.querySelectorAll('.dg-home-hero__stat-label')].map((el) => ({ t: el.textContent.trim().slice(0, 14), ...rect(el), lh: getComputedStyle(el).lineHeight, fs: getComputedStyle(el).fontSize })),
		starRow: { ...rect(document.querySelector('.dg-home-hero__stat--rating .dg-stars')), lh: getComputedStyle(document.querySelector('.dg-home-hero__stat--rating .dg-stars')).lineHeight },
		caption: { ...rect(document.querySelector('.dg-home-hero__stat-caption')), lh: getComputedStyle(document.querySelector('.dg-home-hero__stat-caption')).lineHeight, fs: getComputedStyle(document.querySelector('.dg-home-hero__stat-caption')).fontSize },
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const w of [1440, 1024]) {
		const p = await b.newPage({ viewport: { width: w, height: 900 } });
		await p.goto(`${BASE}/?dg_lang=en`, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await p.waitForSelector('.dg-home-hero__stats', { state: 'attached' });
		await p.evaluate(() => document.fonts.ready);
		const r = await p.evaluate(probe);
		console.log(`\n===== ${w}px =====`);
		console.log('stats:', JSON.stringify(r.stats));
		console.log('children:', JSON.stringify(r.kids, null, 1));
		console.log('rating children:', JSON.stringify(r.ratingKids));
		console.log('values:', JSON.stringify(r.values));
		console.log('labels:', JSON.stringify(r.labels));
		console.log('starRow:', JSON.stringify(r.starRow));
		console.log('caption:', JSON.stringify(r.caption));
		await p.close();
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
