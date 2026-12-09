const { chromium } = require('playwright');

// Verify the shared --search-placeholder token on all three consumers of the
// search bar, and prove the Help Center *status* line (which legitimately
// keeps --hc-search-muted) did not move with it.
const PAGES = [
	{ n: 'FAQ', bar: '.dg-faq-search', input: '#dg-faq-search', status: '.dg-faq-search-status',
	  url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en' },
	{ n: 'Help Center', bar: '.dg-hc-search-container', input: '#dg-hc-search', status: '.dg-hc-search-status',
	  url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en' },
	{ n: 'Privacy', bar: '.dg-privacy-search-container', input: '#dg-privacy-search', status: '.dg-privacy-search-status',
	  url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en' },
];

const srgb = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const lum = ([r, g, b]) => 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b);
const contrast = (a, b) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return +((l1 + 0.05) / (l2 + 0.05)).toFixed(2); };
const rgb = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);

const results = [];
let failed = 0;
const statusColours = {};
const check = (label, ok, detail) => {
	if (!ok) failed++;
	results.push(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
};

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
	const errors = [];
	page.on('pageerror', (e) => errors.push(e.message));

	for (const pg of PAGES) {
		let ready = false;
		for (let i = 0; i < 6 && !ready; i++) {
			await page.goto(`${pg.url}&t=${Date.now()}`, { waitUntil: 'networkidle', timeout: 60000 });
			ready = await page.evaluate((sel) => !!document.querySelector(sel), pg.input);
			if (!ready) await page.waitForTimeout(4000);
		}
		if (!ready) { check(`${pg.n}: page rendered`, false, 'element missing after 6 attempts'); continue; }

		for (const width of [320, 390, 640, 768, 1024, 1280, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			await page.locator(pg.input).scrollIntoViewIfNeeded();
			await page.waitForTimeout(120);

			const d = await page.evaluate(({ bar, input, status }) => {
				const barEl = document.querySelector(bar);
				const inputEl = document.querySelector(input);
				const stEl = document.querySelector(status);
				const ph = getComputedStyle(inputEl, '::placeholder');
				const cs = getComputedStyle(inputEl);
				return {
					phColor: ph.color,
					phWeight: ph.fontWeight,
					phOpacity: ph.opacity,
					typedColor: cs.color,
					typedWeight: cs.fontWeight,
					barBg: getComputedStyle(barEl).backgroundColor,
					barH: +barEl.getBoundingClientRect().height.toFixed(2),
					barW: +barEl.getBoundingClientRect().width.toFixed(2),
					statusColor: stEl ? getComputedStyle(stEl).color : null,
					statusPos: stEl ? getComputedStyle(stEl).position : null,
					docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
				};
			}, { bar: pg.bar, input: pg.input, status: pg.status });

			const pageBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
			const a = parseFloat((d.barBg.match(/[\d.]+/g) || [])[3] || '1');
			const barRGB = rgb(d.barBg), pageRGB = rgb(pageBg);
			const surface = barRGB.map((v, i) => Math.round(a * v + (1 - a) * pageRGB[i]));

			const cHint = contrast(rgb(d.phColor), surface);
			const cTyped = contrast(rgb(d.typedColor), surface);
			const sep = +(cTyped / cHint).toFixed(2);
			const tag = `${pg.n} @${width}px`;

			check(`${tag} opacity 1`, d.phOpacity === '1', d.phOpacity);
			check(`${tag} hint AA (>= 4.5:1)`, cHint >= 4.5, `${cHint}:1`);
			check(`${tag} weight unchanged vs typed text`, d.phWeight === d.typedWeight, `${d.phWeight}/${d.typedWeight}`);
			check(`${tag} bar height 60px`, Math.abs(d.barH - 60) < 0.6, `${d.barH}px`);
			check(`${tag} placeholder = --search-placeholder (neutral-550)`, d.phColor === 'rgb(119, 105, 106)', d.phColor);
			check(`${tag} hint clearly lighter than typed text`, sep >= 1.6, `${sep}x (${cHint}:1 vs ${cTyped}:1)`);
		}

		// Final viewport snapshot values for the report.
		await page.setViewportSize({ width: 1280, height: 900 });
		const fin = await page.evaluate(({ bar, input, status }) => {
			const inputEl = document.querySelector(input);
			const stEl = document.querySelector(status);
			return {
				ph: getComputedStyle(inputEl, '::placeholder').color,
				typed: getComputedStyle(inputEl).color,
				status: stEl ? getComputedStyle(stEl).color : null,
				barW: +document.querySelector(bar).getBoundingClientRect().width.toFixed(2),
			};
		}, pg);
		results.push(`      ${pg.n}: hint ${fin.ph} · typed ${fin.typed} · status ${fin.status} · barW ${fin.barW}px`);

		// Record the status colour per page for the cross-page guard below.
		if (pg.n === 'FAQ') statusColours.faq = fin.status;
		if (pg.n === 'Help Center') statusColours.hc = fin.status;
		if (pg.n === 'Privacy') statusColours.priv = fin.status;
	}

	// Help Center status keeps the muted body colour — that is the regression
	// guard for reusing --hc-search-muted elsewhere in the same file.
	await page.setViewportSize({ width: 1280, height: 900 });
	let ok = false;
	for (let i = 0; i < 6 && !ok; i++) {
		await page.goto(`https://dragonglow.freehosting.dev/help-center/?dg_lang=en&t=${Date.now()}`, { waitUntil: 'networkidle', timeout: 60000 });
		ok = await page.evaluate(() => !!document.querySelector('#dg-hc-search'));
		if (!ok) await page.waitForTimeout(4000);
	}
	await page.locator('#dg-hc-search').fill('glow');
	await page.waitForTimeout(450);
	const hc = await page.evaluate(() => {
		const st = document.querySelector('#dg-hc-search-status');
		const clr = document.querySelector('#dg-hc-search-clear');
		const bar = document.querySelector('.dg-hc-search-container').getBoundingClientRect();
		const sb = st.getBoundingClientRect();
		return {
			statusColor: getComputedStyle(st).color,
			statusText: (st.textContent || '').trim(),
			clearHidden: clr.hidden,
			statusBelowBar: +(sb.top - bar.bottom).toFixed(1),
			overlap: sb.top < bar.bottom - 0.5,
		};
	});
	check('Help Center status still uses the muted body token', hc.statusColor === 'rgb(80, 68, 68)', hc.statusColor);
	check('Help Center status still announces results', hc.statusText.length > 0, JSON.stringify(hc.statusText));
	check('Help Center clear button works', hc.clearHidden === false, `hidden=${hc.clearHidden}`);
	check('Help Center status does not overlap the bar', hc.overlap === false, `${hc.statusBelowBar}px below`);
	check('all three status lines keep the muted body token', 
		statusColours.faq === 'rgb(80, 68, 68)' && statusColours.hc === 'rgb(80, 68, 68)' && statusColours.priv === 'rgb(80, 68, 68)',
		JSON.stringify(statusColours));
	check('no pageerror across all three pages', errors.length === 0, errors.join(' | '));

	console.log(results.join('\n'));
	const passed = results.filter((r) => r.startsWith('PASS')).length;
	console.log(`\n${failed === 0 ? 'ALL PASS' : failed + ' FAILED'} (${passed} assertions)`);

	await browser.close();
	process.exitCode = failed === 0 ? 0 : 1;
})().catch((e) => { console.error(e); process.exitCode = 1; });
