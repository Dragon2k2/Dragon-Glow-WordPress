/* Verify: German mobile label is one line at every phone width, English and
   tablet/desktop are byte-identical to before. */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const T = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev';

const probe = () => {
	const btn = document.querySelector('.dg-home-hero__cta-secondary');
	if (!btn) return { error: 'no cta' };
	const text = btn.querySelector('[data-dg-loading-text]');
	const ts = getComputedStyle(text);
	const r = document.createRange();
	r.selectNodeContents(text);
	const lines = new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
	const b = btn.getBoundingClientRect();
	return {
		lines,
		btnW: +b.width.toFixed(2),
		btnH: +b.height.toFixed(2),
		tracking: ts.letterSpacing,
		padInline: getComputedStyle(btn).paddingLeft,
		whiteSpace: ts.whiteSpace,
		overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
		iconW: +btn.querySelector('[data-dg-loading-icon]').getBoundingClientRect().width.toFixed(2),
	};
};

async function withLocalCss(b, lang, w, dev, useLocal) {
	const ctx = await b.newContext(dev ? { ...devices[dev] } : { viewport: { width: w, height: 900 } });
	const p = await ctx.newPage();
	await p.goto(`${BASE}/?dg_lang=${lang}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__cta-secondary', { state: 'attached' });
	if (useLocal) {
		await p.evaluate(() => document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/home)\.css/.test(l.href)) l.remove();
		}));
		for (const f of ['style.css', 'assets/css/home.css']) {
			await p.addStyleTag({ content: fs.readFileSync(path.join(T, f), 'utf8') });
		}
	}
	await p.evaluate(() => document.fonts.ready);
	const r = await p.evaluate(probe);
	await ctx.close();
	return r;
}

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	let fail = 0;
	const ok = (c, m, x) => { if (!c) fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${m}  (${x})`); };

	console.log('=== German, mobile (new CSS) — must be 1 line ===');
	for (const w of [320, 340, 360, 375, 390, 414, 480, 600, 639]) {
		const r = await withLocalCss(b, 'de', w, null, true);
		console.log(`  ${String(w).padStart(3)}px lines=${r.lines} btn=${r.btnW}x${r.btnH} tracking=${r.tracking} pad=${r.padInline} ws=${r.whiteSpace} overflow=${r.overflow}`);
		ok(r.lines === 1, `[de ${w}px] label on one line`, r.lines);
		ok(!r.overflow, `[de ${w}px] no horizontal overflow`, r.overflow);
	}

	console.log('\n=== German, tablet/desktop (must be unchanged) ===');
	for (const w of [768, 900, 1024, 1280, 1440]) {
		const r = await withLocalCss(b, 'de', w, null, true);
		console.log(`  ${String(w).padStart(4)}px lines=${r.lines} btn=${r.btnW}x${r.btnH} tracking=${r.tracking} pad=${r.padInline} ws=${r.whiteSpace}`);
		ok(r.lines === 1 && r.tracking === '0.6px' && r.padInline === '20px', `[de ${w}px] tablet/desktop untouched`, `tracking ${r.tracking} pad ${r.padInline}`);
	}

	console.log('\n=== English, mobile (must be unchanged) ===');
	for (const w of [320, 390, 639]) {
		const r = await withLocalCss(b, 'en', w, null, true);
		console.log(`  ${String(w).padStart(3)}px lines=${r.lines} btn=${r.btnW}x${r.btnH} tracking=${r.tracking} pad=${r.padInline} ws=${r.whiteSpace}`);
		ok(r.lines === 1 && r.tracking === '0.6px' && r.padInline === '20px' && r.whiteSpace === 'normal',
			`[en ${w}px] English untouched`, `${r.tracking}/${r.padInline}/${r.whiteSpace}`);
	}

	console.log(fail === 0 ? '\nALL PASS' : `\n${fail} FAILED`);
	await b.close();
	process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
