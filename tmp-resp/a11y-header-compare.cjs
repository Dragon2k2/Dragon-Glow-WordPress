'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'terms-of-service', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: 'main' });
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Runtime.enable');
			const scripts = [];
			cdp.on('Runtime.executionContextCreated', (e) => scripts.push({ type: 'context', id: e.context.id, name: e.context.name, aux: e.context.auxData }));
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1800);
			const state = await page.evaluate(() => {
				const h = document.querySelector('[data-sr]');
				return h ? { cls: h.className, opacity: getComputedStyle(h).opacity, inline: h.getAttribute('style') } : null;
			});
			console.log(slug, 'STATE', state, 'CONTEXTS', scripts.length);
			for (const s of scripts) console.log('   ', s.type, s.id, s.name, s.aux?.isDefault ? 'default' : s.aux);
			await done();
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });
