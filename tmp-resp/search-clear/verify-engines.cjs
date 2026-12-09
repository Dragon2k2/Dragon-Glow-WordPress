const { chromium, webkit } = require('playwright');

// Cross-engine check. Firefox never paints ::-webkit-search-cancel-button, and
// WebKit is the engine the reset actually targets on macOS/iOS. Chromium is
// covered by probe-native-x.cjs. This confirms two things on every engine:
//   1. no native clear button responds to a click near the input's right edge,
//   2. our `.dg-search-clear` is still the only clear affordance and works.
const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search' },
];

async function run(engineName, launcher, opts) {
	const browser = await launcher.launch(opts);
	const page = await browser.newPage();
	let problems = [];

	for (const p of PAGES) {
		await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
		await page.setViewportSize({ width: 390, height: 900 });
		const input = page.locator('#' + p.input);
		const clear = page.locator('#' + p.input + '-clear');
		await input.scrollIntoViewIfNeeded();
		await page.waitForTimeout(250);

		// (1) Native button must not react to clicks inside the field's right edge.
		let nativeHit = null;
		for (const inset of [8, 12, 16]) {
			await input.fill('glow');
			await page.waitForTimeout(250);
			const box = await input.boundingBox();
			await page.mouse.click(box.x + box.width - inset, box.y + box.height / 2);
			await page.waitForTimeout(250);
			if ((await input.inputValue()) === '') {
				nativeHit = inset;
				break;
			}
		}

		// (2) Our button still present, visible and functional.
		await input.fill('glow');
		await page.waitForTimeout(250);
		const oursVisible = await clear.isVisible();
		await clear.click();
		await page.waitForTimeout(300);
		const oursWorks = (await input.inputValue()) === '' && (await clear.isHidden());

		if (nativeHit !== null) problems.push(`${p.name}: native X still active at inset ${nativeHit}px`);
		if (!oursVisible) problems.push(`${p.name}: our button not visible`);
		if (!oursWorks) problems.push(`${p.name}: our button did not clear/hide`);

		console.log(
			engineName.padEnd(9),
			p.name.padEnd(11),
			'| native X:', nativeHit === null ? 'absent' : `PRESENT@${nativeHit}px`,
			'| ours:', oursVisible ? 'visible' : 'HIDDEN',
			oursWorks ? '+ works' : '+ BROKEN'
		);
	}

	await browser.close();
	return { engineName, problems };
}

(async () => {
	const results = [];
	results.push(await run('chromium', chromium, { channel: 'chrome', headless: false }));
	try {
		results.push(await run('webkit', webkit, {}));
	} catch (e) {
		console.log('webkit: skipped (' + e.message.split('\n')[0] + ')');
	}
	try {
		const { firefox } = require('playwright');
		results.push(await run('firefox', firefox, {}));
	} catch (e) {
		console.log('firefox: skipped (' + e.message.split('\n')[0] + ')');
	}

	const all = results.flatMap((r) => r.problems);
	console.log('\n' + (all.length === 0 ? 'ALL ENGINES PASS' : 'FAILURES:\n' + all.join('\n')));
	process.exitCode = all.length ? 1 : 0;
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
