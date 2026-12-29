'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {baseURL,openPage,sweepWidths} = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname,'localhost');
setTimeout(()=>process.exit(2),120000).unref();
const widths = [320,360,375,390,430,480,540,600,639,640,641,767,768,820,1023,1024,1100,1152,1279,1280,1440];
function measure() {
    const get = name => document.querySelector('.dg-gift-'+name);
    const issues = new Set();
    for (const name of ['wrap','hero-title','layout','bento-row','card-digital-title','config','field','format','value','submit','submit-label','submit-amount']) {
        for (const el of document.querySelectorAll('.dg-gift-'+name)) {
            if (el.clientWidth && el.scrollWidth>el.clientWidth+1) issues.add(name);
        }
    }
    const range = document.createRange();
    range.selectNodeContents(get('submit-label'));
    const single = range.getClientRects().length===1 && Math.abs(get('submit-label').offsetTop-get('submit-amount').offsetTop)<3 && get('submit-amount').offsetHeight < 30;
    const chips = [...document.querySelectorAll('.dg-gift-value')];
    const rows = new Set(chips.map(el=>el.offsetTop)).size;
    const size = get('submit').clientWidth;
    if (getComputedStyle(get('layout')).gridTemplateColumns.split(' ').length !== (innerWidth>=1024?2:1)) issues.add('columns');
    const tile = get('card-digital-tile');
    if (tile.scrollHeight > tile.clientHeight + 1) issues.add('tile height');
    const priceWrap = chips.some(chip=>{
        range.selectNodeContents(chip);
        return range.getClientRects().length > 1;
    });
    return {issues:[...issues].join(','),single,rows,size,priceWrap};
}
(async()=>{
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for(const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/gift-cards/',lang,width:1440,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(5000);
            page.on('pageerror',e=>{console.error(e.message);process.exitCode=1;});
            await page.evaluate(()=>document.fonts.ready);
            console.log(page.url(),await page.evaluate(()=>[document.querySelector('link[href*="/gift-cards.css"]').href,document.querySelector('.dg-gift-submit').innerText,...Array.from(document.querySelectorAll('.dg-gift-value'),e=>e.innerText)]));
            for(const format of await page.locator('[data-format]').all()) {
                await format.click();
                assert.equal(await page.locator('.dg-gift-config input[name=format]').inputValue(),await format.getAttribute('data-format'));
            }
            for(const value of await page.locator('.dg-gift-value').all()) {
                await value.click();
                assert.equal(await value.getAttribute('aria-checked'),'true');
                assert.equal(await page.locator('.dg-gift-config input[name=value]').inputValue(),await value.getAttribute('data-amount'));
            }
            await page.locator('#dg-gift-to').fill('Local test');
            await page.locator('#dg-gift-email').fill('test@example.invalid');
            console.log(await page.locator('.dg-gift-submit').innerText());
            const normal = await sweepWidths(page,widths,measure);
            console.log('width:form:rows',normal.map(r=>`${r.width}:${r.size}:${r.rows}`).join(' '));
            const bad = normal.filter(r=>r.issues || !r.single || r.priceWrap || r.rows !== (r.width<640 || r.size<=336 ? 2 : 1));
            console.log('normal issues',bad);
            await page.evaluate(()=>{
                for(const name of ['hero-title','card-digital-title','config-title','format-label','heading','submit-label']) document.querySelector('.dg-gift-'+name).append(' ExtraLongTranslationWithoutWordBreaks');
                for(const chip of document.querySelectorAll('.dg-gift-value,.dg-gift-submit-value')) chip.textContent='1.234.567,89 EUR';
            });
            const stress = (await sweepWidths(page,[320,390,639,640,641,768,1024,1440],measure)).filter(r=>r.issues);
            console.log('stress issues',stress.map(r=>[r.width,r.issues]));
            if(bad.length || stress.length) process.exitCode=1;
            await done();
        }
    } finally { await browser.close(); }
})();
