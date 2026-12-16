/* Focused sweep at 320px: keep font-size 12px (the font-label-sm token) and see
   which (tracking, padding-inline) pairs fit. Prefer keeping tracking as close
   to the site's 0.1em as possible; only the German mobile label is affected. */
const { chromium } = require('playwright');
const BASE = 'https://dragonglow.freehosting.dev';

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await b.newContext({ viewport: { width: 320, height: 900 } });
	const p = await ctx.newPage();
	await p.goto(`${BASE}/?dg_lang=de`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
	await p.evaluate(() => document.fonts.ready);
	await p.addStyleTag({ content: '.dg-home-hero__cta-secondary [data-dg-loading-text]{white-space:nowrap}' });

	const rows = await p.evaluate(() => {
		const btn = document.querySelector('.dg-home-hero__cta-secondary');
		const text = btn.querySelector('[data-dg-loading-text]');
		const icon = btn.querySelector('[data-dg-loading-icon]');
		const out = [];
		for (const ls of ['0.1em', '0.08em', '0.06em', '0.04em', '0.02em', '0']) {
			for (const pad of [20, 16, 14, 12, 10, 8, 6]) {
				text.style.letterSpacing = ls;
				btn.style.paddingLeft = pad + 'px';
				btn.style.paddingRight = pad + 'px';
				const avail = btn.getBoundingClientRect().width - pad * 2;
				const need = text.scrollWidth + icon.getBoundingClientRect().width + parseFloat(getComputedStyle(btn).gap);
				out.push({ ls, pad, avail: +avail.toFixed(0), need: +need.toFixed(0), slack: +(avail - need).toFixed(0) });
			}
		}
		return out;
	});

	const ok = rows.filter((r) => r.slack >= 6);
	ok.sort((a, b) => parseFloat(b.ls) - parseFloat(a.ls) || b.pad - a.pad);
	console.log('fits (slack >= 6px), widest tracking first:');
	ok.forEach((r) => console.log(`  tracking ${r.ls.padEnd(6)} pad ${String(r.pad).padStart(2)}px → avail ${r.avail} need ${r.need} slack +${r.slack}`));
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
