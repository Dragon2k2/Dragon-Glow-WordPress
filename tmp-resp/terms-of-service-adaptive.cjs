'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,767,768,820,1023,1024,1100,1152,1279,1280,1440];
const compact = [320,390,640,768,1024,1440];
function measure() {
    const root = document.querySelector('.dg-terms');
    const issues = new Set();
    for (const el of root.querySelectorAll('h1,h2,p,li,address,nav,a,button,.dg-document-toc__label,.dg-terms-layout,.dg-terms-content,.dg-terms-meta,.dg-document-toc--desktop,.dg-document-toc__list')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth+1) issues.add(el.classList[0] || el.tagName);
    }
    const sidebar = root.querySelector('.dg-document-toc--desktop');
    const mobile = root.querySelector('.dg-document-toc--mobile');
    if (!!sidebar.offsetWidth !== (innerWidth>=1024) || !!mobile.offsetWidth !== (innerWidth<1024)) issues.add('navigation');
    const title = root.querySelector('h1');
    const lines = Math.round(title.offsetHeight/parseFloat(getComputedStyle(title).lineHeight));
    return {issues:[...issues],lines};
}
setTimeout(()=>process.exit(2),120000).unref();
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done}=await openPage(browser,{path:'/terms-of-service/',width:320,lang,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(5000);
            page.on('pageerror',err=>{console.error(err.message);process.exitCode=1;});
            page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))console.warn(m.text());});
            const css=await page.locator('link[href*="/terms-of-service.css"]').getAttribute('href');
            assert(css.startsWith(baseURL));
            await page.evaluate(()=>document.fonts.ready);
            console.log(lang,css,await page.locator('.dg-terms-title').innerText());
            const btn=page.locator('#dg-terms-toc-btn');
            const list=page.locator('#dg-terms-toc-list');
            await btn.click();
            await list.waitFor();
            const longest=await list.locator('a').evaluateAll(links=>{
                const sizes=links.map(a=>a.scrollWidth-a.clientWidth);
                return {clipped:sizes.filter(n=>n>1).length,index:links.reduce((i,a,j)=>a.innerText.length>links[i].innerText.length?j:i,0)};
            });
            console.log('320px',longest);
            await list.locator('a').nth(longest.index).click();
            await list.waitFor({state:'hidden'});
            await btn.click();
            await list.waitFor();
            for(const stress of [false,true]) {
                if(stress) await page.evaluate(()=>{
                    for(const el of document.querySelectorAll('.dg-terms-title,.dg-terms-meta span:first-child,.dg-terms-intro,.dg-document-toc__nav-link,.dg-document-toc__link,.dg-document-toc__label,.dg-terms-section-title,.dg-terms-section p,.dg-terms-section li')) el.append(' LongTranslatedTermsLabelWithoutBreaks'.repeat(2));
                });
                const rows=await sweepWidths(page,stress?compact:widths,measure);
                const failures=rows.filter(r=>r.issues.length || (!stress && r.lines!==1));
                console.log(stress?'stress':'normal',rows.length,'failures',failures.length,[...new Set(failures.flatMap(r=>r.issues))],rows.map(r=>r.lines).join(''));
                if(failures.length) process.exitCode=1;
                if(!stress){
                    await page.setViewportSize({width:320,height:900});
                    if(await list.isVisible())await btn.click();
                    const search=page.locator('#dg-terms-search');
                    const empty=page.locator('#dg-terms-search-empty');
                    await search.fill('zzNonexistentTermsText');
                    await empty.waitFor();
                    await search.fill('');
                    await empty.waitFor({state:'hidden'});
                    await btn.click();
                    await list.waitFor();
                }
            }
            await done();
        }
    } finally {await browser.close();}
})();
