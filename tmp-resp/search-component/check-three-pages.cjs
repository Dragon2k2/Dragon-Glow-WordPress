const { chromium } = require('playwright');

const PAGES = [
	{ n: 'FAQ', u: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', sel: '#dg-faq-search' },
	{ n: 'Help Center', u: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', sel: '#dg-hc-search' },
	{ n: 'Privacy', u: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', sel: '#dg-privacy-search' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

	for (const pg of PAGES) {
		let data = null;
		for (let attempt = 1; attempt <= 5; attempt++) {
			await page.goto(`${pg.u}&t=${Date.now()}`, { waitUntil: 'networkidle', timeout: 60000 });
			data = await page.evaluate((sel) => {
				const el = document.querySelector(sel);
				if (!el) return null;
				const ph = getComputedStyle(el, '::placeholder');
				const bar = el.parentElement;
				return {
					placeholder: ph.color,
					weight: ph.fontWeight,
					opacity: ph.opacity,
					barBg: getComputedStyle(bar).backgroundColor,
					typedColor: getComputedStyle(el).color,
				};
			}, pg.sel);
			if (data) break;
			await page.waitForTimeout(4000);
		}
		console.log(pg.n.padEnd(12), data ? JSON.stringify(data) : 'NOT FOUND (site flaky)');
	}

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
