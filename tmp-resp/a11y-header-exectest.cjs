'use strict';

const { chromium } = require('playwright');
const { openPage } = require('./lib/target.cjs');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const slug of ['privacy-policy', 'cookie-policy', 'accessibility-statement']) {
			const { page, done } = await openPage(browser, { path: `/${slug}/`, lang: 'en', width: 1280, waitFor: 'main' });
			const cdp = await page.context().newCDPSession(page);
			await cdp.send('Runtime.enable');
			let stop = null;
			cdp.on('Runtime.executionContextCreated', (e) => {
				if (!e.context.auxData?.isDefault && e.context.name === '' && !stop) stop = e.context.id;
			});
			await page.reload({ waitUntil: 'domcontentloaded' });
			await page.waitForTimeout(1500);
			const out = { slug, contexts: [], opacity: await page.evaluate(() => getComputedStyle(document.querySelector('[data-sr]')).opacity) };
			await cdp.send('Runtime.evaluate', {
				expression: `Array.from(document.querySelectorAll('script[type=module]')).map(s => s.src).filter(s => s.includes('${slug}') || s.includes('privacy-policy'))`,
				returnByValue: true,
			}).then((r) => { out.moduleUrls = r.result.value; });
			await done();
			console.log(out);
		}
	} finally {
		await browser.close();
	}
}

main().catch((e) => { console.error(e); process.exit(1); });
