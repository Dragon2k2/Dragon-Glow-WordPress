const { chromium } = require('playwright');

const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();
	page.on('pageerror', (e) => console.log('PAGEERROR', e.message));

	for (const p of PAGES) {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForSelector('.dg-search-field');
		await page.waitForTimeout(2000);

		const reveal = await page.evaluate(() => {
			const bar = document.querySelector('.dg-search-field');
			return { opacity: getComputedStyle(bar).opacity, inlineStyle: bar.getAttribute('style') };
		});

		// Focus ring
		await page.locator('#' + p.input).focus();
		await page.waitForTimeout(150);
		const focused = await page.evaluate(() => {
			const bar = document.querySelector('.dg-search-field');
			const cs = getComputedStyle(bar);
			const input = document.querySelector('.dg-search-field__input');
			return {
				barBorder: cs.borderColor,
				barShadow: cs.boxShadow,
				inputOutline: getComputedStyle(input).outlineStyle,
			};
		});
		await page.locator('#' + p.input).blur();

		// Hover (desktop only)
		await page.locator('.dg-search-field').hover();
		await page.waitForTimeout(250);
		const hovered = await page.evaluate(() => {
			const bar = document.querySelector('.dg-search-field');
			return getComputedStyle(bar).borderColor;
		});

		console.log(`${p.name}:`, JSON.stringify({ reveal, focused, hovered }));
	}
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
