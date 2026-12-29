'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,767,768,820,1023,1024,1100,1152,1279,1280,1440];
setTimeout(() => process.exit(2), 90000).unref();
function measure() {
    const root = document.querySelector('[data-page="sustainability"]');
    const get = name => root.querySelector('.dg-sus-'+name);
    const issues = new Set();
    for (const e of root.querySelectorAll('h1,h2,h3,p,.dg-sus-btn,.dg-sus-numbers-inner,.dg-sus-numbers-item,.dg-sus-sourcing-region,.dg-sus-commit,.dg-sus-carbon-inner')) {
        if (e.clientWidth && e.scrollWidth>e.clientWidth+1) issues.add(e.classList[0] || e.tagName);
    }
    if(root.scrollWidth>root.clientWidth+1) issues.add('page');
    for(const [name,ratio] of Object.entries({'hero-inner':[5,6],'sourcing-inner':[6,5],'refill-inner':[5,6],'accountability-inner':[6,5],'commitments-grid':[1,1,1],'packaging-grid':[1,1,1]})) {
        const grid = get(name);
        const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').map(parseFloat);
        if (grid.scrollWidth>grid.clientWidth+1 || (innerWidth<768 ? cols.length!==1 : cols.length!==ratio.length || cols.some((w,i)=>Math.abs(w-cols[0]*ratio[i]/ratio[0])>1))) issues.add(name);
    }
    const stats = [...root.querySelectorAll('.dg-sus-numbers-item')].filter(el=>el.offsetWidth);
    if(stats.length!==(innerWidth<768?3:4)) issues.add('stats');
    const lines = e => Math.round(e.clientHeight/parseFloat(getComputedStyle(e).lineHeight));
    const buttons = [...root.querySelectorAll('.dg-sus-btn__label')].map(lines);
    const headings = ['hero','sourcing','refill','accountability','closing'].map(n=>lines(get(n+'-headline')));
    return {issues:[...issues].join(','),buttons,headings};
}
(async()=>{
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for(const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/sustainability/',lang,width:1440,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(6000);
            page.on('pageerror',e=>{console.error(e.message);process.exitCode=1;});
            page.on('console',m=>{if(m.type()==='error' && !m.text().includes('ERR_FAILED')) console.warn(m.text());});
            await page.evaluate(()=>document.fonts.ready);
            const css = await page.locator('link[href*="/sustainability.css"]').getAttribute('href');
            assert(css.startsWith(baseURL));
            console.log(page.url(),css,await page.locator('[data-page="sustainability"] :is(h1,h2,.dg-sus-btn__label)').allTextContents());
            const rows = await sweepWidths(page,widths,measure);
            console.log('width:heading lines:button lines',rows.map(r=>[r.width,r.headings.join(''),r.buttons.join('')].join(':')).join(' '));
            if(rows.some(r=>r.buttons.length!==2 || r.buttons.some(n=>n!==1))) process.exitCode=1;
            await page.locator('.dg-sus-btn').last().hover();
            await page.evaluate(()=>{
                for(const el of document.querySelectorAll('[data-page="sustainability"] :is(h1,h2,h3,p,.dg-sus-btn__label,.dg-sus-sourcing-region,.dg-sus-numbers-item)')) el.append(' LongTranslatedWordWithoutBreaksForLayoutVerification');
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
