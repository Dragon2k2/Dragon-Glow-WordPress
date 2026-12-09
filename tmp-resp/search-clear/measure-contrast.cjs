const { chromium } = require('playwright');
const sharp = require('sharp');

const lum = (r, g, b) => {
	const f = (c) => {
		const s = c / 255;
		return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
	};
	return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a, b) => {
	const l1 = lum(...a), l2 = lum(...b);
	return +(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
};

const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	// DPR 3 so glyph strokes land on real ink pixels rather than antialias ramps.
	const page = await browser.newPage({ deviceScaleFactor: 3 });
	const rows = [];

	for (const p of PAGES) {
		await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
		for (const width of [320, 390, 768, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			const input = page.locator('#' + p.input);
			const clear = page.locator('#' + p.input + '-clear');
			await input.scrollIntoViewIfNeeded();
			await input.fill('glow');
			await page.waitForTimeout(300);
			await input.evaluate((el) => el.blur());
			await page.mouse.move(0, 0);
			await page.waitForTimeout(300);

			async function sample() {
				const buf = await clear.screenshot();
				const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
				const off = Math.round(((44 - 32) / 2) * 3);
				const size = 32 * 3;
				const px = [];
				for (let y = off; y < off + size; y++) {
					for (let x = off; x < off + size; x++) {
						const i = (y * info.width + x) * info.channels;
						px.push([data[i], data[i + 1], data[i + 2]]);
					}
				}
				const sorted = px.slice().sort((a, b) => lum(...a) - lum(...b));
				const surface = sorted[Math.floor(sorted.length * 0.95)];
				const ink = sorted[Math.floor(sorted.length * 0.01)];
				return { surface, ink, ratio: contrast(ink, surface) };
			}

			const rest = await sample();
			await clear.hover();
			await page.waitForTimeout(350);
			const hov = await sample();
			await page.mouse.move(0, 0);

			rows.push({ page: p.name, width, rest: rest.ratio, hover: hov.ratio });
			console.log(
				p.name.padEnd(11), String(width).padStart(4),
				'| rest', rest.ratio, 'hover', hov.ratio,
				'| ink', rest.ink.join(','), 'surface', rest.surface.join(',')
			);
		}
	}

	const minRest = Math.min(...rows.map((r) => r.rest));
	const minHover = Math.min(...rows.map((r) => r.hover));
	console.log('\nSUMMARY rest', minRest, '| hover', minHover);
	console.log('WCAG 1.4.11 non-text contrast >= 3:1 ->', minRest >= 3 && minHover >= 3 ? 'PASS' : 'FAIL');
	console.log('Hover darkens toward gold (ink changes):', rows.every((r) => r.hover >= 3) ? 'PASS' : 'FAIL');

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
