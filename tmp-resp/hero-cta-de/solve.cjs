/* Find the smallest intervention that keeps the German label on ONE line at
   320px without shrinking it more than necessary.
   Sweeps letter-spacing x padding-inline and reports the resulting slack. */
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
		for (const fs of [12, 11.5, 11]) {
			for (const ls of ['0.1em', '0.06em', '0.04em', '0.02em']) {
				for (const pad of [20, 16, 12]) {
					btn.style.fontSize = fs + 'px';
					text.style.fontSize = fs + 'px';
					text.style.letterSpacing = ls;
					btn.style.paddingLeft = pad + 'px';
					btn.style.paddingRight = pad + 'px';
					const avail = btn.getBoundingClientRect().width - pad * 2;
					const need = text.scrollWidth + icon.getBoundingClientRect().width + parseFloat(getComputedStyle(btn).gap);
					out.push({ fs, ls, pad, avail: +avail.toFixed(1), need: +need.toFixed(1), slack: +(avail - need).toFixed(1), textW: +text.scrollWidth.toFixed(1) });
				}
			}
		}
		btn.style.fontSize = '';
		text.style.fontSize = '';
		text.style.letterSpacing = '';
		btn.style.paddingLeft = '';
		btn.style.paddingRight = '';
		return out;
	});

	const fit = rows.filter((r) => r.slack >= 0).sort((a, b) => b.fs - a.fs || b.slack - a.slack);
	console.log('label natural width @12px/0.1em:', rows.find((r) => r.fs === 12 && r.ls === '0.1em' && r.pad === 20)?.textW);
	console.log('\nFitting combos, largest font first:');
	fit.slice(0, 14).forEach((r) => console.log(`  fs=${r.fs} ls=${r.ls} pad=${r.pad} → avail=${r.avail} need=${r.need} slack=+${r.slack}`));
	console.log('\nBest (largest fs with slack >= 4px):');
	const best = fit.find((r) => r.slack >= 4);
	console.log(' ', JSON.stringify(best));
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
