'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'terms-of-service', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: '.dg-js' });
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Debugger.enable');
			const mods = [];
			cdp.on('Debugger.scriptParsed', (e) => { if (e.url.includes('+esm')) mods.push({ id: e.scriptId, url: e.url }); });
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1500);
			const esmIds = mods.map((m) => m.id);
			console.log(slug, 'esm scripts', mods.length, 'opacity', await page.evaluate(() => getComputedStyle(document.querySelector('[data-sr]')).opacity));
			for (const id of esmIds) {
				try {
					const r = await cdp.send('Debugger.getScriptSource', { scriptId: id });
					console.log('   ', id, 'len', r.scriptSource.length, JSON.stringify(r.scriptSource.slice(0, 120)));
				} catch {}
			}
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });
