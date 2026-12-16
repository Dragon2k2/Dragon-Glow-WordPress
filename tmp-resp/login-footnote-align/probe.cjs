/* Which mechanism anchors each column's bottom rule?
   Dumps every direct child of `.dg-login__showcase` and `.dg-login__panel-col`
   with its box, margins and flex properties, so the alignment fix targets the
   real layout rule instead of a magic pixel value. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const THEME = path.join(__dirname, '..', '..', 'wp-content', 'themes', 'dragon-glow');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__footnote');
	await page.evaluate(() => {
		document.querySelectorAll('link[rel="stylesheet"]').forEach((l) => {
			if (/dragon-glow\/(style|assets\/css\/(main|account|login))\.css/.test(l.href)) l.remove();
		});
	});
	for (const f of ['style.css', 'assets/css/main.css', 'assets/css/account.css', 'assets/css/login.css']) {
		await page.addStyleTag({ content: fs.readFileSync(path.join(THEME, f), 'utf8') });
	}
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(700);

	const dump = await page.evaluate(() => {
		const rows = [];
		const walk = (hostSel) => {
			const host = document.querySelector(hostSel);
			const hb = host.getBoundingClientRect();
			const hc = getComputedStyle(host);
			rows.push({ col: hostSel, item: '(container)', top: +hb.top.toFixed(2), bottom: +hb.bottom.toFixed(2), h: +hb.height.toFixed(2), mt: hc.paddingTop, mb: hc.paddingBottom, grow: hc.justifyContent + ' / ' + hc.display });
			[...host.children].forEach((el) => {
				const r = el.getBoundingClientRect();
				const c = getComputedStyle(el);
				rows.push({
					col: hostSel.replace('.dg-login__', ''),
					item: (el.className || el.tagName).toString().replace('dg-login__', '').slice(0, 34),
					top: +r.top.toFixed(2),
					bottom: +r.bottom.toFixed(2),
					h: +r.height.toFixed(2),
					mt: c.marginTop,
					mb: c.marginBottom,
					grow: `${c.flexGrow}/${c.flexShrink}/${c.flexBasis}`,
					extra: c.alignSelf !== 'auto' ? `align-self:${c.alignSelf}` : '',
				});
			});
		};
		walk('.dg-login__showcase');
		walk('.dg-login__panel-col');
		return rows;
	});
	console.table(dump);

	// Also: does any descendant use margin-top:auto inside the panel?
	const autos = await page.evaluate(() => {
		const out = [];
		document.querySelectorAll('.dg-login__panel-col *').forEach((el) => {
			const c = getComputedStyle(el);
			if (c.marginTop === 'auto' || c.marginBottom === 'auto' || c.flexGrow !== '0') {
				out.push({ cls: (el.className || el.tagName).toString().slice(0, 50), mt: c.marginTop, grow: c.flexGrow });
			}
		});
		return out.slice(0, 12);
	});
	console.log('panel flex-grow / auto-margin descendants:', JSON.stringify(autos, null, 2));
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
