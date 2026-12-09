const { chromium } = require('playwright');
const fs = require('node:fs');

// Verifies the shared `.dg-search-field` component on the three pages that
// consume it. Expectations come from tmp-resp/search-component/baseline*.json
// (measured BEFORE the merge) — this run must reproduce them.

const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search', barW: 640 },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search', barW: 640 },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search', barW: 720 },
];
const VIEWPORTS = [320, 390, 640, 768, 1024, 1280, 1440];

const fails = [];
function check(label, ok, detail) {
	if (!ok) fails.push(label + ' :: ' + JSON.stringify(detail));
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const ctx = await browser.newContext();
	const page = await ctx.newPage();
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));

	for (const p of PAGES) {
		for (const width of VIEWPORTS) {
			await page.setViewportSize({ width, height: 900 });
			await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
			const input = page.locator('#' + p.input);
			await input.scrollIntoViewIfNeeded();
			await page.waitForTimeout(250);

			const empty = await page.evaluate(() => {
				const bar = document.querySelector('.dg-search-field');
				const st = document.querySelector('.dg-search-field__status');
				const area = document.querySelector('.dg-search-field-area');
				return {
					barCount: document.querySelectorAll('.dg-search-field').length,
					clearCount: document.querySelectorAll('.dg-search-clear').length,
					visibleClear: Array.from(document.querySelectorAll('.dg-search-clear')).filter(
						(b) => !b.hidden && getComputedStyle(b).display !== 'none'
					).length,
					barH: bar ? +bar.getBoundingClientRect().height.toFixed(2) : null,
					barW: bar ? +bar.getBoundingClientRect().width.toFixed(2) : null,
					barMB: bar ? getComputedStyle(bar).marginBottom : null,
					barPos: bar ? getComputedStyle(bar).position : null,
					areaW: area ? +area.getBoundingClientRect().width.toFixed(2) : null,
					statusPos: st ? getComputedStyle(st).position : null,
					statusH: st ? +st.getBoundingClientRect().height.toFixed(2) : null,
					docOverflow: document.documentElement.scrollWidth - window.innerWidth,
					iconFont: (() => {
						const i = document.querySelector('.dg-search-field__icon');
						return i ? getComputedStyle(i).fontFamily : null;
					})(),
				};
			});

			check(`${p.name}@${width} one bar`, empty.barCount === 1, empty);
			check(`${p.name}@${width} one clear button`, empty.clearCount === 1, empty);
			check(`${p.name}@${width} clear hidden when empty`, empty.visibleClear === 0, empty);
			check(`${p.name}@${width} bar height 60`, Math.abs(empty.barH - 60) < 1.01, empty);
			check(`${p.name}@${width} bar relative`, empty.barPos === 'relative', empty);
			check(`${p.name}@${width} status absolute`, empty.statusPos === 'absolute', empty);
			check(`${p.name}@${width} icon font`, /Material Symbols/.test(empty.iconFont || ''), empty);
			if (width >= 1280) {
				check(`${p.name}@${width} bar width ${p.barW}`, Math.abs(empty.barW - p.barW) < 2, empty);
			}
			check(`${p.name}@${width} no new overflow`, empty.docOverflow <= 12, empty);

			// Type → status appears, content below must NOT move.
			const measure = () =>
				page.evaluate(() => {
					const bar = document.querySelector('.dg-search-field');
					const st = document.querySelector('.dg-search-field__status');
					const area = document.querySelector('.dg-search-field-area');
					// Walk forward from the area wrapper to the first block that
					// actually occupies space — that is the "content below" whose
					// position must not change when the status fills in.
					let next = null;
					let node = area;
					while (node && !next) {
						node = node.nextElementSibling;
						if (node && node.getBoundingClientRect().height > 0) next = node;
					}
					const sr = st.getBoundingClientRect();
					return {
						statusText: (st.textContent || '').trim(),
						barBottom: +bar.getBoundingClientRect().bottom.toFixed(2),
						statusEndsAt: +sr.bottom.toFixed(2),
						nextTop: next ? +next.getBoundingClientRect().top.toFixed(2) : null,
						visibleClear: Array.from(document.querySelectorAll('.dg-search-clear')).filter(
							(b) => !b.hidden && getComputedStyle(b).display !== 'none'
						).length,
					};
				});

			const before = await measure();
			await input.fill('glow');
			await page.waitForTimeout(450);
			const after = await measure();

			check(`${p.name}@${width} status populated`, after.statusText.length > 0, after);
			check(`${p.name}@${width} clear shown when typing`, after.visibleClear === 1, after);
			if (before.nextTop !== null && after.nextTop !== null) {
				check(
					`${p.name}@${width} content did not shift`,
					Math.abs(before.nextTop - after.nextTop) < 0.51,
					{ before, after }
				);
				check(
					`${p.name}@${width} status clears next block`,
					after.statusEndsAt < after.nextTop,
					after
				);
			}

			// Clear → field empties, filters reset, focus returns.
			await page.locator('.dg-search-clear').click();
			await page.waitForTimeout(350);
			const cleared = await page.evaluate((id) => {
				const el = document.getElementById(id);
				return {
					value: el.value,
					focused: document.activeElement === el,
					statusText: (document.querySelector('.dg-search-field__status').textContent || '').trim(),
				};
			}, p.input);
			check(`${p.name}@${width} clear empties`, cleared.value === '', cleared);
			check(`${p.name}@${width} clear refocuses`, cleared.focused === true, cleared);
			check(`${p.name}@${width} status resets`, cleared.statusText === '', cleared);

			console.log(`OK  ${p.name}@${width}  barW=${empty.barW} barH=${empty.barH} mb=${empty.barMB} areaW=${empty.areaW}`);
		}
	}

	// Reduced motion: transitions frozen.
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto(PAGES[0].url, { waitUntil: 'networkidle' });
	const reduced = await page.evaluate(() => {
		const bar = document.querySelector('.dg-search-field');
		return getComputedStyle(bar).transitionDuration;
	});
	check('reduced motion freezes bar transition', /^0s?$/.test(reduced.split(',')[0].trim()), { reduced });

	check('no page errors', errors.length === 0, errors);

	fs.writeFileSync(
		'tmp-resp/search-component/verify-shared.json',
		JSON.stringify({ fails, errors }, null, 2)
	);

	await browser.close();
	if (fails.length) {
		console.log('\n=== FAILURES (' + fails.length + ') ===');
		fails.forEach((f) => console.log('  ' + f));
		process.exitCode = 1;
	} else {
		console.log('\nALL PASS');
	}
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
