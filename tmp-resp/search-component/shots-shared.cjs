const { chromium } = require('playwright');

// Visual proof of the merged component. Does not wait for `networkidle`
// (the shared host stalls a request); waits for the bar itself instead.

const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));

	for (const p of PAGES) {
		for (const width of [390, 1280]) {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await page.waitForSelector('.dg-search-field', { timeout: 30000 });
			await page.waitForTimeout(1500);

			const info = await page.evaluate((id) => {
				const bar = document.querySelector('.dg-search-field');
				const icon = document.querySelector('.dg-search-field__icon');
				const input = document.getElementById(id);
				const r = bar.getBoundingClientRect();
				return {
					bar: [Math.round(r.width), Math.round(r.height)],
					iconFont: getComputedStyle(icon).fontFamily,
					iconSize: getComputedStyle(icon).fontSize,
					iconBox: [icon.getBoundingClientRect().width, icon.getBoundingClientRect().height],
					placeholder: getComputedStyle(input, '::placeholder').color,
					nativeX: getComputedStyle(input, '::-webkit-search-cancel-button').display,
					barText: bar.innerText.replace(/\s+/g, ' ').trim().slice(0, 60),
				};
			}, p.input);

			await page.locator('.dg-search-field-area').screenshot({
				path: `tmp-resp/search-component/shared-${p.name}-${width}.png`,
			});
			console.log(`${p.name}@${width}`, JSON.stringify(info));
		}
	}

	console.log('pageerrors:', errors.length ? errors : 'none');
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
