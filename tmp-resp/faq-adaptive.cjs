'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320, 360, 375, 390, 430, 480, 540, 600, 639, 640, 767, 768, 820, 1023, 1024, 1100, 1152, 1279, 1280, 1440];
setTimeout(() => process.exit(2), 120000).unref();

function measure() {
    const get = name => document.querySelector('.dg-faq-' + name);
    const issues = [];
    // The mobile category scroller extends across the wrap gutters by design.
    const nav = get('categories').getBoundingClientRect();
    if (nav.left < -1 || nav.right > innerWidth + 1) issues.push('category bounds');
    for (const name of ['wrap','title','main','trigger','panel','a','cta','cta-panel','cta-button','cta-label']) {
        const el = get(name);
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) issues.push(name);
    }
    const panel = get('cta-panel');
    const button = get('cta-button');
    const available = panel.clientWidth - 2 * parseFloat(getComputedStyle(panel).paddingLeft);
    if (button.offsetWidth > available + 1) issues.push('button inset');
    if (panel.offsetHeight > get('cta').clientHeight + 1) issues.push('cropped CTA');
    if (get('a').offsetHeight > get('panel').clientHeight + 1) issues.push('answer clipped');
    const columns = getComputedStyle(get('layout')).gridTemplateColumns.split(' ').length;
    if (columns !== (innerWidth < 1024 ? 1 : 2)) issues.push('columns');
    const range = document.createRange();
    range.selectNodeContents(get('cta-label'));
    return { issues: issues.join(','), lines:range.getClientRects().length, doc:document.documentElement.scrollWidth-innerWidth };
}

(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/faq/',lang,width:1440,reducedMotion:lang==='de'?'reduce':'no-preference'});
            page.setDefaultTimeout(5000);
            page.on('pageerror', e => {console.error(e.message);process.exitCode=1;});
            await page.evaluate(()=>document.fonts.ready);
            console.log(lang,page.url(),await page.evaluate(()=>[document.querySelector('link[href*="/faq.css"]').href,document.querySelector('.dg-faq-title').innerText,document.querySelector('.dg-faq-cta-label').innerText]));
            const search = page.locator('#dg-faq-search');
            await search.fill('zz_no_matching_faq_123');
            await page.locator('[data-dg-search-empty]').waitFor();
            await search.fill('');
            await page.locator('[data-dg-search-empty]').waitFor({state:'hidden'});
            const categories = page.locator('[data-faq-category]');
            await categories.nth(1).click();
            assert.equal(await page.locator('[data-faq-group]:visible').count(),1);
            await categories.first().click();
            const trigger = page.locator('.dg-faq-trigger').first();
            await trigger.click();
            await page.locator('.dg-faq-panel').first().waitFor();
            await page.waitForFunction(()=>!document.querySelector('.dg-faq-panel').getAnimations().some(a=>a.playState==='running'));
            const rows = await sweepWidths(page,widths,measure);
            console.log('normal',rows.filter(r=>r.issues || r.lines!==1 || r.doc));
            await page.evaluate(()=>{
                for (const name of ['category','title','q','a','cta-title','cta-text','cta-label']) {
                    document.querySelector('.dg-faq-'+name).append(' ExtraLongTranslationWithoutBreaks'.repeat(name==='a'?15:2));
                }
            });
            const stress = await sweepWidths(page,[320,390,640,768,1024,1440],measure);
            console.log('stress',stress.filter(r=>r.issues));
            await trigger.press('Enter');
            await page.locator('.dg-faq-panel').first().waitFor({state:'hidden'});
            if (rows.some(r=>r.lines!==1) || [...rows,...stress].some(r=>r.issues)) process.exitCode=1;
            await done();
        }
    } finally { await browser.close(); }
})();
