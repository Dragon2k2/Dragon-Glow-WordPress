/* Measure the actual visual footprint of the Halo Glow behind the active
   primary-nav item: compare a screenshot with the glow/halo enabled against
   one with both disabled, then report the bounding box and total intensity
   of changed pixels. Used to match the theme to demo #3 objectively.

   Run: node tmp-resp/nav-active-styles/measure-glow.cjs
*/
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const sharp = require('sharp');
const { openPage } = require('../lib/target.cjs');

const OUT = path.resolve(__dirname, 'glow-shots');
fs.mkdirSync(OUT, { recursive: true });

async function diffBox(onFile, offFile, threshold = 6) {
	const a = sharp(onFile).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
	const b = sharp(offFile).raw().ensureAlpha().toBuffer({ resolveWithObject: true });
	const [A, B] = await Promise.all([a, b]);
	const { width: w, height: h, channels: ch } = A.info;
	let minX = w, minY = h, maxX = -1, maxY = -1, changed = 0, total = 0, maxDelta = 0;
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const i = (y * w + x) * ch;
			const d = Math.max(
				Math.abs(A.data[i] - B.data[i]),
				Math.abs(A.data[i + 1] - B.data[i + 1]),
				Math.abs(A.data[i + 2] - B.data[i + 2]),
			);
			if (d >= threshold) {
				changed++;
				total += d;
				if (d > maxDelta) maxDelta = d;
				if (x < minX) minX = x;
				if (x > maxX) maxX = x;
				if (y < minY) minY = y;
				if (y > maxY) maxY = y;
			}
		}
	}
	return {
		box: maxX >= 0 ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } : null,
		changedPx: changed,
		avgDelta: changed ? +(total / changed).toFixed(1) : 0,
		maxDelta,
	};
}

async function measureDemo(browser) {
	const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
	await page.goto('file:///' + path.resolve(__dirname, 'index.html').replace(/\\/g, '/'));
	await page.waitForTimeout(300);
	const el = page.locator('.s3 li.is-active');
	const box = await el.boundingBox();
	const clip = { x: Math.floor(box.x - 40), y: Math.floor(box.y - 30), width: Math.ceil(box.width + 80), height: Math.ceil(box.height + 60) };
	await page.screenshot({ path: path.join(OUT, 'demo-on.png'), clip });
	await page.evaluate(() => {
		const st = document.createElement('style');
		st.id = 'dg-glow-off';
		st.textContent = '.s3 li.is-active a::before { opacity: 0 !important; } .s3 li.is-active a { text-shadow: none !important; }';
		document.head.appendChild(st);
	});
	await page.waitForTimeout(100);
	await page.screenshot({ path: path.join(OUT, 'demo-off.png'), clip });
	const m = await diffBox(path.join(OUT, 'demo-on.png'), path.join(OUT, 'demo-off.png'));
	await page.close();
	return { clip, box, label: 'demo-s3', ...m };
}

async function measureLive(browser) {
	const { page, done } = await openPage(browser, { path: '/shop/', width: 1280, waitFor: '.dg-nav-primary' });
	await page.waitForTimeout(350);
	const el = page.locator('.dg-nav-primary li.current-menu-item');
	const box = await el.boundingBox();
	const clip = { x: Math.floor(box.x - 40), y: Math.floor(box.y - 30), width: Math.ceil(box.width + 80), height: Math.ceil(box.height + 60) };
	await page.screenshot({ path: path.join(OUT, 'live-on.png'), clip });
	await page.evaluate(() => {
		const st = document.createElement('style');
		st.id = 'dg-glow-off';
		st.textContent = '.dg-nav-primary li.current-menu-item a::before { opacity: 0 !important; } .dg-nav-primary li.current-menu-item a { text-shadow: none !important; }';
		document.head.appendChild(st);
	});
	await page.waitForTimeout(100);
	await page.screenshot({ path: path.join(OUT, 'live-off.png'), clip });
	const m = await diffBox(path.join(OUT, 'live-on.png'), path.join(OUT, 'live-off.png'));
	await done();
	return { clip, box, label: 'live-shop', ...m };
}

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	try {
		const demo = await measureDemo(browser);
		const live = await measureLive(browser);
		console.log(JSON.stringify({ demo, live }, null, 2));
	} finally {
		await browser.close();
	}
})();
