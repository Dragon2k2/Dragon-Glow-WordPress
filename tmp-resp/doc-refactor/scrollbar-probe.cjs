'use strict';

const { chromium } = require('playwright');

async function main() {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		for (const width of [390, 700]) {
			const page = await browser.newPage({ viewport: { width, height: 900 } });
			await page.goto('http://localhost/wordpress-6.8.3-vi/wordpress/accessibility-statement/?dg_lang=de');
			const res = await page.evaluate(() => {
				const mk = (cls) => {
					const d = document.createElement('div');
					d.className = cls;
					d.style.height = '100px';
					d.style.width = '200px';
					d.style.overflowY = 'auto';
					const inner = document.createElement('div');
					inner.style.height = '400px';
					d.appendChild(inner);
					document.body.appendChild(d);
					const r = {
						webkitWidth: getComputedStyle(d, '-webkit-scrollbar').width,
						thumb: getComputedStyle(d, '-webkit-scrollbar-thumb').backgroundColor,
						track: getComputedStyle(d, '-webkit-scrollbar-track').backgroundColor,
						scrollColor: getComputedStyle(d).scrollbarColor,
					};
					d.remove();
					return r;
				};
				return {
					plain: mk('plain-test'),
					root: mk('dg-scrollbar'),
					compact: mk('dg-scrollbar--compact'),
					tablet: mk('dg-scrollbar--tablet'),
					tabletDbl: mk('dg-scrollbar--tablet dg-scrollbar--tablet'),
				};
			});
			console.log(width + 'px', JSON.stringify(res, null, 2));
			await page.close();
		}
	} finally {
		await browser.close();
	}
}
main().catch((e) => { console.error(e); process.exit(1); });
