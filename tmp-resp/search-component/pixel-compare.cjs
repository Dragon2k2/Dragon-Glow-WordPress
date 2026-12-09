const { chromium } = require('playwright');
const sharp = require('sharp');
const fs = require('node:fs');

// The dev site serves the repo files directly, so the live page ALREADY shows
// the new colour — that is why an "inject the fix" comparison produced
// byte-identical crops. Compare by re-introducing the OLD token instead.
//   old = --hc-search-muted  (--neutral-600, rgb(80,68,68))
//   new = --priv-search-placeholder (--neutral-550, rgb(119,105,106))
(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
	await page.goto('https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', { waitUntil: 'networkidle', timeout: 60000 });
	await page.locator('#dg-privacy-search').scrollIntoViewIfNeeded();
	await page.waitForTimeout(500);

	async function grab(tag) {
		const s = await page.evaluate(() => {
			const input = document.querySelector('#dg-privacy-search');
			const r = input.getBoundingClientRect();
			return {
				ph: getComputedStyle(input, '::placeholder').color,
				phWeight: getComputedStyle(input, '::placeholder').fontWeight,
				box: { x: r.x, y: r.y, w: r.width, h: r.height },
				scrollY: window.scrollY,
			};
		});

		const clip = {
			x: Math.round(s.box.x),
			y: Math.round(s.box.y + s.scrollY),
			width: Math.round(s.box.w),
			height: Math.round(s.box.h),
		};
		const buf = await page.screenshot({ clip });
		fs.writeFileSync(`tmp-resp/search-component/glyphs-${tag}.png`, buf);

		const { data } = await sharp(buf).grayscale().raw().toBuffer({ resolveWithObject: true });
		const ink = [];
		for (let i = 0; i < data.length; i++) if (data[i] < 190) ink.push(data[i]);
		ink.sort((a, b) => a - b);

		return {
			tag,
			colour: s.ph,
			weight: s.phWeight,
			clip,
			inkPixels: ink.length,
			meanInk: +(ink.reduce((a, b) => a + b, 0) / ink.length).toFixed(1),
			medianGrey: ink[Math.floor(ink.length / 2)],
			darkest: ink[0],
		};
	}

	// OLD behaviour: placeholder borrows the secondary-body token.
	await page.addStyleTag({
		content: `.dg-privacy-search-input::placeholder { color: var(--hc-search-muted) !important; opacity: 1; }`,
	});
	await page.waitForTimeout(300);
	const old = await grab('old');

	// NEW behaviour: the dedicated hint token.
	await page.addStyleTag({
		content: `.dg-privacy-search-input::placeholder { color: var(--priv-search-placeholder) !important; opacity: 1; }`,
	});
	await page.waitForTimeout(300);
	const neu = await grab('new');

	console.log(JSON.stringify([old, neu], null, 2));

	const delta = neu.medianGrey - old.medianGrey;
	const ok = old.inkPixels > 1000 && neu.inkPixels > 1000 && delta >= 5;
	console.log(
		`\n${ok ? 'PASS' : 'FAIL'}  median glyph grey ${old.medianGrey} -> ${neu.medianGrey} (${delta > 0 ? '+' : ''}${delta} = ${((delta / old.medianGrey) * 100).toFixed(0)}% lighter)`
	);
	console.log(`     ink coverage ${old.inkPixels} -> ${neu.inkPixels} px (same glyphs, same weight)`);

	await browser.close();
	process.exitCode = ok ? 0 : 1;
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
