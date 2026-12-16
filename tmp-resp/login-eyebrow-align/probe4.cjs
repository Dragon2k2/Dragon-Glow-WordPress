/* Precise residual measurement + variant comparison.
   Variant A: no offset at all (block-level flex row only).
   Variant B: `margin-top: 4.6px` on the row inside the two desktop tiers.
   Also dumps 320px geometry so we can see why the row's centre drifts 2.71px. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

const DESKTOP = [1024, 1279, 1280, 1920];

const probe = () => {
	const t = document.querySelector('.dg-login__showcase-top').getBoundingClientRect();
	const row = document.querySelector('.dg-login__head .dg-login__eyebrow-row').getBoundingClientRect();
	const line = document.querySelector('.dg-login__eyebrow-line').getBoundingClientRect();
	const word = document.querySelector('.dg-login__head .dg-account-auth__eyebrow').getBoundingClientRect();
	return {
		border: +t.bottom.toFixed(3),
		rowTop: +row.top.toFixed(3),
		dashMid: +(line.top + line.height / 2).toFixed(3),
		wordMid: +(word.top + word.height / 2).toFixed(3),
		residual: +((line.top + line.height / 2) - t.bottom).toFixed(3),
	};
};

const probe320 = () => {
	const q = (s) => document.querySelector(s);
	const r = (s) => q(s).getBoundingClientRect();
	const head = q('.dg-login__head');
	const rowEl = q('.dg-login__head .dg-login__eyebrow-row');
	const cs = getComputedStyle(rowEl);
	return {
		panel: [+r('.dg-login__panel-col').left.toFixed(2), +r('.dg-login__panel-col').width.toFixed(2)],
		head: [+r('.dg-login__head').left.toFixed(2), +r('.dg-login__head').width.toFixed(2)],
		headCs: `${cs2(head).paddingLeft}/${cs2(head).maxWidth}`,
		row: [+r('.dg-login__head .dg-login__eyebrow-row').left.toFixed(2), +r('.dg-login__head .dg-login__eyebrow-row').width.toFixed(2)],
		wordW: +r('.dg-login__head .dg-account-auth__eyebrow').width.toFixed(2),
		dashW: +r('.dg-login__eyebrow-line').width.toFixed(2),
		gap: cs.gap,
		docOverflow: document.documentElement.scrollWidth - innerWidth,
	};
	function cs2(el) {
		const c = getComputedStyle(el);
		return { paddingLeft: c.paddingLeft, maxWidth: c.maxWidth };
	}
};

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	// Neutralise the current negative transform so we see the raw residual.
	await page.addStyleTag({ content: `
    @media (min-width: 1024px) { .dg-login__eyebrow-row { transform: none !important; } }
  ` });
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(400);

	console.log('=== Variant A: no offset (raw residual) ===');
	const a = [];
	for (const w of DESKTOP) {
		await page.setViewportSize({ width: w, height: 900 });
		await page.waitForTimeout(90);
		a.push({ w, ...(await page.evaluate(probe)) });
	}
	console.table(a);

	await page.addStyleTag({ content: `
    @media (min-width: 1024px) {
      .dg-login__eyebrow-row { margin-top: 4.6px !important; }
    }
  ` });
	console.log('=== Variant B: margin-top 4.6px ===');
	const bb = [];
	for (const w of DESKTOP) {
		await page.setViewportSize({ width: w, height: 900 });
		await page.waitForTimeout(90);
		bb.push({ w, ...(await page.evaluate(probe)) });
	}
	console.table(bb);

	await page.setViewportSize({ width: 320, height: 900 });
	await page.waitForTimeout(120);
	console.log('=== 320px geometry ===');
	console.log(JSON.stringify(await page.evaluate(probe320), null, 2));

	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
