'use strict';

const { chromium } = require('playwright');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
		await page.goto('http://localhost/wordpress-6.8.3-vi/wordpress/accessibility-statement/?dg_lang=de');
		const r = await page.evaluate(() => {
			const s = document.createElement('style');
			s.textContent = '.myprobe::-webkit-scrollbar { width: 8px !important; background: red !important; } .myprobe::-webkit-scrollbar-thumb { background: blue !important; }';
			document.head.appendChild(s);
			const d = document.createElement('div');
			d.className = 'myprobe';
			d.style.height = '100px';
			d.style.width = '200px';
			d.style.overflowY = 'auto';
			const inner = document.createElement('div');
			inner.style.height = '400px';
			d.appendChild(inner);
			document.body.appendChild(d);
			const out = {
				w: getComputedStyle(d, '-webkit-scrollbar').width,
				bg: getComputedStyle(d, '-webkit-scrollbar').backgroundColor,
				thumb: getComputedStyle(d, '-webkit-scrollbar-thumb').backgroundColor,
			};
			d.remove();
			return out;
		});
		console.log(JSON.stringify(r, null, 2));
	} finally {
		await browser.close();
	}
}
main().catch((e) => { console.error(e); process.exit(1); });
