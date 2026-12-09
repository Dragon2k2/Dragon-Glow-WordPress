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

	const results = [];
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		const input = page.locator('#dg-faq-search');
		await input.scrollIntoViewIfNeeded();
		await input.fill('glow');
		await page.waitForTimeout(300);
		await input.evaluate((el) => el.blur());
		await page.mouse.move(0, 0);
		await page.waitForTimeout(300);

		// locator.screenshot() handles scroll offsets correctly.
		const buf = await page.locator('#dg-faq-search-clear').screenshot();
		const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
		const px = [];
		for (let y = 0; y < info.height; y++) {
			for (let x = 0; x < info.width; x++) {
				const i = (y * info.width + x) * info.channels;
				px.push([data[i], data[i + 1], data[i + 2]]);
			}
		}
		const sorted = px.slice().sort((a, b) => lum(...a) - lum(...b));
		// Icon ink = darkest 2%; chip surface = brightest 2% inside the 32px chip only.
		const darkest = sorted[Math.floor(sorted.length * 0.02)];
		const lightest = sorted[Math.floor(sorted.length * 0.98)];
		const ratio = contrast(darkest, lightest);

		const hoverBuf = await (async () => {
			await page.locator('#dg-faq-search-clear').hover();
			await page.waitForTimeout(350);
			return page.locator('#dg-faq-search-clear').screenshot();
		})();
		const h = await sharp(hoverBuf).raw().toBuffer({ resolveWithObject: true });
		const hpx = [];
		for (let y = 0; y < h.info.height; y++) {
			for (let x = 0; x < h.info.width; x++) {
				const i = (y * h.info.width + x) * h.info.channels;
				hpx.push([h.data[i], h.data[i + 1], h.data[i + 2]]);
			}
		}
		const hs = hpx.slice().sort((a, b) => lum(...a) - lum(...b));
		const hRatio = contrast(hs[Math.floor(hs.length * 0.02)], hs[Math.floor(hs.length * 0.98)]);

		const geo = await page.locator('#dg-faq-search-clear').evaluate((el) => {
			const r = el.getBoundingClientRect();
			const range = document.createRange();
			range.selectNodeContents(el.querySelector('.material-symbols-outlined'));
			const tr = range.getBoundingClientRect();
			return {
				hit: [+r.width.toFixed(2), +r.height.toFixed(2)],
				inkBox: [+tr.width.toFixed(2), +tr.height.toFixed(2)],
				inkOffset: [
					+(tr.x + tr.width / 2 - (r.x + r.width / 2)).toFixed(2),
					+(tr.y + tr.height / 2 - (r.y + r.height / 2)).toFixed(2),
				],
			};
		});

		results.push({ width, ratio, hRatio, geo });
		console.log(
			width,
			'| contrast rest', ratio,
			'hover', hRatio,
			'| ink box', geo.inkBox.join('x'),
			'offset', geo.inkOffset.join(','),
			'| hit', geo.hit.join('x')
		);
		await page.mouse.move(0, 0);
	}

	// WCAG 1.4.11 non-text contrast: >= 3:1 for the icon glyph against the chip.
	const minRest = Math.min(...results.map((r) => r.ratio));
	const minHover = Math.min(...results.map((r) => r.hRatio));
	const maxOffset = Math.max(...results.flatMap((r) => r.geo.inkOffset.map(Math.abs)));
	console.log('\nSUMMARY min rest contrast', minRest, '| min hover contrast', minHover, '| max ink offset px', maxOffset);
	console.log('WCAG 1.4.11 (>=3:1):', minRest >= 3 ? 'PASS' : 'FAIL');
	console.log('Perfectly centred (offset 0):', maxOffset === 0 ? 'PASS' : 'FAIL');

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
