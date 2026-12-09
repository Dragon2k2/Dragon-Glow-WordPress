const { chromium } = require('playwright');

// Compare the placeholder against the page's own body copy on all three
// consumers of the search bar. If FAQ / Help Center render body text at 400
// while Privacy renders it at 300, the placeholder only *looks* heavy on
// Privacy and the fix is page-local — not a token change for everyone.
const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: '#dg-faq-search', body: '.dg-faq-lead, .dg-faq-title, p' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: '#dg-hc-search', body: 'p' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: '#dg-privacy-search', body: '.dg-privacy-intro' },
];

const srgb = (c) => {
	c /= 255;
	return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const lum = ([r, g, b]) => 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b);
const ratio = (a, b) => {
	const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
	return +((l1 + 0.05) / (l2 + 0.05)).toFixed(2);
};
const parse = (s) => (s.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

	for (const p of PAGES) {
		await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
		const d = await page.evaluate(({ input, body }) => {
			const el = document.querySelector(input);
			const bp = document.querySelector(body);
			const ph = getComputedStyle(el, '::placeholder');
			const cs = getComputedStyle(el);
			const bar = el.closest('div').parentElement;
			const bg = getComputedStyle(el.closest('div')).backgroundColor;
			return {
				placeholderColor: ph.color,
				placeholderWeight: ph.fontWeight,
				placeholderSize: ph.fontSize,
				inputWeight: cs.fontWeight,
				inputSize: cs.fontSize,
				barBg: bg,
				bodyFontFamily: bp ? getComputedStyle(bp).fontFamily : null,
				bodyWeight: bp ? getComputedStyle(bp).fontWeight : null,
				bodySize: bp ? getComputedStyle(bp).fontSize : null,
				bodyColor: bp ? getComputedStyle(bp).color : null,
			};
		}, { input: p.input, body: p.body });

		// The bar background is translucent white over the page — flatten it
		// against the page background for an honest contrast number.
		const pageBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
		const phRGB = parse(d.placeholderColor);
		const pageRGB = parse(pageBg);
		d.contrastVsWhite = ratio(phRGB, [255, 255, 255]);
		d.contrastVsPage = ratio(phRGB, pageRGB);
		console.log(p.name.toUpperCase(), JSON.stringify(d, null, 2));
	}

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
