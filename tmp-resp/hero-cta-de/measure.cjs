/* How much room does the German label need, and what does it get?
   Measure the real hero CTA at phone widths. */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const btn = document.querySelector('.dg-home-hero__cta-secondary');
	if (!btn) return { error: 'no cta' };
	const text = btn.querySelector('[data-dg-loading-text]');
	const icon = btn.querySelector('[data-dg-loading-icon]');
	const cs = getComputedStyle(btn);
	const ts = getComputedStyle(text);
	// natural single-line width of the label
	const r = document.createRange();
	r.selectNodeContents(text);
	const rects = [...r.getClientRects()];
	const lines = new Set(rects.map((x) => Math.round(x.top))).size;
	const cw = btn.getBoundingClientRect().width;
	const inner = cw - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
	return {
		btnW: +cw.toFixed(2),
		inner: +inner.toFixed(2),
		iconW: +icon.getBoundingClientRect().width.toFixed(2),
		gap: cs.gap,
		textBoxW: +text.getBoundingClientRect().width.toFixed(2),
		textBoxH: +text.getBoundingClientRect().height.toFixed(2),
		lines,
		font: `${ts.fontSize}/${ts.letterSpacing}/${ts.fontFamily.split(',')[0]}`,
		scrollW: text.scrollWidth,
		label: text.textContent.trim(),
		htmlLang: document.documentElement.lang,
	};
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	for (const lang of ['de', 'en']) {
		for (const w of [320, 360, 390, 639, 768]) {
			const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 });
			const p = await ctx.newPage();
			await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
			await p.evaluate(() => document.fonts.ready);
			const r = await p.evaluate(probe);
			console.log(`${lang} ${String(w).padStart(4)}px  btnW=${r.btnW} inner=${r.inner} icon=${r.iconW} gap=${r.gap} text=${r.textBoxW}x${r.textBoxH} lines=${r.lines} font=${r.font}  "${r.label}"`);
			await ctx.close();
		}
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
