const { chromium } = require('playwright');
const fs = require('node:fs');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();
	await page.goto('https://dragonglow.freehosting.dev/faq/?dg_lang=en', {
		waitUntil: 'networkidle',
		timeout: 60000,
	});

	// Inject CSS + token từ disk để đo đúng bản đang phát triển.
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
		await page.waitForTimeout(250);

		const m = await page.locator('#dg-faq-search-clear').evaluate((el) => {
			const s = getComputedStyle(el);
			const icon = el.querySelector('.material-symbols-outlined');
			const is = getComputedStyle(icon);
			const r = el.getBoundingClientRect();
			const ir = icon.getBoundingClientRect();
			const wrap = el.closest('.dg-faq-search').getBoundingClientRect();
			return {
				btn: { w: +r.width.toFixed(2), h: +r.height.toFixed(2), x: r.x, right: wrap.right - r.right },
				bg: s.backgroundColor,
				color: s.color,
				radius: s.borderRadius,
				border: `${s.borderTopWidth} ${s.borderTopStyle}`,
				iconFontSize: is.fontSize,
				iconColor: is.color,
				iconFill: is.fontVariationSettings,
				iconBox: {
					w: +ir.width.toFixed(2),
					h: +ir.height.toFixed(2),
					dx: +(ir.x + ir.width / 2 - (r.x + r.width / 2)).toFixed(2),
					dy: +(ir.y + ir.height / 2 - (r.y + r.height / 2)).toFixed(2),
				},
			};
		});
		console.log(width, JSON.stringify(m, null, 2));

		await page.locator('#dg-faq-search').evaluate((el) => el.blur());
		await page.locator('.dg-faq-search').screenshot({ path: `tmp-resp/faq-clear/before-${width}.png` });

		// Hover state
		await page.locator('#dg-faq-search-clear').hover();
		await page.waitForTimeout(300);
		const hov = await page.locator('#dg-faq-search-clear').evaluate((el) => {
			const s = getComputedStyle(el);
			return { bg: s.backgroundColor, color: s.color };
		});
		console.log(width, 'hover', JSON.stringify(hov));
		await page.mouse.move(0, 0);
	}

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
