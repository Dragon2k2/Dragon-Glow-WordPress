'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,767,768,820,1023,1024,1100,1152,1279,1280,1440];
setTimeout(() => process.exit(2), 120000).unref();
function measure() {
    const get = name => document.querySelector('.dg-careers-'+name);
    const issues = new Set();
    for (const el of document.querySelectorAll('.dg-careers :is(h1,h2,h3,p,li,.dg-careers-hero-text,.dg-careers-life-text,.dg-careers-hire-grid),.dg-careers-role-row,.dg-careers-role-meta,.dg-careers-offer-tile,.dg-careers-btn,.dg-apply-dialog,.dg-apply-actions,.dg-apply-header,.dg-apply-field,.dg-apply-consent')) {
        if (el.clientWidth && el.scrollWidth>el.clientWidth+1) issues.add(el.classList[0] || el.tagName);
    }
    for (const [name,count] of Object.entries({'hero':12,'life':12,'why-grid':3,'offer-grid':3,'hire-grid':4})) {
        const grid=get(name);
        const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').map(parseFloat);
        const expected=innerWidth>=768?count:(innerWidth>=640 && name==='offer-grid'?2:1);
        if (cols.length!==expected || Math.max(...cols)-Math.min(...cols)>1 || (name!=='life' && grid.scrollWidth>grid.clientWidth+1)) issues.add(name);
    }
    if (innerWidth>=768 && Math.abs(get('life-media').offsetHeight-get('life-text').offsetHeight)>1) issues.add('life height');
    const actions = [...document.querySelectorAll('.dg-apply-actions button')];
    if(actions[0].offsetTop!==actions[1].offsetTop) issues.add('action row');
    const lines = el => Math.round(el.clientHeight/parseFloat(getComputedStyle(el).lineHeight));
    const buttonLines = [...document.querySelectorAll('.dg-careers-btn__label,#dg-apply-submit [data-dg-loading-text]')].map(el=>{
        const range=document.createRange();range.selectNodeContents(el);return range.getClientRects().length;
    });
    return {issues:[...issues].join(','),hero:lines(get('hero-title')),buttonLines};
}
(async()=>{
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for(const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/careers/',lang,width:1440,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(5000);
            page.on('pageerror',e=>{console.error(e.message);process.exitCode=1;});
            page.on('console',m=>{if(m.type()==='error' && !m.text().includes('ERR_FAILED')) console.warn(m.text());});
            await page.evaluate(()=>document.fonts.ready);
            const css=await page.locator('link[href*="/careers.css"]').getAttribute('href');
            assert(css.startsWith(baseURL));
            console.log(page.url(),css,await page.locator('.dg-careers-hero-title,.dg-careers-btn__label,.dg-apply-actions button').allTextContents());
            const dialog=page.locator('.dg-apply-dialog');
            const desired=page.locator('#dg-apply-desired-role');
            await page.locator('.dg-careers-role-row [data-apply-trigger]').first().click();
            await dialog.waitFor();
            assert(await desired.isHidden());
            assert((await page.locator('#dg-apply-role').inputValue()).length>0);
            await dialog.evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished));await document.fonts.ready;});
            const rows=await sweepWidths(page,widths,measure);
            assert(rows.every(row=>row.buttonLines.every(n=>n===1)), 'Expected single-line CTAs');
            console.log('hero:buttons',rows.map(r=>`${r.width}:${r.hero}:${r.buttonLines.join('')}`).join(' '));
            await page.keyboard.press('Escape');
            await page.locator('#dg-apply-modal[hidden]').waitFor({state:'attached'});
            console.log('baseline', [...new Set(rows.map(r=>r.issues))]);
            const closing=page.locator('.dg-careers-closing [data-apply-trigger]');
            await closing.scrollIntoViewIfNeeded();
            await closing.press('Enter');
            await dialog.waitFor();
            await desired.waitFor();
            await desired.fill('Local preview');
            const general=await sweepWidths(page,[320,390,640,768,1024,1440],measure);
            await page.evaluate(()=>{
                for(const el of document.querySelectorAll('.dg-careers :is(h1,h2,h3,p,.dg-careers-btn__label,.dg-careers-role-name,.dg-careers-role-type,.dg-careers-life-bullet-text,.dg-careers-offer-text),.dg-apply-title,.dg-apply-label,.dg-apply-actions [data-dg-loading-text],.dg-apply-actions .dg-careers-btn--secondary')) el.append(' LongTranslatedWordWithoutBreaksForLayoutVerification');
            });
            const stress=await sweepWidths(page,[320,390,640,768,1024,1440],measure);
            for(const [name,group] of Object.entries({rows,general,stress})) {
                const issues=[...new Set(group.map(r=>r.issues).filter(Boolean))];
                console.log(name,issues);
                if(issues.length) process.exitCode=1;
            }
            await page.locator('.dg-apply-actions [data-apply-close]').click();
            await page.locator('#dg-apply-modal[hidden]').waitFor({state:'attached'});
            await done();
        }
    } finally { await browser.close(); }
})();
