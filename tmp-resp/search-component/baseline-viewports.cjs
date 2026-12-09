const { chromium } = require('playwright');
const fs = require('node:fs');

const PAGES = [
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search', bar: '.dg-faq-search', status: '.dg-faq-search-status' },
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search', bar: '.dg-hc-search-container', status: '.dg-hc-search-status' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search', bar: '.dg-privacy-search-container', status: '.dg-privacy-search-status' },
];

const VIEWPORTS = [320, 390, 640, 768, 1024, 1280, 1440];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();
	const out = {};

	for (const p of PAGES) {
		out[p.name] = {};
		for (const w of VIEWPORTS) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
			const input = page.locator('#' + p.input);
			await input.scrollIntoViewIfNeeded();
			await page.waitForTimeout(200);

			const empty = await page.evaluate(({ barSel, statusSel }) => {
				const bar = document.querySelector(barSel);
				const st = document.querySelector(statusSel);
				const r = bar.getBoundingClientRect();
				const cs = getComputedStyle(bar);
				return {
					w: +r.width.toFixed(1),
					h: +r.height.toFixed(1),
					left: +r.left.toFixed(1),
					csPos: getComputedStyle(st).position,
					barMB: cs.marginBottom,
					barMT: cs.marginTop,
					barPadL: cs.paddingLeft,
					maxW: cs.maxWidth,
					docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
				};
			}, { barSel: p.bar, statusSel: p.status });

			// Results state: does the status overlap the next block, and how much
			// does the following content move?
			await input.fill('glow');
			await page.waitForTimeout(400);

			const res = await page.evaluate(({ barSel, statusSel }) => {
				const bar = document.querySelector(barSel);
				const st = document.querySelector(statusSel);
				const br = bar.getBoundingClientRect();
				const sr = st.getBoundingClientRect();
				// Nearest following block that has height, searching outward.
				let node = bar;
				let next = null;
				while (node && !next) {
					let sib = node.nextElementSibling;
					while (sib && !sib.getBoundingClientRect().height) sib = sib.nextElementSibling;
					if (sib) next = sib;
					else node = node.parentElement;
				}
				const nr = next ? next.getBoundingClientRect() : null;
				return {
					statusText: (st.textContent || '').trim(),
					statusH: +sr.height.toFixed(1),
					statusTop: +sr.top.toFixed(1),
					barBottom: +br.bottom.toFixed(1),
					statusEndsAt: +(sr.top + sr.height).toFixed(1),
					nextTop: nr ? +nr.top.toFixed(1) : null,
					overlapsNext: nr ? sr.top + sr.height > nr.top : null,
					gapStatusToNext: nr ? +(nr.top - (sr.top + sr.height)).toFixed(1) : null,
					barH: +br.height.toFixed(1),
					docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
				};
			}, { barSel: p.bar, statusSel: p.status });

			out[p.name][w] = { empty, results: res };
			console.log(
				p.name.padEnd(11),
				String(w).padStart(5),
				'| w', String(empty.w).padStart(6),
				'| left', String(empty.left).padStart(5),
				'| h', empty.h,
				'| status', empty.csPos.padEnd(8),
				'| mb', empty.barMB.padEnd(8),
				'| res:', res.statusText || '(none)',
				'| statusEnds', res.statusEndsAt,
				'| nextTop', res.nextTop,
				'| overlap', res.overlapsNext,
				'| ovf', empty.docOverflow
			);
		}
	}

	fs.writeFileSync('tmp-resp/search-component/baseline-viewports.json', JSON.stringify(out, null, 2));
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
