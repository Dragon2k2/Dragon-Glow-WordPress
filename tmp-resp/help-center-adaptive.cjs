'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,767,768,820,1023,1024,1100,1152,1279,1280,1440];
setTimeout(() => process.exit(2), 120000).unref();

function measure() {
    const root = document.querySelector('[data-page="help-center"]');
    const issues = new Set();
    for (const el of root.querySelectorAll('.dg-hc-hero-title,.dg-hc-hero-sub,.dg-hc-wrap,.dg-hc-section-head,.dg-hc-faq-question,.dg-hc-faq-trigger,.dg-hc-faq-panel,.dg-hc-faq-answer,.dg-hc-faq-cta,.dg-search-field-area,.dg-search-empty')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) issues.add(el.classList[0]);
    }
    for (const q of root.querySelectorAll('.dg-hc-faq-question')) {
        if (q.offsetWidth && q.getBoundingClientRect().right > q.nextElementSibling.getBoundingClientRect().left) issues.add('icon overlap');
    }
    const panel = root.querySelector('.dg-hc-faq-panel:not([hidden])');
    if (panel && panel.scrollHeight > panel.clientHeight+1) issues.add('clipped answer');
    const link = panel?.querySelector('.dg-hc-faq-cta');
    const lines = link ? Math.round((link.clientHeight-parseFloat(getComputedStyle(link).paddingTop)*2)/parseFloat(getComputedStyle(link).lineHeight)) : 0;
    const title = root.querySelector('.dg-hc-hero-title');
    return {issues:[...issues].join(','),lines,titleLines:Math.round(title.clientHeight/parseFloat(getComputedStyle(title).lineHeight))};
}

(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/help-center/',lang,width:1440,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(5000);
            page.on('pageerror', e=>{console.error(e.message);process.exitCode=1;});
            page.on('response', r=>{if (r.status()>=400 && r.url().startsWith(baseURL)) {console.error(r.status(),r.url());process.exitCode=1;}});
            await page.evaluate(()=>document.fonts.ready);
            console.log(page.url(),await page.evaluate(()=>[document.querySelector('link[href*="/help-center.css"]').href,document.querySelector('h1.dg-hc-hero-title').innerText,...Array.from(document.querySelectorAll('.dg-hc-faq-cta'),a=>a.textContent.trim())]));
            const input = page.locator('#dg-hc-search');
            const empty = page.locator('#dg-hc-empty');
            const items = page.locator('[data-hc-item]:visible');
            const total = await items.count();
            assert(total>1);
            await input.fill('zzz-no-hc-results-999');
            await empty.waitFor();
            assert.equal(await items.count(),0);
            const noMatch = await sweepWidths(page,[320,640,768,1024],measure);
            await input.fill('');
            await empty.waitFor({state:'hidden'});
            assert.equal(await items.count(),total);
            const triggers = page.locator('.dg-hc-faq-item:has(.dg-hc-faq-cta) .dg-hc-faq-trigger');
            const count = await triggers.count();
            assert(count>0);
            for (let i=0;i<count;i++) {
                const trigger = triggers.nth(i);
                await trigger.click();
                await page.waitForFunction(()=>document.querySelectorAll('.dg-hc-faq-panel:not([hidden])').length===1 && document.querySelector('.is-open .dg-hc-faq-panel')?.style.height==='auto' || (matchMedia('(prefers-reduced-motion: reduce)').matches && document.querySelector('.is-open .dg-hc-faq-panel:not([hidden])')));
                assert.equal(await trigger.getAttribute('aria-expanded'),'true');
                const rows = await sweepWidths(page,widths,measure);
                const bad = rows.filter(r=>r.issues || r.lines!==1);
                console.log(lang,i,'normal issues',bad.length,bad[0],'title wraps',rows.filter(r=>r.titleLines>1).map(r=>r.width),'empty issues',noMatch.filter(r=>r.issues));
                if (bad.length || noMatch.some(r=>r.issues)) process.exitCode=1;
            }
            await page.evaluate(()=>{
                const long = ' LongTranslatedWordWithoutSpacesForTestingLayout';
                for (const selector of ['.dg-hc-hero-title','.dg-hc-hero-sub','.dg-hc-section-title','.is-open .dg-hc-faq-question','.is-open .dg-hc-faq-answer']) document.querySelector(selector).append(long);
                const a = document.querySelector('.is-open .dg-hc-faq-cta');
                (a.querySelector('[data-dg-loading-text]') || a).append(long);
            });
            const stress = (await sweepWidths(page,[320,390,640,768,1024,1440],measure)).filter(r=>r.issues);
            console.log('stress',stress.map(r=>[r.width,r.issues]));
            if(stress.length) process.exitCode=1;
            await triggers.last().press('Enter');
            await page.waitForFunction(()=>!document.querySelector('.dg-hc-faq-panel:not([hidden])'));
            await done();
        }
    } finally { await browser.close(); }
})();
