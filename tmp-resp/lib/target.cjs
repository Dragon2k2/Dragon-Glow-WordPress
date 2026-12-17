/* Shared Playwright target resolver — one place that decides WHERE a harness
   points, so no harness ever hard-codes the live host again.

   Why this exists: 254 of the scripts in tmp-resp/ had
   `https://dragonglow.freehosting.dev` baked in literally, and 129 of them call
   p.goto() inside a loop. Running those against free shared hosting produced
   bursts of concurrent PHP entry processes, which is what got the account
   suspended. Point them at a local WordPress and the whole class of problem
   disappears.

   Usage in a harness:

       const { baseURL, openPage } = require('../lib/target.cjs');

       const browser = await chromium.launch({ channel: 'chrome', headless: true });
       const { page, done } = await openPage(browser, { lang: 'de', width: 1280 });
       // ... measure ...
       await done();

   Point it somewhere else for a one-off run:

       DG_BASE=http://localhost/wordpress-6.8.3-vi/wordpress node tmp-resp/foo.cjs

   `openPage` also strips the two load patterns that caused the suspension:
   no cache-busting query (so the server can cache), and images/analytics are
   aborted (fewer hits per load).
*/
'use strict';

const DEFAULT_BASE = 'http://localhost/wordpress-6.8.3-vi/wordpress';

/* Trailing slash normalised so callers can always do `${baseURL}/?dg_lang=…`. */
function resolveBase() {
	const raw = process.env.DG_BASE || DEFAULT_BASE;
	return raw.replace(/\/+$/, '');
}

const baseURL = resolveBase();

/* Append ?dg_lang= without clobbering an existing query string. */
function urlFor({ lang, path = '/', query } = {}) {
	const u = new URL(baseURL + path);
	if (lang) u.searchParams.set('dg_lang', lang);
	if (query) for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
	// Deliberately NOT adding cb=Date.now(): cache-busting every load was the
	// single biggest hit multiplier in the old harnesses.
	return u.toString();
}

const ABORT_URL = /analytics|gtag|googletagmanager|facebook\.net|doubleclick|hotjar|clarity\.ms/i;

async function openPage(browser, opts = {}) {
	const {
		lang,
		width = 1280,
		height = 1000,
		path,
		query,
		deviceScaleFactor = 1,
		reducedMotion = null,
		blockImages = true,
		waitFor = null,
		timeout = 30000,
		styles = [],
	} = opts;

	const context = await browser.newContext({
		viewport: { width, height },
		deviceScaleFactor,
		reducedMotion: reducedMotion || 'no-preference',
	});

	const page = await context.newPage();

	await page.route('**/*', (route) => {
		const req = route.request();
		if (ABORT_URL.test(req.url())) return route.abort();
		if (blockImages && req.resourceType() === 'image') return route.abort();
		return route.continue();
	});

	await page.goto(urlFor({ lang, path, query }), {
		waitUntil: 'domcontentloaded',
		timeout,
	});

	if (waitFor) await page.waitForSelector(waitFor, { state: 'attached', timeout });

	// Inject on-disk CSS when a harness wants the working-tree build without
	// waiting for the host to re-cache. Same technique the older harnesses used
	// against the live site — but here the host is local, so it is just a
	// convenience, not a workaround.
	for (const css of styles) await page.addStyleTag({ content: css });

	await page.evaluate(() => document.fonts.ready);

	const done = async () => {
		await context.close();
	};

	return { context, page, done };
}

/* Resize in place instead of reloading — the cheapest possible sweep. A
   9-viewport pass on one page load is 1 request, versus 9 with the old
   per-viewport goto() pattern. */
async function sweepWidths(page, widths, measure, { settle = 60 } = {}) {
	const rows = [];
	for (const width of widths) {
		await page.setViewportSize({ width, height: page.viewportSize().height });
		await page.waitForTimeout(settle);
		rows.push({ width, ...(await page.evaluate(measure)) });
	}
	return rows;
}

module.exports = { baseURL, urlFor, openPage, sweepWidths, DEFAULT_BASE };
