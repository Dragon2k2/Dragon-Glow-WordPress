/* Ask the browser itself which rules apply to .dg-account-auth__eyebrow and
   .dg-login__eyebrow-row on the live login page (CDP matched styles). */
const { chromium } = require('playwright');
const URL = `https://dragonglow.freehosting.dev/login/?cb=${Date.now()}`;

(async () => {
	const b = await chromium.launch({ channel: 'chrome', headless: true });
	const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('DOM.enable');
	await cdp.send('CSS.enable');
	await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await page.waitForSelector('.dg-login__showcase-top');
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(1200);

	const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
	const targets = [
		['.dg-account-auth__eyebrow', '.dg-login__head .dg-account-auth__eyebrow'],
		['.dg-login__eyebrow-row', '.dg-login__head .dg-login__eyebrow-row'],
	];
	for (const [label, sel] of targets) {
		const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
		const matched = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
		console.log(`\n=== ${label} (${sel}) ===`);
		const rules = matched.matchedCSSRules || [];
		for (const { rule } of rules) {
			const props = (rule.style.cssProperties || []).filter((p) => ['margin', 'margin-bottom', 'display', 'align-items', 'transform', 'height', 'line-height'].includes(p.name));
			if (!props.length) continue;
			const src = rule.origin === 'regular' ? (rule.styleSheetId ? 'author' : 'inline') : rule.origin;
			console.log(`${src} ${rule.selectorList.text.replace(/\s+/g, ' ').slice(0, 90)}`);
			props.forEach((p) => console.log(`     ${p.name}: ${p.value}${p.important ? ' !important' : ''}`));
		}
		console.log('--- box ---');
		console.log(JSON.stringify(matched.inlineStyle ? 'has inline' : 'no inline'));
	}
	const metrics = await page.evaluate(() => {
		const el = document.querySelector('.dg-login__head .dg-account-auth__eyebrow');
		const row = document.querySelector('.dg-login__head .dg-login__eyebrow-row');
		const s = getComputedStyle(el), r = getComputedStyle(row);
		return {
			eyebrowMargin: s.margin, rowHeight: row.getBoundingClientRect().height,
			rowDisplay: r.display, rowAlign: r.alignItems, headLH: getComputedStyle(row.parentElement).lineHeight,
			sheets: [...document.styleSheets].map((x) => x.href || 'inline').filter(Boolean),
		};
	});
	console.log(JSON.stringify(metrics, null, 2));
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
