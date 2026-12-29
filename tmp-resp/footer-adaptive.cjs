'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320, 350, 360, 375, 390, 430, 480, 540, 639, 640, 767, 768, 800, 820, 960, 1023, 1024, 1050, 1099, 1100, 1152, 1200, 1279, 1280, 1440, 1920];

function measure() {
    const footer = document.querySelector('.footer-main');
    const columns = [...footer.querySelectorAll('.dg-footer-column')];
    const issues = new Set();
    const stress = footer.hasAttribute('data-stress');
    const mobile = innerWidth < 768;
    if (footer.scrollWidth > footer.clientWidth + 1) issues.add('footer overflow');
    if (new Set(columns.map(c => c.offsetTop)).size !== (mobile ? 3 : 1)) issues.add('column rows');
    for (const column of columns) {
        const box = column.getBoundingClientRect();
        const heading = column.querySelector('h5');
        if (column.scrollWidth > column.clientWidth + 1) issues.add('column overflow');
        for (const link of column.querySelectorAll('a')) {
            const rect = link.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(link);
            const lines = [...range.getClientRects()];
            if (!stress && lines.length > 1) issues.add('wrap: ' + link.textContent);
            if (lines.some(r => r.right > box.right + 1 || r.left < box.left - 1)) issues.add('text outside column');
            const active = link.matches('[aria-current="page"]');
            const shift = active ? 13 : 0;
            const expected = mobile ? box.left + (box.width - rect.width) / 2 : heading.getBoundingClientRect().left;
            if (Math.abs(rect.left - shift - expected) > 1) issues.add('alignment');
            if (active && getComputedStyle(link, '::before').opacity !== '1') issues.add('missing dot');
        }
    }
    return { issues: [...issues].join(', '), size: getComputedStyle(columns[0].querySelector('a')).fontSize };
}

setTimeout(() => process.exit(2), 150000).unref();
(async () => {
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
        for (const lang of ['en', 'de']) {
            const { page, done } = await openPage(browser, { path: '/faq/', lang, reducedMotion: lang === 'de' ? 'reduce' : 'no-preference' });
            page.setDefaultTimeout(5000);
            const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            await page.evaluate(() => document.fonts.ready);
            const footer = page.locator('.footer-main');
            const version = await page.locator('link[href*="/footer.css"]').getAttribute('href');
            console.log(lang, version, await footer.locator('.dg-footer-meta').innerText());
            assert.match(await footer.locator('.dg-footer-meta__lang').innerText(), lang === 'de' ? /^Deutsch/ : /^English/);
            assert.equal(await footer.locator('.dg-footer-link[aria-current="page"]').count(), 1);
            for (const mode of ['normal', 'active', 'stress']) {
                if (mode === 'active') {
                    // Exercise each label at its widest weight and full nudge simultaneously.
                    await footer.locator('.dg-footer-link').evaluateAll(links => links.forEach(el => el.setAttribute('aria-current', 'page')));
                    await page.waitForTimeout(500);
                }
                if (mode === 'stress') await footer.evaluate(root => {
                    root.setAttribute('data-stress', '');
                    for (const el of root.querySelectorAll('.dg-footer-link,h5,.dg-footer-description,.dg-footer-bottom p,.dg-footer-meta__lang')) {
                        el.textContent = 'LongTranslatedWordWithoutBreaks'.repeat(3);
                    }
                });
                const rows = await sweepWidths(page, widths, measure);
                const failures = rows.filter(row => row.issues);
                console.log(mode, rows.length, 'failed:', failures.map(r => r.width), [...new Set(failures.map(r => r.issues))], [...new Set(rows.map(r => r.size))]);
                if (failures.length) process.exitCode = 1;
                if (mode === 'normal') {
                    const link = footer.locator('.dg-footer-link:not([aria-current])').first();
                    await link.hover();
                    await page.waitForFunction(() => getComputedStyle(document.querySelector('.dg-footer-link:hover'), '::before').opacity === '1');
                    if (lang === 'de') assert.equal(await link.evaluate(el => getComputedStyle(el).transitionDuration), '0s');
                    await page.mouse.move(0, 0);
                    await link.focus();
                    await page.keyboard.press('Tab');
                    assert.equal(await footer.locator('.dg-footer-link:focus-visible').count(), 1);
                    await page.evaluate(() => document.activeElement.blur());
                    await page.waitForTimeout(500);
                }
            }
            assert.deepEqual(errors, []);
            await done();
        }
    } finally { await browser.close(); }
})();
