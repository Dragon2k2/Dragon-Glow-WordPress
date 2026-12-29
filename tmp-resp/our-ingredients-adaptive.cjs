'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,767,768,820,1023,1024,1100,1152,1279,1280,1440];
setTimeout(() => process.exit(2), 90000).unref();
function measure() {
    const root = document.querySelector('[data-page="our-ingredients"]');
    const get = name => root.querySelector('.dg-oi-'+name);
    const issues = new Set();
    for (const e of root.querySelectorAll('h1,h2,h3,p,.dg-oi-hero-inner,.dg-oi-signature-inner,.dg-oi-ingredients-grid,.dg-oi-traceable-content,.dg-oi-leave-out-inner,.dg-oi-btn,.dg-oi-outro-inner')) {
        if (e.clientWidth && e.scrollWidth>e.clientWidth+1) issues.add(e.classList[0] || e.tagName);
    }
    if(root.scrollWidth>root.clientWidth+1) issues.add('page');
    for(const [name,n] of [['hero-inner',2],['signature-inner',2],['ingredients-grid',3],['leave-out-items',3]]) {
        const expected = innerWidth >= (name==='leave-out-items'?640:768) ? n : 1;
        if(getComputedStyle(get(name)).gridTemplateColumns.split(' ').length!==expected) issues.add(name);
    }
    const lines = e => Math.round(e.clientHeight/parseFloat(getComputedStyle(e).lineHeight));
    const buttons = [...root.querySelectorAll('.dg-oi-btn__label')].map(lines);
    return {issues:[...issues].join(','),buttons,hero:lines(get('hero-headline')),trace:lines(get('traceable-headline')),tile:Math.max(...[...root.querySelectorAll('.dg-oi-leave-out-item-text')].map(lines)),col:get('hero-headline').clientWidth};
}
(async()=>{
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for(const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/our-ingredients/',lang,width:1440,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(6000);
            page.on('pageerror',e=>{console.error(e.message);process.exitCode=1;});
            page.on('console',m=>{if(m.type()==='error' && !m.text().includes('ERR_FAILED')) console.warn(m.text());});
            await page.evaluate(()=>document.fonts.ready);
            console.log(page.url(),await page.evaluate(()=>[document.querySelector('link[href*="/our-ingredients.css"]').href,...Array.from(document.querySelectorAll('.dg-oi-hero-headline,.dg-oi-traceable-headline,.dg-oi-leave-out-item-text,.dg-oi-btn__label'),e=>e.innerText)]));
            await page.locator('a[href="#traceable"]').click();
            await page.waitForFunction(()=>Math.abs(document.querySelector('#traceable').getBoundingClientRect().top)<90);
            const rows = await sweepWidths(page,widths,measure);
            console.log('width:hero:trace:tile:buttons:column',rows.map(r=>[r.width,r.hero,r.trace,r.tile,r.buttons.join('/'),r.col].join(':')).join(' '));
            for (const r of rows) {
                assert.equal(r.hero,r.width<768?1:2,`Hero at ${r.width}`);
                assert.deepEqual(r.buttons,[1,1],`Actions at ${r.width}`);
                assert.equal(r.trace,1,`Traceability at ${r.width}`);
            }
            await page.evaluate(()=>{
                for(const el of document.querySelectorAll('[data-page="our-ingredients"] :is(h1,h2,h3,p,.dg-oi-btn__label,.dg-oi-traceable-country)')) el.append(' LongTranslatedWordWithoutBreaksForLayoutVerification');
            });
            const stress = await sweepWidths(page,[320,390,640,768,1024,1440],measure);
            for(const group of [rows,stress]) {
                const issues = [...new Set(group.map(r=>r.issues).filter(Boolean))];
                console.log(group===rows?'normal':'stress',issues);
                if(issues.length) process.exitCode=1;
            }
            await done();
        }
    } finally { await browser.close(); }
})();
