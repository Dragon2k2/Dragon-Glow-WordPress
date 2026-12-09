const { chromium } = require('playwright');
const fs = require('node:fs');

// Verify the Privacy search placeholder fix on the live site by injecting the
// edited stylesheets from disk (the site still serves the old DG_VERSION).
// Checks: computed colour, flattened-surface contrast, hint vs typed-text
// separation, glyph rendering, and no layout regression at 7 viewports.
const CSS = [
	'wp-content/themes/dragon-glow/style.css',
	'wp-content/themes/dragon-glow/assets/css/privacy-policy.css',
];

const srgb = (c) => {
	c /= 255;
	return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const lum = ([r, g, b]) => 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b);
const contrast = (a, b) => {
	const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
	return +((l1 + 0.05) / (l2 + 0.05)).toFixed(2);
};
const rgb = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);

const VIEWPORTS = [320, 390, 640, 768, 1024, 1280, 1440];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));

	await page.goto('https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', {
		waitUntil: 'networkidle',
		timeout: 60000,
	});

	for (const file of CSS) {
		await page.addStyleTag({ content: fs.readFileSync(file, 'utf8') });
	}
	await page.waitForTimeout(400);

	const results = [];
	let failed = 0;
	const check = (label, ok, detail) => {
		if (!ok) failed++;
		results.push(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
	};

	for (const width of VIEWPORTS) {
		await page.setViewportSize({ width, height: 900 });
		await page.locator('#dg-privacy-search').scrollIntoViewIfNeeded();
		await page.waitForTimeout(150);

		const d = await page.evaluate(() => {
			const input = document.querySelector('#dg-privacy-search');
			const barEl = input.closest('.dg-privacy-search-container');
			const ph = getComputedStyle(input, '::placeholder');
			const cs = getComputedStyle(input);
			const bar = getComputedStyle(barEl);
			const status = document.querySelector('#dg-privacy-search-status');
			const empty = document.querySelector('#dg-privacy-search-empty');
			// Flatten the translucent bar over whatever is behind it.
			const probe = document.evaluate(
				'ancestor-or-self::*[not(. = null)]',
				input, null, 8, null
			);
			return {
				phColor: ph.color,
				phOpacity: ph.opacity,
				phWeight: ph.fontWeight,
				phSize: ph.fontSize,
				inputWeight: cs.fontWeight,
				inputColor: cs.color,
				barBg: bar.backgroundColor,
				docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
				barH: +barEl.getBoundingClientRect().height.toFixed(2),
				statusH: +status.getBoundingClientRect().height.toFixed(2),
				emptyHidden: empty.hidden,
			};
		});

		// Page background under the bar (the bar is translucent white).
		const pageBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
		const barAlpha = (d.barBg.match(/[\d.]+/g) || [])[3];
		const a = barAlpha ? parseFloat(barAlpha) : 1;
		const barRGB = rgb(d.barBg);
		const pageRGB = rgb(pageBg);
		const surface = barRGB.map((v, i) => Math.round(a * v + (1 - a) * pageRGB[i]));

		const phRGB = rgb(d.phColor);
		const cPhSurface = contrast(phRGB, surface);
		const cPhWhite = contrast(phRGB, [255, 255, 255]);
		const cTyped = contrast(rgb(d.inputColor), surface);
		// Ratio between hint and typed text luminance (perceptual separation).
		const separation = +(cTyped / cPhSurface).toFixed(2);

		const tag = `@${width}px`;
		check(`${tag} placeholder token resolves to --neutral-550`, d.phColor === 'rgb(119, 105, 106)', d.phColor);
		check(`${tag} opacity stays 1 (Firefox default dims it)`, d.phOpacity === '1', d.phOpacity);
		check(`${tag} hint is AA (>= 4.5:1) on bar surface`, cPhSurface >= 4.5, `${cPhSurface}:1`);
		check(`${tag} hint is visibly lighter than typed text`, separation >= 1.6, `${separation}x (hint ${cPhSurface}:1 vs typed ${cTyped}:1)`);
		check(`${tag} weight matches typed text (no jump on type)`, d.phWeight === d.inputWeight, `${d.phWeight} / ${d.inputWeight}`);
		check(`${tag} bar height unchanged (60px)`, Math.abs(d.barH - 60) < 0.6, `${d.barH}px`);
		check(`${tag} no horizontal overflow`, d.docOverflow === 0, `${d.docOverflow}px`);

		results.push(
			`      ${tag} colour ${d.phColor} · surface ${surface.join(',')} · contrast ${cPhSurface}:1 (was 9.33:1) · separation ${separation}x`
		);

		// Pixel proof at the two extreme widths.
		if (width === 320 || width === 1280) {
			const box = await page.locator('#dg-privacy-search-container, .dg-privacy-search-container').first().boundingBox();
			await page.screenshot({
				path: `tmp-resp/search-component/placeholder-after-${width}.png`,
				clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 },
			});
		}
	}

	// Behaviour: typed text must still be the darker colour, and the clear
	// button must still appear/disappear around it.
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.locator('#dg-privacy-search').fill('glow');
	await page.waitForTimeout(400);
	const typed = await page.evaluate(() => {
		const input = document.querySelector('#dg-privacy-search');
		const clear = document.querySelector('#dg-privacy-search-clear');
		const status = document.querySelector('#dg-privacy-search-status');
		return {
			value: input.value,
			color: getComputedStyle(input).color,
			clearHidden: clear.hidden,
			statusText: (status.textContent || '').trim(),
		};
	});
	check('typed value keeps the darker --color-on-surface colour', typed.color === 'rgb(27, 28, 26)', typed.color);
	check('clear button revealed while typing', typed.clearHidden === false, `hidden=${typed.clearHidden}`);
	check('live status still announces results', typed.statusText.length > 0, JSON.stringify(typed.statusText));

	await page.locator('#dg-privacy-search-clear').click();
	await page.waitForTimeout(350);
	const cleared = await page.evaluate(() => {
		const input = document.querySelector('#dg-privacy-search');
		const clear = document.querySelector('#dg-privacy-search-clear');
		return { value: input.value, clearHidden: clear.hidden, focused: document.activeElement === input };
	});
	check('clear resets value + hides itself + returns focus', cleared.value === '' && cleared.clearHidden === true && cleared.focused, JSON.stringify(cleared));

	check('no pageerror on the page', errors.length === 0, errors.join(' | '));

	console.log(results.join('\n'));
	console.log(`\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'} (${results.filter((r) => r.startsWith('PASS')).length} assertions)`);

	await browser.close();
	process.exitCode = failed === 0 ? 0 : 1;
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
