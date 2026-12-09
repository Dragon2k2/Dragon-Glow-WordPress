const { chromium } = require('playwright');

// Diagnose the "placeholder looks too bold" report on the Privacy Policy bar.
// Reading computed styles of both the input and its ::placeholder tells us
// whether weight, colour, opacity, or the font itself is responsible.
(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
	await page.goto('https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', { waitUntil: 'networkidle', timeout: 60000 });

	const data = await page.evaluate(() => {
		const input = document.querySelector('#dg-privacy-search');
		const other = document.querySelector('.dg-privacy-intro');
		const read = (el, pseudo) => {
			const cs = getComputedStyle(el, pseudo);
			return {
				fontFamily: cs.fontFamily,
				fontSize: cs.fontSize,
				fontWeight: cs.fontWeight,
				fontStretch: cs.fontStretch,
				lineHeight: cs.lineHeight,
				letterSpacing: cs.letterSpacing,
				color: cs.color,
				opacity: cs.opacity,
				webkitTextFillColor: cs.webkitTextFillColor,
				textRendering: cs.textRendering,
				webkitFontSmoothing: cs.webkitFontSmoothing,
			};
		};
		return {
			input: read(input),
			placeholder: read(input, '::placeholder'),
			bodyText: read(other),
			value: input.value,
			placeholderAttr: input.getAttribute('placeholder'),
			fontsLoaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`).slice(0, 40),
		};
	});

	console.log(JSON.stringify(data, null, 2));

	// Pixel-truth: sample placeholder glyph vs. surrounding background so the
	// judgement is not based on CSS intent alone.
	await page.locator('#dg-privacy-search').scrollIntoViewIfNeeded();
	await page.waitForTimeout(300);
	const el = await page.locator('#dg-privacy-search').boundingBox();
	await page.screenshot({ path: 'tmp-resp/search-component/placeholder-before.png', clip: { x: el.x - 20, y: el.y - 20, width: el.width + 40, height: el.height + 40 } });

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
