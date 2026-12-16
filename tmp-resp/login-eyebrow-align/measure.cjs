/* RED step — measure the vertical offset between:
   - the `.dg-login__showcase-top` border-bottom (left showcase), and
   - the `.dg-login__eyebrow-line` dashes (right panel "WELCOME BACK" row).
   Injects the on-disk login.css so measurements reflect the working tree. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;
const VIEWPORTS = [320, 360, 390, 414, 480, 639, 640, 767, 768, 900, 1023, 1024, 1152, 1279, 1280, 1440, 1600];

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await browser.newPage();
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	for (const file of ['style.css', 'assets/css/main.css', 'assets/css/login.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, file), 'utf8') });
	}
	await page.evaluate(() => window.scrollTo(0, 0));

	const rows = [];
	for (const w of VIEWPORTS) {
		await page.setViewportSize({ width: w, height: 900 });
		await page.waitForTimeout(120);
		const m = await page.evaluate(() => {
			const top = document.querySelector('.dg-login__showcase-top');
			const badge = document.querySelector('.dg-login__member-badge');
			const line = document.querySelector('.dg-login__eyebrow-line');
			const word = document.querySelector('.dg-login__head .dg-account-auth__eyebrow');
			const head = document.querySelector('.dg-login__head');
			const showcase = document.querySelector('.dg-login__showcase');
			const panel = document.querySelector('.dg-login__panel-col');
			const cs = (el) => getComputedStyle(el);
			const r = (el) => el.getBoundingClientRect();
			return {
				topBottom: r(top).bottom,
				topCs: { padTop: cs(top).paddingTop, padBottom: cs(top).paddingBottom },
				topBorderW: cs(top).borderBottomWidth,
				lineCenter: r(line).top + r(line).height / 2,
				lineW: r(line).width,
				wordMid: r(word).top + r(word).height / 2,
				badgeMid: r(badge).top + r(badge).height / 2,
				headTop: r(head).top,
				showcasePadTop: cs(showcase).paddingTop,
				panelPadTop: cs(panel).paddingTop,
				lineBg: cs(line).backgroundColor,
				lineH: r(line).height,
			};
		});
		const borderY = m.topBottom;
		rows.push({
			w,
			borderY: +borderY.toFixed(2),
			lineY: +m.lineCenter.toFixed(2),
			delta: +(m.lineCenter - borderY).toFixed(2),
			wordY: +m.wordMid.toFixed(2),
			badgeY: +m.badgeMid.toFixed(2),
			showcasePadTop: m.showcasePadTop,
			panelPadTop: m.panelPadTop,
			headTop: +m.headTop.toFixed(2),
			lineW: m.lineW,
		});
	}
	console.table(rows);
	await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
