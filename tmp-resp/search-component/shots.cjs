const { chromium } = require('playwright');

// Capture the Privacy search bar on the live site at three widths, plus a
// side-by-side of the old (secondary-body colour) vs new (hint colour) so the
// difference is verifiable by eye, not just by computed style.
(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });

	for (const width of [390, 768, 1280]) {
		await page.setViewportSize({ width, height: 900 });
		let ready = false;
		for (let i = 0; i < 5 && !ready; i++) {
			await page.goto(`https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en&t=${Date.now()}`, { waitUntil: 'networkidle', timeout: 60000 });
			ready = await page.evaluate(() => !!document.querySelector('#dg-privacy-search'));
			if (!ready) await page.waitForTimeout(4000);
		}
		if (!ready) {
			console.log(`@${width}: page did not render`);
			continue;
		}
		await page.locator('#dg-privacy-search').scrollIntoViewIfNeeded();
		await page.waitForTimeout(500);
		const box = await page.locator('.dg-privacy-search-container').boundingBox();
		const off = await page.evaluate(() => ({ y: window.scrollY }));
		await page.screenshot({
			path: `tmp-resp/search-component/final-${width}.png`,
			clip: { x: Math.max(0, box.x - 12), y: box.y + off.y - 12, width: box.width + 24, height: box.height + 24 },
		});
		console.log(`@${width}: captured`);
	}

	// Old vs new, same bar, one screenshot with the top half old and bottom new
	// is impossible in one clip, so render the two states and report the pair.
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.locator('#dg-privacy-search').scrollIntoViewIfNeeded();
	await page.waitForTimeout(400);
	const box = await page.locator('.dg-privacy-search-container').boundingBox();
	const off = await page.evaluate(() => ({ y: window.scrollY }));
	const clip = { x: box.x - 12, y: box.y + off.y - 12, width: box.width + 24, height: box.height + 24 };

	for (const [tag, colour] of [
		['old-secondary', 'var(--hc-search-muted)'],
		['new-hint', 'var(--priv-search-placeholder)'],
	]) {
		await page.addStyleTag({ content: `.dg-privacy-search-input::placeholder{color:${colour}!important;opacity:1;}` });
		await page.waitForTimeout(300);
		await page.screenshot({ path: `tmp-resp/search-component/side-${tag}.png`, clip });
	}

	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
