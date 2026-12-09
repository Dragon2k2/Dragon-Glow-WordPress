const { chromium } = require('playwright');

// Definitive behavioural probe for Chrome's native
// `::-webkit-search-cancel-button`: it is painted inside the <input>'s own box,
// at the right inner edge. Clicking there clears the value — and nothing else
// in the theme sits there (our `.dg-search-clear` is a sibling element, outside
// the input). So: value cleared => native button present; value kept => gone.
const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search' },
];

const tag = process.argv[2] || 'before';

(async () => {
	// Headed: Chrome only paints native form-control chrome in a real window.
	const browser = await chromium.launch({ channel: 'chrome', headless: false });
	const page = await browser.newPage();
	let fail = 0;

	for (const p of PAGES) {
		await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
		await page.setViewportSize({ width: 390, height: 900 });
		const input = page.locator('#' + p.input);
		await input.scrollIntoViewIfNeeded();
		await page.waitForTimeout(300);

		// Probe a few insets: the native glyph sits ~4-12px inside the right edge.
		const probes = [];
		for (const inset of [8, 12, 16, 20]) {
			await input.fill('glow');
			await page.waitForTimeout(250);
			const box = await input.boundingBox();
			await page.mouse.click(box.x + box.width - inset, box.y + box.height / 2);
			await page.waitForTimeout(250);
			const value = await input.inputValue();
			probes.push({ inset, cleared: value === '' });
			if (value === '') break; // native button found; no need to keep probing
		}

		const nativePresent = probes.some((x) => x.cleared);
		if (nativePresent) fail++;
		console.log(
			tag.toUpperCase().padEnd(7),
			p.name.padEnd(11),
			'| native cancel button:',
			nativePresent ? `PRESENT (cleared at inset ${probes.find((x) => x.cleared).inset}px)` : 'ABSENT',
			'| probes:', probes.map((x) => `${x.inset}:${x.cleared ? 'clear' : 'keep'}`).join(' ')
		);
	}

	console.log('\nnative button present on:', fail, '/', PAGES.length, 'pages');
	await browser.close();
	process.exitCode = process.argv[3] === 'assert-absent' && fail > 0 ? 1 : 0;
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
