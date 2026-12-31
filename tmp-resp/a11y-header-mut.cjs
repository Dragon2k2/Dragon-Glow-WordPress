'use strict';

const { chromium } = require('playwright');
const { urlFor } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
		const page = await context.newPage();
		await page.goto(urlFor({ path: '/accessibility-statement/', lang: 'en' }), { waitUntil: 'domcontentloaded' });
		const res = await page.evaluate(async () => {
			const { animate } = await import('https://cdn.jsdelivr.net/npm/motion@11/+esm');
			const el = document.querySelector('[data-sr]');
			const c = animate(el, { opacity: [0, 1], y: [22, 0] }, { duration: 0.6, ease: [0.16, 1, 0.3, 1] });
			const a = c.animations[0];
			const ev = [];
			const mo = new MutationObserver((recs) => ev.push(['mut', recs.map((r) => r.attributeName), el.getAttribute('style')]));
			mo.observe(el, { attributes: true, attributeFilter: ['style'] });
			const onFrame = [];
			let raf;
			function tick() { onFrame.push(el.getAttribute('style')); raf = requestAnimationFrame(tick); }
			raf = requestAnimationFrame(tick);
			await new Promise((r) => setTimeout(r, 750));
			cancelAnimationFrame(raf);
			mo.disconnect();
			return { evCount: ev.length, evFirst: ev.slice(0, 3), frames: onFrame.length, frameFirst: onFrame.slice(0, 3), end: el.getAttribute('style'), opacity: getComputedStyle(el).opacity };
		});
		console.log('RESULT', JSON.stringify(res, null, 1));
		await context.close();
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });
