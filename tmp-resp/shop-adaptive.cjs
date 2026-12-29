'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
if (new URL(baseURL).hostname !== 'localhost') throw Error('Local only');
setTimeout(() => process.exit(2), 120000).unref();

function measure() {
    const $ = s => document.querySelector(s);
    const copy = $('.dg-shop-hero__copy');
    const title = copy.querySelector('h1');
    const grid = $('#dg-product-grid');
    const pager = $('.dg-shop-pagination__row');
    const rect = e => e.getBoundingClientRect();
    const bad = [];
    const bounds = rect(copy);
    const actions = [...copy.querySelectorAll('a')];
    for (const e of [title, ...actions]) {
        if (rect(e).right > bounds.right + 1 || e.scrollWidth > e.clientWidth + 1) bad.push(e.tagName);
    }
    if (rect(copy).height > rect($('#dg-shop-hero')).height + 1) bad.push('cropped');
    if (pager && (rect(pager).left < 0 || rect(pager).right > innerWidth || pager.scrollWidth > pager.clientWidth + 1)) bad.push('pager');
    if (pager && Math.abs(rect(pager.firstElementChild).top-rect(pager.lastElementChild).top)>2) bad.push('pager rows');
    if (grid.scrollWidth > grid.clientWidth + 1) bad.push('grid');
    const range = document.createRange();
    range.selectNodeContents(actions[0]);
    return {font:getComputedStyle(title).fontSize, lines:range.getClientRects().length, buttons:actions.map(a=>a.offsetWidth).join('/'), pager: pager?.offsetWidth, cols:getComputedStyle(grid).gridTemplateColumns.split(' ').length, bad:bad.join(',')};
}

(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/shop/',lang,width:1440});
            page.on('pageerror', e => { console.error(e.message); process.exitCode=1; });
            await page.emulateMedia({reducedMotion:'reduce'});
            await page.evaluate(() => document.fonts.ready);
            console.log(page.url(), await page.evaluate(() => ({
                css: document.querySelector('link[href*="shop.css"]').href,
                products: document.querySelectorAll('#dg-product-grid .dg-product-card').length,
                sort: document.querySelectorAll('select[name="orderby"] option').length,
            })));
            const trigger = page.locator('#dg-shop-filter-trigger');
            await trigger.click({timeout:5000});
            await page.waitForSelector('#dg-shop-filter-trigger[aria-expanded="true"]',{timeout:3000});
            await page.keyboard.press('Escape');
            await page.waitForSelector('#dg-shop-filter-trigger[aria-expanded="false"]',{timeout:3000});
            console.log('Filter opened and closed');
            const rows = await sweepWidths(page,[320,360,375,390,430,480,540,600,639,640,641,767,768,820,1023,1024,1100,1279,1280,1440],measure);
            console.table(rows.filter(r=>r.bad || [320,390,480,639,640,768,1024,1440].includes(r.width)));
            const stressed = await page.evaluate(()=>{
                for(const el of document.querySelectorAll('.dg-shop-hero__copy i,.dg-shop-hero__copy .btn-luxury--filled')) el.append('LongTranslationWithoutSpaces');
                return document.querySelector('.dg-shop-hero__copy i').textContent;
            });
            if (!stressed) throw Error('Missing title');
            const extra = await sweepWidths(page,[320,390,640,768,1024,1440],measure);
            console.log('Stress failures:',extra.filter(r=>r.bad).map(r=>[r.width,r.bad]));
            if([...rows,...extra].some(r=>r.bad)) process.exitCode=1;
            await done();
        }
    } finally { await browser.close(); }
})();
