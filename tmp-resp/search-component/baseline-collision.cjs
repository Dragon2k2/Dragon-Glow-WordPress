const { chromium } = require('playwright');

const PAGES = [
	{ name: 'help-center', url: 'https://dragonglow.freehosting.dev/help-center/?dg_lang=en', input: 'dg-hc-search', section: '.dg-hc-search', bar: '.dg-hc-search-container', status: '.dg-hc-search-status' },
	{ name: 'privacy', url: 'https://dragonglow.freehosting.dev/privacy-policy/?dg_lang=en', input: 'dg-privacy-search', section: '.dg-privacy-search', bar: '.dg-privacy-search-container', status: '.dg-privacy-search-status' },
	{ name: 'faq', url: 'https://dragonglow.freehosting.dev/faq/?dg_lang=en', input: 'dg-faq-search', section: '.dg-faq-search', bar: '.dg-faq-search', status: '.dg-faq-search-status' },
];

// The status' real collision partner is whatever follows the SECTION, not the
// inner container. An in-flow status pushes that content down, which is why the
// gap moved 68 -> 95.5px in the earlier probe.
(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();

	for (const p of PAGES) {
		for (const w of [320, 768, 1280]) {
			await page.setViewportSize({ width: w, height: 900 });
			await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
			const input = page.locator('#' + p.input);
			await input.scrollIntoViewIfNeeded();
			await page.waitForTimeout(250);
			await input.fill('glow');
			await page.waitForTimeout(450);

			const m = await page.evaluate(({ sectionSel, statusSel }) => {
				const section = document.querySelector(sectionSel);
				const st = document.querySelector(statusSel);
				const sr = st.getBoundingClientRect();
				const secR = section.getBoundingClientRect();
				let sib = section.nextElementSibling;
				while (sib && !sib.getBoundingClientRect().height) sib = sib.nextElementSibling;
				const nr = sib ? sib.getBoundingClientRect() : null;
				return {
					sectionBottom: +secR.bottom.toFixed(1),
					statusTop: +sr.top.toFixed(1),
					statusBottom: +sr.bottom.toFixed(1),
					nextSiblingTop: nr ? +nr.top.toFixed(1) : null,
					gapSectionToNext: nr ? +(nr.top - secR.bottom).toFixed(1) : null,
					statusOverlapsNext: nr ? sr.bottom > nr.top : null,
					statusOutsideSection: +(sr.bottom - secR.bottom).toFixed(1),
				};
			}, { sectionSel: p.section, statusSel: p.status });

			console.log(p.name.padEnd(11), String(w).padStart(5), JSON.stringify(m));
		}
	}
	await browser.close();
})().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
