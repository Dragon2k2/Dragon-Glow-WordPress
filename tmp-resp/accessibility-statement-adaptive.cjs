'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,641,767,768,820,1023,1024,1100,1152,1279,1280,1440];

function measure() {
    const root = document.querySelector('.dg-accessibility');
    const issues = new Set();
    for (const el of root.querySelectorAll('h1,h2,p,li,nav,a,button,.dg-document-toc__label,.dg-accessibility-layout,.dg-accessibility-content,.dg-document-toc--desktop,.dg-document-toc__list,.dg-accessibility-contact-box')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) issues.add(el.classList[0] || el.tagName);
    }
    const sidebar = root.querySelector('.dg-document-toc--desktop');
    const mobile = root.querySelector('.dg-document-toc--mobile');
    if (!!sidebar.offsetWidth !== (innerWidth >= 1024) || !!mobile.offsetWidth !== (innerWidth < 1024)) issues.add('navigation');
    const title = root.querySelector('h1');
    return {issues:[...issues], lines:Math.round(title.offsetHeight / parseFloat(getComputedStyle(title).lineHeight))};
}

async function check(browser, lang) {
    const {page,done} = await openPage(browser,{path:'/accessibility-statement/',width:320,lang,reducedMotion:lang==='de'?'reduce':'no-preference'});
    page.setDefaultTimeout(5000);
    page.on('pageerror',err=>{console.error(err.message);process.exitCode=1;});
    page.on('console',m=>{if(m.type()==='error' && !m.text().includes('ERR_FAILED')) console.warn(m.text());});
    const css = await page.locator('link[href*="/accessibility-statement.css"]').getAttribute('href');
    assert(css.startsWith(baseURL));
    await page.evaluate(()=>document.fonts.ready);
    console.log(lang,css,await page.locator('.dg-accessibility-title').innerText());
    const btn = page.locator('#dg-a11y-toc-btn');
    const list = page.locator('#dg-a11y-toc-list');
    await btn.press('ArrowDown');
    await list.waitFor();
    await page.keyboard.press('End');
    assert(await list.locator('a').last().evaluate(el=>el===document.activeElement));
    await page.keyboard.press('Escape');
    assert(await btn.evaluate(el=>el===document.activeElement && el.getAttribute('aria-expanded')==='false'));
    await btn.press('Enter');
    await list.waitFor();
    const longest = await list.locator('a').evaluateAll(links=>({clipped:links.filter(a=>a.scrollWidth>a.clientWidth+1).length,index:links.reduce((i,a,j)=>a.innerText.length>links[i].innerText.length?j:i,0)}));
    console.log('320px',longest);
    await list.locator('a').nth(longest.index).press('Enter');
    await list.waitFor({state:'hidden'});
    await page.waitForTimeout(1000);
    const geometry = await btn.evaluate(el=>{
        const rect=el.getBoundingClientRect();
        const target=document.getElementById(location.hash.slice(1));
        return {nav:document.querySelector('.glass-nav').getBoundingClientRect().bottom,top:rect.top,bottom:rect.bottom,heading:target.querySelector('h2').getBoundingClientRect().top};
    });
    console.log(geometry);
    if(geometry.nav > geometry.heading + 1) process.exitCode=1;
    const scrollRows = await sweepWidths(page, [320,640,768,1023,1024,1280], () => {
        const button = document.querySelector('#dg-a11y-toc-btn');
        const sidebar = document.querySelector('.dg-document-toc--desktop');
        window.scrollTo({top:0,behavior:'instant'});
        const start = button.getBoundingClientRect().top;
        window.scrollTo({top:start + 600,behavior:'instant'});
        const end = button.getBoundingClientRect();
        const ok = innerWidth < 1024
            ? end.width > 0 && end.bottom < 0 && Math.abs(start - end.top - scrollY) < 1
            : !end.width && getComputedStyle(sidebar).position === 'sticky';
        window.scrollTo({top:0,behavior:'instant'});
        return {ok, bottom:Math.round(end.bottom)};
    });
    console.log('TOC after scroll', scrollRows);
    if(scrollRows.some(row=>!row.ok)) process.exitCode=1;
    await page.setViewportSize({width:320,height:900});
    await btn.press('Enter');
    await list.waitFor();
    for(const stress of [false,true]) {
        if(stress) await page.evaluate(()=>{
            for(const el of document.querySelectorAll('.dg-accessibility-title,.dg-accessibility-intro,.dg-document-toc__nav-link,.dg-document-toc__link,.dg-document-toc__label,.dg-accessibility-section-title,.dg-accessibility-section p,.dg-accessibility-contact-box li,.dg-accessibility-back-top')) el.append(' LongTranslatedAccessibilityLabelWithoutBreaks'.repeat(2));
        });
        const rows=await sweepWidths(page,stress?[320,390,640,641,768,1024,1280,1440]:widths,measure);
        const failures=rows.filter(r=>r.issues.length);
        console.log(stress?'stress':'normal',rows.length,'failures',failures.length,[...new Set(failures.flatMap(r=>r.issues))],rows.map(r=>r.lines).join(','));
        if(failures.length) process.exitCode=1;
        if(!stress){
            await page.setViewportSize({width:320,height:900});
            await page.keyboard.press('Escape');
            const search=page.locator('#dg-a11y-search');
            const empty=page.locator('#dg-a11y-search-empty');
            await search.fill('zzNonexistentAccessibilityText');
            await empty.waitFor();
            await search.fill('');
            await empty.waitFor({state:'hidden'});
            await btn.click();
            await list.waitFor();
        }
    }
    await done();
}
setTimeout(()=>process.exit(2),120000).unref();
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try {for(const lang of ['en','de']) await check(browser,lang);}
    finally {await browser.close();}
})();
