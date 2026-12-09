const { chromium } = require('playwright');
const sharp = require('sharp');
const fs = require('node:fs');

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });

	let ready = false;
	for (let i = 0; i < 6 && !ready; i++) {
		await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=en&t=${Date.now()}`, { waitUntil: 'networkidle', timeout: 60000 });
		ready = await page.evaluate(() => !!document.querySelector('#dg-hc-search'));
		if (!ready) await page.waitForTimeout(4000);
	}
	if (!ready) throw new Error('Help Center did not render');

	await page.locator('#dg-hc-search').scrollIntoViewIfNeeded();
	await page.waitForTimeout(500);

	async function grab(tag) {
		const s = await page.evaluate(() => {
			const input = document.querySelector('#dg-hc-search');
			const r = input.getBoundingClientRect();
			return { ph: getComputedStyle(input, '::placeholder').color, box: { x: r.x, y: r.y, w: r.width, h: r.height }, scrollY: window.scrollY };
		});
		const clip = { x: Math.round(s.box.x), y: Math.round(s.box.y + s.scrollY), width: Math.round(s.box.w), height: Math.round(s.box.h) };
		const buf = await page.screenshot({ clip });
		fs.writeFileSync(`tmp-resp/search-component/hc-glyphs-${tag}.png`, buf);
		const { data } = await sharp(buf).grayscale().raw().toBuffer({ resolveWithObject: true });
		const ink = [];
		for (let i = 0; i < data.length; i++) if (data[i] < 190) ink.push(data[i]);
		ink.sort((a, b) => a - b);
		return {
			tag,
			colour: s.ph,
			inkPixels: ink.length,
			medianGrey: ink[Math.floor(ink.length / 2)],
			darkest: ink[0],
		};
	}

	await page.addStyleTag({ content: `.dg-hc-search-input::placeholder{color:var(--hc-search-muted)!important;opacity:1;}` });
	await page.waitForTimeout(300);
	const old = await grab('old');

	await page.addStyleTag({ content: `.dg-hc-search-input::placeholder{color:var(--search-placeholder)!important;opacity:1;}` });
	await page.waitForTimeout(300);
	const neu = await grab('new');

	console.log(JSON.stringify([old, neu], null, 2));
	const delta = neu.medianGrey - old.medianGrey;
	console.log(`\nmedian glyph grey ${old.medianGrey} -> ${neu.medianGrey} (${delta > 0 ? '+' : ''}${delta} = ${((delta / old.medianGrey) * 100).toFixed(0)}% lighter)`);
	console.log(`ink coverage ${old.inkPixels} -> ${neu.inkPixels} px (unchanged shape = colour only)`);

	// Full-bar screenshots at three widths for the report.
	for (const width of [390, 768, 1280]) {
		await page.setViewportSize({ width, height: 900 });
		await page.locator('#dg-hc-search').scrollIntoViewIfNeeded();
		await page.waitForTimeout(400);
		const box = await page.locator('.dg-hc-search-container').boundingBox();
		const off = await page.evaluate(() => ({ y: window.scrollY }));
		await page.screenshot({
			path: `tmp-resp/search-component/hc-final-${width}.png`,
			clip: { x: Math.max(0, box.x - 10), y: box.y + off.y - 10, width: Math.min(width, box.width + 20), height: box.height + 20 },
		});
		console.log(`captured @${width}`);
	}

	await browser.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
