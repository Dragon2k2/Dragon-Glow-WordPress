/* Enumerate the fatal-error SURFACE when WooCommerce is deactivated.

   A PHP fatal stops execution at the first error, so a single page load only
   reveals one problem at a time. This walks every public page and records the
   fatal it hits (file + line + function), then the caller fixes it and re-runs
   until the list is empty. That is the RED->GREEN loop for "theme must work
   with WooCommerce on and off" (CLAUDE.md §F).

   Run: node tmp-resp/lib/wc-off-surface.cjs
   (Assumes WooCommerce is currently OFF in the local DB.) */
'use strict';

const fs = require('fs');
const { chromium } = require('playwright');
const { baseURL, openPage } = require('./target.cjs');

const LOG = 'C:\\xampp\\apache\\logs\\error.log';

const PAGES = [
	['home', '/'],
	['shop', '/shop/'],
	['cart', '/cart/'],
	['checkout', '/checkout/'],
	['my-account', '/my-account/'],
	['contact', '/contact/'],
	['faq', '/faq/'],
	['our-story', '/our-story/'],
	['shipping-returns', '/shipping-returns/'],
	['order-tracking', '/order-tracking/'],
];

function logSize() {
	try {
		return fs.statSync(LOG).size;
	} catch {
		return 0;
	}
}

function newLogLines(from) {
	try {
		const buf = fs.readFileSync(LOG);
		return buf.slice(from).toString('utf8');
	} catch {
		return '';
	}
}

const FATAL = /PHP Fatal error:\s+Uncaught Error:\s+Call to undefined function (\w+)\(\) in (.+?) on line (\d+)/;

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	const results = [];

	console.log(`base: ${baseURL}\n`);

	for (const [name, p] of PAGES) {
		const before = logSize();
		let status = null;
		try {
			const { page, done } = await openPage(browser, { path: p, width: 1280, waitFor: null, timeout: 25000 });
			// page.goto() does not throw on HTTP errors, so read the real status
			// from the response that produced this document.
			status = await page.evaluate(() => performance.getEntriesByType('navigation')[0]?.responseStatus ?? null);
			if (status === null) status = 200;
			await done();
		} catch (e) {
			status = (e.message.match(/status code (\d+)/) || [])[1] || 'ERR';
		}

		const fresh = newLogLines(before);
		const hits = [...fresh.matchAll(new RegExp(FATAL.source, 'g'))].map((m) => ({
			fn: m[1],
			file: m[2].split(/dragon-glow[\\/]/).pop().replace(/\\\\/g, '/'),
			line: +m[3],
		}));

		results.push({ name, path: p, status, hits });

		const label = String(status).padEnd(4);
		if (hits.length) {
			const h = hits[0];
			console.log(`  ${name.padEnd(18)} ${label}  FATAL ${h.fn}()  ${h.file}:${h.line}`);
		} else {
			console.log(`  ${name.padEnd(18)} ${label}  ok`);
		}
	}

	await browser.close();

	// Unique problems, in first-seen order.
	const seen = new Set();
	const unique = [];
	for (const r of results) {
		for (const h of r.hits) {
			const k = `${h.file}:${h.line}:${h.fn}`;
			if (seen.has(k)) continue;
			seen.add(k);
			unique.push({ ...h, pages: [r.name] });
		}
	}
	for (const u of unique) {
		u.pages = results.filter((r) => r.hits.some((h) => `${h.file}:${h.line}:${h.fn}` === `${u.file}:${u.line}:${u.fn}`)).map((r) => r.name);
	}

	console.log(`\n--- ${unique.length} distinct fatal(s) ---`);
	for (const u of unique) console.log(`  ${u.fn}()  ${u.file}:${u.line}   [${u.pages.join(', ')}]`);

	const broken = results.filter((r) => r.status !== 200).length;
	console.log(broken === 0 ? '\nPASS — every page returns 200 with WooCommerce off.' : `\nFAIL — ${broken}/${results.length} pages fatal with WooCommerce off.`);
	process.exit(broken === 0 ? 0 : 1);
})();
