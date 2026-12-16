/* Noise check: load the SAME variant twice and compare. If the residual on the
   non-laptop widths is the same order (≈4px), it is font-metric variance between
   loads, not a layout change. Also proves the DE 1100px line-count split. */
const { chromium } = require('playwright');
const fs = require('fs');

const TREE = 'wp-content/themes/dragon-glow';
const home = fs.readFileSync(`${TREE}/assets/css/home.css`, 'utf8');
const style = fs.readFileSync(`${TREE}/style.css`, 'utf8');

const probe = () =>
	(function () {
		const f = (v) => +(+v).toFixed(2);
		const rectsOf = (el) => {
			const r = document.createRange();
			r.selectNodeContents(el);
			return [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1);
		};
		const frame = document.querySelector('.dg-home-hero__product-frame');
		const labels = [...document.querySelectorAll('.dg-home-hero__stat-label')];
		const feet = labels.map((l) => rectsOf(l).pop().bottom);
		const fr = frame.getBoundingClientRect();
		return {
			fw: f(fr.width),
			fh: f(fr.height),
			ft: f(fr.top),
			labelLines: labels.map((l) => rectsOf(l).length),
			labelFeet: feet.map(f),
			labelHeights: labels.map((l) => f(l.getBoundingClientRect().height)),
			fontUsed: getComputedStyle(labels[0]).fontFamily.slice(0, 40),
			fontsReady: document.fonts.status,
		};
	})();

async function measure(browser, lang, w) {
	const ctx = await browser.newContext({ viewport: { width: w, height: 1200 } });
	const p = await ctx.newPage();
	await p.emulateMedia({ reducedMotion: 'reduce' });
	await p.route('**/*', (r) => {
		const u = r.request().url();
		if (/assets\/css\/home\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: home });
		if (/themes\/dragon-glow\/style\.css/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: style });
		if (/analytics|gtag|facebook/.test(u)) return r.abort();
		if (r.request().resourceType() === 'image') return r.abort();
		return r.continue();
	});
	await p.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}&cb=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForSelector('.dg-home-hero__product-frame');
	await p.evaluate(() => document.fonts.ready);
	await p.waitForTimeout(400);
	const r = await p.evaluate(probe);
	await ctx.close();
	return r;
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	for (const [lang, w] of [
		['de', 768],
		['de', 1100],
		['en', 1023],
		['en', 390],
	]) {
		const a = await measure(browser, lang, w);
		const b = await measure(browser, lang, w);
		const sameGeo = a.fw === b.fw && a.fh === b.fh && a.ft === b.ft;
		const feetDelta = a.labelFeet.map((x, i) => +(x - b.labelFeet[i]).toFixed(2));
		console.log(
			`${lang} ${String(w).padStart(5)}px  geometryStable=${sameGeo}  frame=${a.fw}×${a.fh}  lines=${JSON.stringify(a.labelLines)}` +
				`  feet=${JSON.stringify(a.labelFeet)} vs ${JSON.stringify(b.labelFeet)}  Δfeet=${JSON.stringify(feetDelta)}`,
		);
	}
	await browser.close();
})();
