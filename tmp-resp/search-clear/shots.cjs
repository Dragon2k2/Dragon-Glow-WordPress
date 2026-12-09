const { chromium } = require('playwright');

const PAGES = [
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search', wrap: '.dg-privacy-search-container' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search', wrap: '.dg-hc-search-container' },
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search', wrap: '.dg-faq-search' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: false });
	const page = await browser.newPage({ deviceScaleFactor: 2 });

	for (const p of PAGES) {
		await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
		await page.setViewportSize({ width: 1100, height: 800 });
		const input = page.locator('#' + p.input);
		await input.scrollIntoViewIfNeeded();
		await input.fill('glow');
		await page.waitForTimeout(500);
		await input.evaluate((el) => el.blur());
		await page.mouse.move(0, 0);
		await page.waitForTimeout(500);
		await page.locator(p.wrap).screenshot({ path: `tmp-resp/search-clear/final-${p.name}.png` });
		console.log('saved', p.name);
	}

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
