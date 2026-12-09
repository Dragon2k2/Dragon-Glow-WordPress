const { chromium } = require('playwright');
const sharp = require('sharp');

const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search', wrap: '.dg-faq-search' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search', wrap: '.dg-hc-search-container' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search', wrap: '.dg-privacy-search-container' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ deviceScaleFactor: 3 });

	for (const p of PAGES) {
		await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
		await page.setViewportSize({ width: 390, height: 900 });
		const input = page.locator('#' + p.input);
		await input.scrollIntoViewIfNeeded();
		await input.fill('glow');
		await page.waitForTimeout(350);

		// Structure + geometry of everything sitting on the right of the bar.
		const info = await page.evaluate(({ inputId, wrapSel }) => {
			const inp = document.getElementById(inputId);
			const wrap = document.querySelector(wrapSel);
			const ir = inp.getBoundingClientRect();
			const wr = wrap.getBoundingClientRect();
			const cs = getComputedStyle(inp);
			return {
				inputRight: +ir.right.toFixed(2),
				wrapRight: +wr.right.toFixed(2),
				inputAppearance: cs.webkitAppearance || cs.appearance,
				children: Array.from(wrap.children).map((el) => {
					const r = el.getBoundingClientRect();
					return {
						tag: el.tagName,
						cls: (el.className || '').toString().slice(0, 46),
						x: +r.x.toFixed(1),
						w: +r.width.toFixed(1),
					};
				}),
			};
		}, { inputId: p.input, wrapSel: p.wrap });

		const wrapBox = await page.locator(p.wrap).boundingBox();
		const buf = await page.locator(p.wrap).screenshot();
		const { data, info: im } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });

		// Rightmost 120 CSS px of the bar.
		const scale = im.width / wrapBox.width;
		const x0 = Math.max(0, im.width - Math.round(120 * scale));

		const rows = [];
		for (let y = 0; y < im.height; y++) {
			let line = '';
			for (let x = x0; x < im.width; x++) {
				const i = (y * im.width + x) * im.channels;
				const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
				line += l < 0.5 ? '#' : l < 0.8 ? '+' : l < 0.96 ? '.' : ' ';
			}
			rows.push(line);
		}
		const first = rows.findIndex((r) => r.trim() !== '');
		const last = rows.length - 1 - [...rows].reverse().findIndex((r) => r.trim() !== '');

		console.log(`\n=== ${p.name.toUpperCase()} | appearance:${info.inputAppearance} | inputRight ${info.inputRight} wrapRight ${info.wrapRight} ===`);
		console.log('children:', JSON.stringify(info.children));
		rows.slice(Math.max(0, first - 1), Math.min(rows.length, last + 2)).forEach((r) => console.log('|' + r + '|'));
	}

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
