'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,767,768,820,1023,1024,1100,1152,1279,1280,1440];
function measure() {
    const root = document.querySelector('.dg-privacy');
    const issues = new Set();
    for (const el of root.querySelectorAll('h1,h2,p,li,address,nav,a,button,.dg-document-toc__label,.dg-privacy-layout,.dg-privacy-content,.dg-privacy-meta,.dg-document-toc--desktop,.dg-document-toc__list')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth+1) issues.add(el.classList[0] || el.tagName);
    }
    const sidebar = root.querySelector('.dg-document-toc--desktop');
    const mobile = root.querySelector('.dg-document-toc--mobile');
    if (!!sidebar.offsetWidth !== (innerWidth>=1024) || !!mobile.offsetWidth !== (innerWidth<1024)) issues.add('navigation');
    const title = root.querySelector('h1');
    return {issues:[...issues],lines:Math.round(title.offsetHeight/parseFloat(getComputedStyle(title).lineHeight))};
}
setTimeout(()=>process.exit(2),120000).unref();
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done}=await openPage(browser,{path:'/privacy-policy/',width:320,lang,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(5000);
            page.on('pageerror',err=>{console.error(err.message);process.exitCode=1;});
            page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))console.warn(m.text());});
            const css=await page.locator('link[href*="/privacy-policy.css"]').getAttribute('href');
            assert(css.startsWith(baseURL));
            const title=page.locator('.dg-privacy-title');
            await page.evaluate(()=>document.fonts.ready);
            console.log(lang,css,await title.innerText(),await page.locator('#dg-privacy-search').getAttribute('placeholder'));
            const btn=page.locator('#dg-privacy-toc-btn');
            const list=page.locator('#dg-privacy-toc-list');
            await btn.click();
            await list.waitFor();
            console.log('clipped',await list.locator('a').evaluateAll(links=>links.filter(a=>a.scrollWidth>a.clientWidth+1).map(a=>a.textContent.trim())));
            for(const stress of [false,true]) {
                if(stress) await page.evaluate(()=>{
                    for(const el of document.querySelectorAll('.dg-privacy-title,.dg-privacy-meta span:first-child,.dg-privacy-intro,.dg-document-toc__nav-link,.dg-document-toc__link,.dg-document-toc__label,.dg-privacy-section-title,.dg-privacy-section p,.dg-privacy-section li')) el.append(' LongTranslatedPolicyLabelWithoutBreaks'.repeat(2));
                });
                const rows=await sweepWidths(page,stress?[320,390,640,768,1024,1440]:widths,measure);
                const failures=rows.filter(r=>r.issues.length);
                console.log(stress?'stress':'normal',rows.length,'failures',failures.length,[...new Set(failures.flatMap(r=>r.issues))],rows.map(r=>r.lines).join(''));
                if(failures.length) process.exitCode=1;
                if(!stress){
                    await page.setViewportSize({width:320,height:900});
                    if(!await list.isVisible())await btn.click();
                    await list.locator('a').nth(1).click();
                    await list.waitFor({state:'hidden'});
                    const search=page.locator('#dg-privacy-search');
                    const empty=page.locator('#dg-privacy-search-empty');
                    await search.fill('zzNonexistentPolicyText');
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
