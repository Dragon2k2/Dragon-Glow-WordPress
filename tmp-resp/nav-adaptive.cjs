'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname,'localhost');
const widths=[320,350,359,360,375,390,430,480,540,639,640,767,768,820,1023,1024,1050,1100,1152,1200,1279,1280,1440];
function measure(){
    const nav=document.querySelector('.dg-nav-container');
    const issues=new Set();
    const groups=[...nav.children].filter(e=>e.offsetWidth);
    const bounds=nav.getBoundingClientRect();
    if(groups.at(-1).getBoundingClientRect().right>bounds.right-parseFloat(getComputedStyle(nav).paddingRight)+1) issues.add('gutter');
    for(const el of nav.querySelectorAll('.dg-nav-auth-btn,.dg-nav-brand-name,.dg-nav-primary li,.dg-nav-auth-group,.dg-nav-primary ul')){
        if(!el.offsetWidth)continue;
        // Check text bounds, not scrollWidth: decorative halos and shimmer extend past the label.
        if(el.matches('.dg-nav-auth-btn,.dg-nav-brand-name,li')){
            const r=document.createRange();r.selectNodeContents(el.querySelector('span')||el);
            const box=el.getBoundingClientRect();
            if([...r.getClientRects()].some(t=>t.right>box.right+1||t.left<box.left-1))issues.add(el.classList[0]||el.tagName);
        }
    }
    for(let i=1;i<groups.length;i++) if(groups[i].getBoundingClientRect().left<groups[i-1].getBoundingClientRect().right+3) issues.add('collision');
    if(!!nav.querySelector('.dg-nav-primary').offsetWidth!==(innerWidth>=1024))issues.add('mode');
    const wrapped=[...nav.querySelectorAll('.dg-nav-auth-btn,.dg-nav-primary a span,.dg-nav-brand-name')].filter(e=>{
        const range=document.createRange();range.selectNodeContents(e);return range.getClientRects().length>1;
    });
    if(!nav.hasAttribute('data-stress') && wrapped.length)issues.add('label wraps');
    return {issues:[...issues].join(','),height:nav.offsetHeight};
}
setTimeout(()=>process.exit(2),150000).unref();
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try {
        for(const path of process.argv.slice(2).length?process.argv.slice(2):['/shop/']) for(const lang of ['en','de']){
            const {page,done}=await openPage(browser,{path,lang,width:1280,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(5000);
            page.on('pageerror',e=>{console.error(e.message);process.exitCode=1;});
            await page.evaluate(()=>document.fonts.ready);
            console.log(path,lang,await page.locator('link[href*="/header-nav.css"]').getAttribute('href'));
            const primary=page.locator('.dg-nav-primary');
            assert.equal(await primary.locator('a[aria-current="page"]').count(),1);
            const link=primary.locator('a:not([aria-current])').first();
            await link.hover();
            await page.waitForTimeout(500);
            assert.equal(await link.evaluate(e=>getComputedStyle(e,'::before').opacity),'1');
            await page.mouse.move(0,0);
            await page.setViewportSize({width:320,height:800});
            const trigger=page.locator('.dg-nav-auth-group summary');
            await trigger.click();
            const option=page.locator('.dg-nav-auth-group .dg-language__option').first();
            await option.waitFor({state:'visible'});
            const box=await option.boundingBox();
            assert(box.x>=0 && box.x+box.width<=320,JSON.stringify(box));
            await trigger.press('Escape');
            await option.waitFor({state:'hidden'});
            await page.mouse.move(0,0);
            for(const stress of [false,true]){
                if(stress) await page.evaluate(()=>{
                    document.querySelector('.dg-nav-container').setAttribute('data-stress','');
                    for(const e of document.querySelectorAll('.dg-nav-primary a span,.dg-nav-auth-btn,.dg-nav-brand-name'))e.textContent='TranslatedNavigationLabelWithoutSpaces';
                });
                const rows=await sweepWidths(page,stress?[320,390,640,768,1024,1279,1280,1440]:widths,measure);
                const fail=rows.filter(r=>r.issues);
                console.log(stress?'stress':'normal',rows.length,fail.map(r=>r.width),[...new Set(fail.map(r=>r.issues))],rows.map(r=>r.height).join(','));
                if(fail.length)process.exitCode=1;
            }
            await done();
        }
    } finally {await browser.close();}
})();
