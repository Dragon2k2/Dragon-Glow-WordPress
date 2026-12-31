'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert(['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname));
const pages = ['privacy-policy', 'terms-of-service', 'cookie-policy', 'accessibility-statement'];
const widths = [320, 639, 640, 641, 768, 1023, 1024, 1100, 1279, 1280, 1440];

async function verify(page) {
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const button = page.locator('[data-dg-toc] button');
    const list = page.locator('[data-dg-toc] [role=listbox]');
    const input = page.locator('[data-dg-doc-scope] input[type=search], [data-dg-doc-scope] input[type=text]').first();
    await button.waitFor();
    assert.equal(await page.locator('link[href*="document-toc.css?ver=1.22.06"],script[src*="document-toc.js?ver=1.22.06"]').count(), 2);
    assert(await list.locator('a').evaluateAll(links => links.length > 0 && links.every(link => document.getElementById(link.hash.slice(1)))));
    await button.press('ArrowDown');
    await list.waitFor();
    await page.keyboard.press('End');
    assert(await list.locator('a').last().evaluate(a => a === document.activeElement));
    await page.keyboard.press('Escape');
    assert(await button.evaluate(b => b === document.activeElement && b.getAttribute('aria-expanded') === 'false'));
    await button.click();
    for (const key of ['Home', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'Enter']) await page.keyboard.press(key);
    await list.waitFor({state:'hidden'});
    await page.waitForFunction(() => {
        const link = document.querySelector('.dg-document-toc__nav-link.is-active');
        const section = document.getElementById(location.hash.slice(1));
        return section && link.hash === location.hash && link === document.querySelectorAll('.dg-document-toc__nav-link')[1] && Math.abs(section.getBoundingClientRect().top - document.querySelector('.glass-nav').offsetHeight) < 3;
    });
    await input.fill('ZZZNoMatchingSection999');
    await button.waitFor({state:'hidden'});
    assert.equal(await page.locator('.dg-document-toc:visible').count(), 0);
    const title = await list.locator('a').nth(1).evaluate(a => a.textContent.replace(/^\d+\.\s*/,''));
    await input.fill(title);
    await button.waitFor();
    await button.click();
    assert(await list.locator('li:visible').count() > 0);
    await page.keyboard.press('Escape');
    await input.fill('');
    await page.waitForFunction(() => !document.querySelector('[data-dg-filter-toc][hidden]'));
    for (const stress of [false,true]) {
        if (stress) await page.evaluate(() => {
            for (const link of document.querySelectorAll('.dg-document-toc a')) link.append(' ExtraLongUnbrokenTranslatedLabel'.repeat(2));
        });
        const rows = await sweepWidths(page, widths, () => {
            const btn = document.querySelector('[data-dg-toc] button');
            const sidebar = document.querySelector('.dg-document-toc--desktop');
            scrollTo({top:0,behavior:'instant'});
            const start = btn.getBoundingClientRect().top;
            scrollTo({top:start+600,behavior:'instant'});
            const end = btn.getBoundingClientRect();
            const ok = innerWidth < 1024 ? end.width && end.bottom < 0 && Math.abs(start-end.top-scrollY)<1 && !sidebar.offsetWidth : !end.width && sidebar.offsetWidth && getComputedStyle(sidebar).position === 'sticky';
            scrollTo({top:0,behavior:'instant'});
            const clipped = [...document.querySelectorAll('.dg-document-toc, .dg-document-toc a, .dg-document-toc button')].some(el => el.offsetWidth && el.scrollWidth > el.clientWidth+1);
            return {ok,clipped,overflow:document.documentElement.scrollWidth-innerWidth};
        });
        assert.deepEqual(rows.filter(r => !r.ok || r.clipped || r.overflow > 1), []);
    }
    await page.locator('.dg-document-toc__nav-link').nth(2).click();
    await page.waitForFunction(() => document.querySelector('.dg-document-toc__nav-link.is-active').hash === location.hash);
    assert.deepEqual(errors, []);
}

(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for (const slug of pages) for (const lang of ['en','de']) {
            const {page, done} = await openPage(browser, {path:`/${slug}/`, lang, width:320, reducedMotion:lang==='de'?'reduce':'no-preference'});
            try {
                await verify(page);
                console.log(slug, lang, 'PASS');
            } catch (error) {
                console.error(slug, lang, error.message, error.stack.split('\n').find(l=>l.includes('verify (')), await page.evaluate(() => {
                    const target = document.getElementById(location.hash.slice(1));
                    return {hash:location.hash, top:target?.getBoundingClientRect().top, heading:target?.querySelector('h2')?.getBoundingClientRect().top, margin:target && getComputedStyle(target).scrollMarginTop, header:document.querySelector('.glass-nav').getBoundingClientRect().bottom, active:document.querySelector('.dg-document-toc__nav-link.is-active')?.hash};
                }));
                process.exitCode = 1;
            } finally { await done(); }
        }
    } finally { await browser.close(); }
})();
