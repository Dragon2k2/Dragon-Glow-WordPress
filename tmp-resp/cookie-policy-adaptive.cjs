'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,641,767,768,820,1023,1024,1100,1152,1279,1280,1440];
function measure() {
    const root = document.querySelector('.dg-cookie');
    const issues = new Set();
    // A transparent header still occupies space and passes layout checks.
    const header = root.querySelector('.dg-cookie-header');
    if (!header?.offsetHeight || getComputedStyle(header).opacity !== '1') issues.add('invisible policy header');
    for (const el of root.querySelectorAll('h1,h2,h3,p,li,nav,a,button,.dg-document-toc__label,.dg-cookie-layout,.dg-cookie-content,.dg-cookie-meta,.dg-document-toc--desktop,.dg-document-toc__list,.dg-cookie-table-scroll,tbody,tbody tr,tbody th,td,.dg-cookie-table-type,.dg-cookie-categories-grid')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth+1) issues.add(el.classList[0] || el.tagName);
    }
    if (innerWidth>640) for(const th of root.querySelectorAll('thead th')) {
        if (th.scrollWidth>th.clientWidth+1) issues.add('header:'+th.className);
    }
    const row=root.querySelector('.dg-cookie-table tbody tr');
    if (!row.offsetWidth || row.cells.length!==5 || (getComputedStyle(row).display==='table-row') !== (innerWidth>640)) issues.add('table mode');
    if (innerWidth<=640 && getComputedStyle(row.cells[1],'::before').content==='none') issues.add('mobile labels');
    if (!!root.querySelector('.dg-document-toc--desktop').offsetWidth !== (innerWidth>=1024) || !!root.querySelector('.dg-document-toc--mobile').offsetWidth !== (innerWidth<1024)) issues.add('navigation');
    const title = root.querySelector('h1');
    return {issues:[...issues],lines:Math.round(title.offsetHeight/parseFloat(getComputedStyle(title).lineHeight))};
}
setTimeout(()=>process.exit(2),120000).unref();
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done}=await openPage(browser,{path:'/cookie-policy/',width:320,lang,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(5000);
            page.on('pageerror',err=>{console.error(err.message);process.exitCode=1;});
            page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))console.warn(m.text());});
            const css=await page.locator('link[href*="/cookie-policy.css"]').getAttribute('href');
            assert(css.startsWith(baseURL));
            await page.evaluate(()=>document.fonts.ready);
            console.log(lang,css,await page.locator('.dg-cookie-title').innerText(),await page.locator('.dg-cookie-manage-btn').allInnerTexts());
            const btn=page.locator('#dg-cookie-toc-btn');
            const list=page.locator('#dg-cookie-toc-list');
            await btn.click();
            await list.waitFor();
            const longest=await list.locator('a').evaluateAll(links=>({clipped:links.filter(a=>a.scrollWidth>a.clientWidth+1).length,index:links.reduce((i,a,j)=>a.innerText.length>links[i].innerText.length?j:i,0)}));
            console.log('320px',longest);
            await list.locator('a').nth(longest.index).click();
            await list.waitFor({state:'hidden'});
            await page.waitForTimeout(900);
            const geometry=await page.evaluate(()=>[document.querySelector('.glass-nav').getBoundingClientRect().bottom,document.getElementById(location.hash.slice(1)).querySelector('h2').getBoundingClientRect().top]);
            console.log('nav bottom, heading top',geometry);
            assert(geometry[0]<=geometry[1]+1);
            await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
            await btn.click();
            await list.waitFor();
            for(const stress of [false,true]) {
                if(stress) await page.evaluate(()=>{
                    const word='LongTranslatedCookieIdentifierWithoutBreaks'.repeat(2);
                    for(const el of document.querySelectorAll('.dg-cookie-title,.dg-cookie-intro,.dg-document-toc__nav-link,.dg-document-toc__link,.dg-document-toc__label,.dg-cookie-section-title,.dg-cookie-section p,.dg-cookie-manage-btn,.dg-cookie-table-name,.dg-cookie-table-type,.dg-cookie-table thead th,.dg-cookie-table td:not(.dg-cookie-table-col-type)')) el.append(' '+word);
                    for(const td of document.querySelectorAll('.dg-cookie-table td')) td.dataset.label=word;
                });
                const rows=await sweepWidths(page,stress?[320,390,640,641,768,1024,1280,1440]:widths,measure);
                const failures=rows.filter(r=>r.issues.length || (!stress && r.lines!==1));
                console.log(stress?'stress':'normal',rows.length,'failures',failures.length,[...new Set(failures.map(r=>r.issues.join(',')))],rows.map(r=>r.lines).join(''));
                if(failures.length) process.exitCode=1;
                if(!stress){
                    await page.setViewportSize({width:320,height:900});
                    if(await list.isVisible())await btn.click();
                    const search=page.locator('#dg-cookie-search');
                    const empty=page.locator('#dg-cookie-search-empty');
                    await search.fill('zzNonexistentCookieText');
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
