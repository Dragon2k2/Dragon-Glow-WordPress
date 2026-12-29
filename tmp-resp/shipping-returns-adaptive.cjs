'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
if (new URL(baseURL).hostname !== 'localhost') throw Error('Local only');
setTimeout(() => process.exit(2), 120000).unref();

function measure() {
    const $ = selector => document.querySelector(selector);
    const issues = new Set();
    for (const el of document.querySelectorAll('.dg-sr, .dg-sr-wrap, .dg-sr-method, .dg-sr h1, .dg-sr h2, .dg-sr h3, .dg-sr p, .dg-sr button, .dg-rm-dialog, .dg-rm-btn, .dg-rm-label, .dg-rm-reason__trigger')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) issues.add(el.classList[0] || el.tagName);
    }
    if ($('.dg-sr-hero-content').offsetHeight > $('.dg-sr-hero').clientHeight) issues.add('cropped hero');
    const cols = s => getComputedStyle($(s)).gridTemplateColumns.split(' ').length;
    if (cols('.dg-sr-split') !== (innerWidth >= 1024 ? 2 : 1)) issues.add('split');
    if (cols('.dg-sr-methods') !== (innerWidth >= 768 ? 2 : 1)) issues.add('methods');
    return {issues:[...issues].join(',')};
}

(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/shipping-returns/',lang,width:1440});
            page.setDefaultTimeout(5000);
            page.on('pageerror', e => { console.error(e.message); process.exitCode=1; });
            await page.evaluate(() => document.fonts.ready);
            console.log(page.url(), await page.evaluate(()=>[document.querySelector('link[href*="shipping-returns.css"]').href,document.querySelector('.dg-sr h1').innerText]));
            const rows = await sweepWidths(page,[320,360,375,390,430,480,540,541,639,640,767,768,820,1023,1024,1100,1152,1279,1280,1440],measure);
            console.log('Baseline issues',rows.filter(r=>r.issues));
            const faq = page.locator('.dg-sr-faq-trigger').first();
            const panel = page.locator('.dg-sr-faq-panel').first();
            await page.locator('.dg-sr-faq-answer').first().evaluate(e=>e.textContent=e.textContent.repeat(20));
            await faq.click();
            await panel.evaluate(async e=>{ await Promise.all(e.getAnimations().map(a=>a.finished)); });
            const clipped = await panel.evaluate(e=>e.scrollHeight>e.clientHeight+1);
            await page.emulateMedia({reducedMotion:'reduce'});
            await faq.click();
            const collapsed = await panel.evaluate(e=>e.clientHeight===0);
            console.log({clipped,collapsed});
            await page.locator('[data-return-trigger]').first().click();
            await page.locator('.dg-rm-dialog').waitFor();
            await page.evaluate(()=>{
                for(const e of document.querySelectorAll('.dg-sr h1,.dg-sr h2,.dg-sr h3,.dg-sr p,.dg-sr-faq-question,.dg-sr-btn,.dg-rm-title,.dg-rm-label,.dg-rm-btn')) e.append(' LongTranslationWithoutSpacesForLayoutTesting');
            });
            const extra = await sweepWidths(page,[320,390,640,768,1024,1440],measure);
            console.log('Stress issues',extra.filter(r=>r.issues));
            await page.keyboard.press('Escape');
            await page.locator('.dg-rm-dialog').waitFor({state:'hidden'});
            if(clipped || !collapsed || [...rows,...extra].some(r=>r.issues)) process.exitCode=1;
            await done();
        }
    } finally { await browser.close(); }
})();
