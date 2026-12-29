'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const widths = [320,360,375,390,430,480,540,600,639,640,641,767,768,820,1023,1024,1050,1099,1100,1152,1200,1279,1280,1440];
function measure() {
    const root = document.querySelector('#product-info');
    const issues = new Set();
    const stress = root.hasAttribute('data-stress');
    for (const el of document.querySelectorAll('#product-info,#product-info :is(h1,p,form,button,.dg-product-trust,.dg-product-trust__item),#product-tabs,.dg-tab-pane,.dg-tab-pane p')) {
        if (el.clientWidth && el.scrollWidth>el.clientWidth+1) issues.add(el.id || el.classList[0] || el.tagName);
    }
    const badges = [...root.querySelectorAll('.dg-product-trust__item')];
    const rows = new Set(badges.map(b=>b.offsetTop)).size;
    if (!stress && rows!==(innerWidth>=640?1:3)) issues.add('trust rows');
    const buttons = [...root.querySelectorAll('.single_add_to_cart_button,.dg-buy-now-btn')];
    if ((buttons[0].offsetTop===buttons[1].offsetTop)!==(innerWidth>640)) issues.add('CTA row');
    for(const el of [...buttons,...badges.map(b=>b.lastElementChild)]) {
        const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
        while(walker.nextNode()) {
            const n=walker.currentNode;
            if(!n.data.trim() || n.parentElement.closest('.material-symbols-outlined')) continue;
            const range=document.createRange();range.selectNodeContents(n);
            const rects=[...range.getClientRects()];
            if(!stress && rects.length>1) issues.add('wrap:'+el.classList[0]);
            const box=el.getBoundingClientRect();
            if(rects.some(r=>r.left<box.left-1 || r.right>box.right+1 || r.bottom>box.bottom+1)) issues.add('clip:'+el.classList[0]);
        }
    }
    return {issues:[...issues].join(','),width:innerWidth};
}
async function run(browser,lang,slug) {
    const {page,done}=await openPage(browser,{path:`/product/${slug}/`,width:1280,lang,reducedMotion:lang==='de'?'reduce':'no-preference'});
    page.setDefaultTimeout(5000);
    page.on('pageerror',err=>{console.error(err.message);process.exitCode=1;});
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))console.warn(m.text());});
    await page.evaluate(()=>document.fonts.ready);
    const css=await page.locator('link[href*="/single-product.css"]').getAttribute('href');
    assert(css.startsWith(baseURL));
    const info=page.locator('#product-info');
    assert.equal(await info.locator('.dg-product-trust__item').count(),3);
    const volume=info.locator('select[name="attribute_volume"]');
    if (slug==='dg-local-fit-1229') {
        const ids=new Set(), prices=new Set();
        for(const value of ['Small','Large']) {
            await volume.selectOption(value);
            await page.waitForFunction(()=>{
                const input=document.querySelector('#product-info input.variation_id');
                return Number(input?.value)>0 && !document.querySelector('#product-info .single_add_to_cart_button').classList.contains('disabled');
            });
            await page.waitForTimeout(350);
            ids.add(await info.locator('input.variation_id').inputValue());
            const displayed=await info.locator('.woocommerce-Price-amount:visible').allInnerTexts();
            console.log(value,displayed);
            prices.add(displayed.join(' '));
        }
        assert.equal(ids.size,2);
        assert.equal(prices.size,2);
    }
    const price=info.locator('.woocommerce-Price-amount:visible').first();
    const original=await price.innerText();
    assert.match(original,/\d/);
    console.log(slug,lang,css.split('?').pop(),original);
    const qty=info.locator('input.qty');
    const start=Number(await qty.inputValue());
    await info.locator('.dg-qty-plus').click();
    assert.equal(Number(await qty.inputValue()),start+1);
    await info.locator('.dg-qty-minus').click();
    assert.equal(Number(await qty.inputValue()),start);
    for(const tab of await page.locator('#product-tabs .dg-tab-btn').all()) {
        await tab.click();
        await page.locator('#tab-'+await tab.getAttribute('data-tab')).waitFor();
    }
    await page.locator('[data-tab="description"]').first().click();
    // Avoid measuring the decorative hover sweep as label overflow during resizing.
    await page.mouse.move(0,0);
    await page.waitForTimeout(650);
    for(const stress of [false,true]) {
        if(stress) await info.evaluate(root=>{
            root.setAttribute('data-stress','');
            for(const el of document.querySelectorAll('#product-info h1,.dg-product-trust__item span:last-child,#product-info .single_add_to_cart_button,#product-info .dg-buy-now-btn,#tab-description p')) el.append(' LongTranslatedProductLabelWithoutBreaks'.repeat(2));
        });
        const rows=await sweepWidths(page,stress?[320,390,640,641,768,1024,1280,1440]:widths,measure,{settle:120});
        const failures=rows.filter(r=>r.issues);
        console.log(stress?'stress':'normal',rows.length,'failures',failures.length,[...new Set(failures.map(r=>r.issues))],failures.map(r=>r.width).join(','));
        if(failures.length) process.exitCode=1;
    }
    assert.equal(await price.innerText(),original);
    await done();
}
setTimeout(()=>process.exit(2),150000).unref();
(async()=>{
    const browser=await chromium.launch({channel:'chrome'});
    try {for(const slug of process.argv.slice(2).length?process.argv.slice(2):['blushbloome-petal-blush']) for(const lang of ['en','de']) await run(browser,lang,slug);}
    finally {await browser.close();}
})();
