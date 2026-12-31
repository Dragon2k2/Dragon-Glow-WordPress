'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
const templates = {
    'shipping-returns': 'sr', faq: 'faq', 'gift-cards': 'gift', 'help-center': 'hc',
    'our-story': 'story', 'our-ingredients': 'oi', sustainability: 'sus', careers: 'careers',
    'privacy-policy': 'privacy', 'terms-of-service': 'terms', 'cookie-policy': 'cookie',
    'accessibility-statement': 'accessibility',
};
if (!['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname)) throw Error('Local only');
const widths = [320, 639, 640, 767, 768, 1023, 1024, 1279, 1280, 1440];
const measure = () => {
    const main = document.querySelector('main');
    const overflow = Math.max(document.documentElement.scrollWidth - innerWidth, main.scrollWidth - main.clientWidth);
    const clipped = [...main.querySelectorAll('h1,h2,h3,button')].filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 2 && ['hidden','clip'].includes(getComputedStyle(el).overflowX)).map(el => el.className);
    return { overflow, clipped };
};
async function verify(browser, slug, lang) {
    const errors = [];
    const {page, done} = await openPage(browser, {path: `/${slug}/`, lang, reducedMotion: lang === 'de' ? 'reduce' : 'no-preference'});
    try {
        for (const e of await page.pageErrors()) errors.push(e.message);
        page.on('pageerror', e => errors.push(e.message));
        for (const msg of await page.consoleMessages()) {
            if (msg.type() === 'error' && !msg.text().includes('ERR_FAILED')) errors.push(msg.text());
        }
        const main = page.locator(`main.dg-${templates[slug]}`);
        if (await main.count() !== 1) throw Error(`Wrong template: ${await page.title()}`);
        const state = await page.evaluate(({slug,lang}) => {
            const css = [...document.styleSheets].find(s => s.href?.includes(`/${slug}.css?`));
            const bad = [...document.querySelectorAll('[class]')].flatMap(el => [...el.classList]).filter(c => /^(?:(?:sm|md|lg|xl|hover|focus):|grid-cols-|items-center$|flex$|hidden$|rounded-full$|text-primary$|bg-primary$)/.test(c));
            return {css: css && new URL(css.href).searchParams.get('ver'), locale:document.documentElement.lang.startsWith(lang), framework:!!window.tailwind || performance.getEntriesByType('resource').some(r=>/tailwindcss/i.test(r.name)), bad:[...new Set(bad)], heading:!!document.querySelector('main h1')};
        },{slug,lang});
        if (new URL(page.url()).pathname.split('/').filter(Boolean).pop() !== slug) errors.push('redirect');
        if (!state.css || !state.locale || state.framework || state.bad.length || !state.heading) errors.push(state);
        const rows = await sweepWidths(page, widths, measure);
        const failures = rows.filter(r => r.overflow > 1 || r.clipped.length);
        if (failures.length) errors.push(failures);
        await main.locator('h1').first().evaluate(el => {
            el.dataset.auditOriginal = el.innerHTML;
            const label = el.textContent.trim();
            el.textContent = label + ' ' + label.slice(0, Math.ceil(label.length * 0.4));
        });
        const stress = await sweepWidths(page, [320, 768, 1024], measure);
        if (stress.some(r => r.overflow > 1 || r.clipped.length)) errors.push({stress});
        await main.locator('h1').first().evaluate(el => {
            el.innerHTML = el.dataset.auditOriginal;
            delete el.dataset.auditOriginal;
        });
        await page.setViewportSize({width:1440,height:1000});
        const toggle = main.locator('button[aria-expanded="false"][aria-controls]:visible').first();
        let action = '-';
        if (await toggle.count()) {
            // Pin the element: after opening, it no longer matches [aria-expanded=false].
            const button = await toggle.elementHandle();
            await button.click({timeout:3500});
            action = await button.getAttribute('aria-expanded');
            if (action !== 'true') errors.push('toggle');
            await button.click({timeout:3500});
            if (await button.getAttribute('aria-expanded') !== 'false') errors.push('close');
        }
        console.log(slug,lang,state.css,action,errors.length ? JSON.stringify(errors).slice(0,400) : 'OK');
        if (errors.length) process.exitCode=1;
    } finally { await done(); }
}
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try {
        for(const slug of Object.keys(templates)) {
            if(process.argv.length>2 && !process.argv.slice(2).includes(slug)) continue;
            for(const lang of ['en','de']) {
                try { await verify(browser,slug,lang); }
                catch(error) { console.error(slug,lang,error.message.slice(0,180)); process.exitCode=1; }
            }
        }
    } finally { await browser.close(); }
})();
