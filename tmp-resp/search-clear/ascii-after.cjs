const { chromium } = require('playwright');
const sharp = require('sharp');

const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search', wrap: '.dg-faq-search' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search', wrap: '.dg-hc-search-container' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search', wrap: '.dg-privacy-search-container' },
];

// Headed Chrome paints the native pseudo-element, so this render shows exactly
// what the user sees. Glyph clusters are counted in the right-hand region: our
// component contributes one X (a gold chip), a surviving native button would
// add a second bluish X closer to the field's right inner edge.
(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: false });
	const page = await browser.newPage({ deviceScaleFactor: 2 });

	for (const p of PAGES) {
		await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
		await page.setViewportSize({ width: 390, height: 900 });
		const input = page.locator('#' + p.input);
		await input.scrollIntoViewIfNeeded();
		await input.fill('glow');
		await page.waitForTimeout(400);
		await input.evaluate((el) => el.blur());
		await page.mouse.move(0, 0);
		await page.waitForTimeout(500);

		const geo = await page.evaluate(({ inputId, wrapSel }) => {
			const inp = document.getElementById(inputId);
			const wrap = document.querySelector(wrapSel);
			const ir = inp.getBoundingClientRect();
			const wr = wrap.getBoundingClientRect();
			return {
				inputRightFromWrapRight: +(wr.right - ir.right).toFixed(2),
				buttons: wrap.querySelectorAll('.dg-search-clear').length,
			};
		}, { inputId: p.input, wrapSel: p.wrap });

		const box = await page.locator(p.wrap).boundingBox();
		const buf = await page.locator(p.wrap).screenshot();
		const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
		const scale = info.width / box.width;

		// Right-hand 110 CSS px, rendered coarse (2 CSS px per char) so glyphs read.
		const cropCss = 110;
		const x0 = Math.max(0, info.width - Math.round(cropCss * scale));
		const step = Math.max(1, Math.round(scale));

		const rows = [];
		for (let y = 0; y < info.height; y += step) {
			let line = '';
			for (let x = x0; x < info.width; x += step) {
				const i = (y * info.width + x) * info.channels;
				const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
				line += l < 0.35 ? '#' : l < 0.6 ? '*' : l < 0.8 ? '+' : l < 0.95 ? '.' : ' ';
			}
			rows.push(line);
		}
		const first = rows.findIndex((r) => r.trim() !== '');
		const last = rows.length - 1 - [...rows].reverse().findIndex((r) => r.trim() !== '');

		console.log(
			`\n=== ${p.name.toUpperCase()} | .dg-search-clear count: ${geo.buttons} | gap input→bar right: ${geo.inputRightFromWrapRight}px ===`
		);
		rows.slice(Math.max(0, first), Math.min(rows.length, last + 1)).forEach((r) => console.log('|' + r + '|'));
	}

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
