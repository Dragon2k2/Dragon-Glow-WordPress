const { chromium } = require('playwright');
const fs = require('node:fs');
const sharp = require('sharp');

function lum(r, g, b) {
	const f = (c) => {
		const s = c / 255;
		return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
	};
	return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const contrast = (a, b) => {
	const l1 = lum(...a), l2 = lum(...b);
	return +(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
};

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	// DPR 3 so glyph strokes land on real ink pixels instead of antialias ramps.
	const page = await browser.newPage({ deviceScaleFactor: 3 });
	await page.goto('https://dragonglow.freehosting.dev/faq/?dg_lang=en', {
		waitUntil: 'networkidle',
		timeout: 60000,
	});
	const theme = 'wp-content/themes/dragon-glow/';
	const tokens = fs.readFileSync(theme + 'style.css', 'utf8').match(/--faq-search-[^;]+;/g);
	await page.addStyleTag({
		content: ':root {' + tokens.join('\n') + '}\n' + fs.readFileSync(theme + 'assets/css/faq.css', 'utf8'),
	});

	const rows = [];
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const input = page.locator('#dg-faq-search');
		await input.scrollIntoViewIfNeeded();
		await input.fill('glow');
		await page.waitForTimeout(300);
		await input.evaluate((el) => el.blur());
		await page.mouse.move(0, 0);
		await page.waitForTimeout(300);

		async function sample() {
			const buf = await page.locator('#dg-faq-search-clear').screenshot();
			const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
			// Crop to the 32px chip in the middle of the 44px hit area (DPR 3 => 96px, offset 18px).
			const off = Math.round((44 - 32) / 2 * 3);
			const size = 32 * 3;
			const px = [];
			for (let y = off; y < off + size; y++) {
				for (let x = off; x < off + size; x++) {
					const i = (y * info.width + x) * info.channels;
					px.push([data[i], data[i + 1], data[i + 2]]);
				}
			}
			const sorted = px.slice().sort((a, b) => lum(...a) - lum(...b));
			// Chip surface = brightest 5% (corners are outside the circle, still chip bg colour region).
			const surface = sorted[Math.floor(sorted.length * 0.95)];
			// Glyph ink = darkest 1% (real stroke pixels at DPR 3).
			const ink = sorted[Math.floor(sorted.length * 0.01)];
			return { surface, ink, ratio: contrast(ink, surface) };
		}

		const rest = await sample();
		await page.locator('#dg-faq-search-clear').hover();
		await page.waitForTimeout(350);
		const hov = await sample();
		await page.mouse.move(0, 0);

		rows.push({ width, rest, hov });
		console.log(
			width,
			'| rest ink', rest.ink.join(','), 'surface', rest.surface.join(','), '=>', rest.ratio,
			'| hover ink', hov.ink.join(','), '=>', hov.ratio
		);
	}

	const minRest = Math.min(...rows.map((r) => r.rest.ratio));
	const minHover = Math.min(...rows.map((r) => r.hov.ratio));
	console.log('\nSUMMARY rest', minRest, '| hover', minHover);
	console.log('WCAG 1.4.11 non-text contrast >= 3:1 ->', minRest >= 3 && minHover >= 3 ? 'PASS' : 'FAIL');

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
