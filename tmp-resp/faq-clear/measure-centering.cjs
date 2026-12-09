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
function contrast(a, b) {
	const l1 = lum(...a);
	const l2 = lum(...b);
	return +(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();
	await page.goto('https://dragonglow.freehosting.dev/faq/?dg_lang=en', {
		waitUntil: 'networkidle',
		timeout: 60000,
	});
	const theme = 'wp-content/themes/dragon-glow/';
	const tokens = fs.readFileSync(theme + 'style.css', 'utf8').match(/--faq-search-[^;]+;/g);
	await page.addStyleTag({
		content: ':root {' + tokens.join('\n') + '}\n' + fs.readFileSync(theme + 'assets/css/faq.css', 'utf8'),
	});

	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const input = page.locator('#dg-faq-search');
		await input.scrollIntoViewIfNeeded();
		await input.fill('glow');
		await page.waitForTimeout(300);
		await input.evaluate((el) => el.blur());
		await page.mouse.move(0, 0);
		await page.waitForTimeout(300);

		// Centring: glyph ink box vs chip box.
		const geo = await page.locator('#dg-faq-search-clear').evaluate((el) => {
			const r = el.getBoundingClientRect();
			const icon = el.querySelector('.material-symbols-outlined');
			const ir = icon.getBoundingClientRect();
			// actual glyph ink box via Range (text node bounds)
			const range = document.createRange();
			range.selectNodeContents(icon);
			const tr = range.getBoundingClientRect();
			return {
				hit: { w: +r.width.toFixed(2), h: +r.height.toFixed(2) },
				iconBox: {
					w: +ir.width.toFixed(2),
					h: +ir.height.toFixed(2),
					dx: +(ir.x + ir.width / 2 - (r.x + r.width / 2)).toFixed(2),
					dy: +(ir.y + ir.height / 2 - (r.y + r.height / 2)).toFixed(2),
				},
				glyphInk: {
					w: +tr.width.toFixed(2),
					h: +tr.height.toFixed(2),
					dx: +(tr.x + tr.width / 2 - (r.x + r.width / 2)).toFixed(2),
					dy: +(tr.y + tr.height / 2 - (r.y + r.height / 2)).toFixed(2),
				},
			};
		});

		// Contrast: icon ink colour vs chip background, measured from real pixels.
		const box = await page.locator('#dg-faq-search-clear').boundingBox();
		const buf = await page.screenshot({
			clip: { x: box.x, y: box.y, width: box.width, height: box.height },
			scale: 'device',
		});
		const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
		const px = [];
		for (let y = 0; y < info.height; y++) {
			for (let x = 0; x < info.width; x++) {
				const i = (y * info.width + x) * info.channels;
				px.push([data[i], data[i + 1], data[i + 2]]);
			}
		}
		const sorted = px.slice().sort((a, b) => lum(...a) - lum(...b));
		const darkest = sorted[Math.floor(sorted.length * 0.02)]; // icon ink
		const lightest = sorted[Math.floor(sorted.length * 0.98)]; // chip surface
		console.log(
			width,
			'geometry',
			JSON.stringify(geo),
			'| pixel contrast icon/chip:',
			contrast(darkest, lightest),
			'darkest',
			darkest.join(','),
			'lightest',
			lightest.join(',')
		);
	}

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
