const { chromium } = require('playwright');
const fs = require('node:fs');

// Baseline geometry of the three search bars before the shared component is
// introduced. Every number here is what the refactor must preserve (or what it
// is knowingly allowed to change).
const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search', bar: '.dg-faq-search', status: '.dg-faq-search-status' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search', bar: '.dg-hc-search-container', status: '.dg-hc-search-status' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search', bar: '.dg-privacy-search-container', status: '.dg-privacy-search-status' },
];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();
	const out = {};

	for (const p of PAGES) {
		await page.goto(p.url, { waitUntil: 'networkidle', timeout: 60000 });
		await page.setViewportSize({ width: 1280, height: 900 });
		const input = page.locator('#' + p.input);
		await input.scrollIntoViewIfNeeded();
		await page.waitForTimeout(300);

		// Measure with an EMPTY status, then with results — if the bar or the
		// content below moves, the status occupies layout space (in-flow).
		const empty = await page.evaluate(({ barSel, statusSel }) => {
			const bar = document.querySelector(barSel);
			const st = document.querySelector(statusSel);
			const br = bar.getBoundingClientRect();
			const sr = st.getBoundingClientRect();
			const cs = getComputedStyle(st);
			return {
				barH: +br.height.toFixed(2),
				barTop: +br.top.toFixed(2),
				barW: +br.width.toFixed(2),
				statusPos: cs.position,
				statusH: +sr.height.toFixed(2),
				statusTop: +sr.top.toFixed(2),
				statusMarginTop: cs.marginTop,
				statusFontSize: cs.fontSize,
				statusColor: cs.color,
			};
		}, { barSel: p.bar, statusSel: p.status });

		// Distance from bar bottom to the next sibling/following content.
		const gap = await page.evaluate(({ barSel }) => {
			const bar = document.querySelector(barSel);
			const wrap = bar.parentElement;
			let next = wrap.nextElementSibling;
			while (next && !next.getBoundingClientRect().height) next = next.nextElementSibling;
			if (!next) return null;
			return +(next.getBoundingClientRect().top - bar.getBoundingClientRect().bottom).toFixed(2);
		}, { barSel: p.bar });

		await input.fill('glow');
		await page.waitForTimeout(450);

		const withResults = await page.evaluate(({ barSel, statusSel }) => {
			const bar = document.querySelector(barSel);
			const st = document.querySelector(statusSel);
			return {
				barH: +bar.getBoundingClientRect().height.toFixed(2),
				barTop: +bar.getBoundingClientRect().top.toFixed(2),
				statusH: +st.getBoundingClientRect().height.toFixed(2),
				statusText: (st.textContent || '').trim(),
			};
		}, { barSel: p.bar, statusSel: p.status });

		const gapAfter = await page.evaluate(({ barSel }) => {
			const bar = document.querySelector(barSel);
			const wrap = bar.parentElement;
			let next = wrap.nextElementSibling;
			while (next && !next.getBoundingClientRect().height) next = next.nextElementSibling;
			if (!next) return null;
			return +(next.getBoundingClientRect().top - bar.getBoundingClientRect().bottom).toFixed(2);
		}, { barSel: p.bar });

		out[p.name] = { empty, withResults, gapBelowBar: gap, gapBelowBarWithResults: gapAfter };
		console.log(p.name.toUpperCase());
		console.log('  empty    ', JSON.stringify(empty));
		console.log('  results  ', JSON.stringify(withResults));
		console.log('  gap below bar: empty', gap, '| with results', gapAfter);
	}

	fs.writeFileSync('tmp-resp/search-component/baseline.json', JSON.stringify(out, null, 2));
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
