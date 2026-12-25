'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { baseURL, urlFor } = require('./lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw Error('Local only');
const product = '/product/radiant-sun-shield/';
(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        const page = await browser.newPage({reducedMotion:'reduce'});
        page.setDefaultTimeout(15000);
        const writes = [];
        await page.route('**/*', route => {
            const r = route.request();
            if (r.resourceType()==='image') return route.abort();
            if (new URL(r.url()).origin !== new URL(baseURL).origin) {
                return ['cdn.tailwindcss.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(new URL(r.url()).hostname) && r.method()==='GET' ? route.continue() : route.abort();
            }
            if (/dg_ajax_add_to_cart|dg_ajax_buy_now|dg_wishlist_toggle/.test(r.postData() || '')) writes.push(r.url());
            return route.continue();
        });
        const visit = url => page.goto(url,{waitUntil:'domcontentloaded'});
        for (const [path,button,width,lang] of [[product,'[data-buy-now]',1024,'en'],[product,'.single_add_to_cart_button',640,'de'],['/shop/','.dg-wishlist-toggle',768,'de'],['/shop/','.dg-quick-add',1280,'en'],['/','.dg-quick-add',390,'en']]) {
            await page.setViewportSize({width,height:900});
            await visit(urlFor({path,lang}));
            const from = page.url();
            console.log(button,width,lang,await page.evaluate(()=>window.dgAjax?.shopLoginUrl));
            await page.locator(button+':visible').first().click();
            await page.waitForURL('**/login/**',{waitUntil:'domcontentloaded'});
            assert.equal(await page.locator('.dg-login__form [name=redirect_to]').inputValue(),from);
            assert.equal(writes.length,0);
            console.log('PASS login and return URL, no mutation');
        }
        const result = await page.evaluate(async () => {
            const codes=[];
            for(const action of ['dg_ajax_add_to_cart','dg_ajax_buy_now','dg_wishlist_toggle']) {
                const r=await fetch(window.dgAjax.url,{method:'POST',body:new URLSearchParams({action,product_id:'90',nonce:window.dgAjax.nonce})});
                codes.push([r.status,(await r.json()).success]);
            }
            return codes;
        });
        assert.deepEqual(result,Array(3).fill([401,false]));
        console.log('PASS guest AJAX',result);
        await visit(urlFor({path:product,query:{'add-to-cart':90}}));
        assert.ok(new URL(page.url()).pathname.endsWith('/login/'));
        const back=new URL(await page.locator('.dg-login__form [name=redirect_to]').inputValue(),baseURL);
        assert.equal(back.pathname,new URL(baseURL+product).pathname);
        assert.ok(!back.searchParams.has('add-to-cart'));
        console.log('PASS native form fallback');
    } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});