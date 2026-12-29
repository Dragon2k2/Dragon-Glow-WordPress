'use strict';
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths, urlFor } = require('./lib/target.cjs');
assert.equal(new URL(baseURL).hostname, 'localhost');
const login = 'dg_layout_' + randomBytes(6).toString('hex');
const password = randomBytes(20).toString('hex');
function fixture(action) {
    console.log(execFileSync('C:/xampp/php/php.exe', [__dirname + '/account-adaptive-fixture.php', action, login], {input:password,encoding:'utf8'}));
}
const widths = [320,350,360,375,390,430,480,540,639,640,641,700,767,768,769,820,960,1023,1024,1100,1152,1279,1280,1440];
function measure() {
    const root = document.querySelector('main.dg-account');
    const issues = new Set();
    if(document.documentElement.scrollWidth > innerWidth + 1) issues.add('page');
    for (const e of root.querySelectorAll('*')) {
        if (!e.clientWidth || e.clientWidth < 3 || !e.clientHeight || e.matches('input,select,textarea,svg *, .material-symbols-outlined, .dg-account-nav__list') || e.closest('[hidden],dialog:not([open])')) continue;
        // The camera and membership badge deliberately extend beyond the circular portrait.
        if (e.matches('.dg-account-hero__avatar')) {
            const hero=e.closest('.dg-account-hero').getBoundingClientRect();
            for(const child of e.children) {
                const r=child.getBoundingClientRect();
                if(r.width && (r.left<hero.left || r.right>hero.right))issues.add('avatar clipped');
            }
        } else if (e.scrollWidth > e.clientWidth + 2) issues.add((e.classList[1]?.startsWith('woocommerce-orders-table__cell-')?e.classList[1]:e.classList[0] || e.tagName)+':'+(e.scrollWidth-e.clientWidth));
    }
    return {issues:[...issues].join(' ')};
}
(async()=>{
    const browser = await chromium.launch({channel:'chrome'});
    try {
        fixture('create');
        const {page,done} = await openPage(browser,{path:'/wp-login.php',lang:'en'});
        page.setDefaultTimeout(7500);
        page.setDefaultNavigationTimeout(45000);
        await page.locator('input[name=redirect_to]').evaluate((el,url)=>el.value=url,baseURL+'/my-account/');
        await page.fill('#user_login',login);
        await page.fill('#user_pass',password);
        await page.click('#wp-submit',{timeout:45000});
        await page.waitForURL(url=>url.pathname.indexOf('wp-login.php')===-1);
        const errors=[];
        page.on('pageerror',err=>errors.push(err.message));
        for(const lang of ['en','de']) {
            await page.emulateMedia({reducedMotion:lang==='de'?'reduce':'no-preference'});
            for(const endpoint of ['', 'orders/', 'address-details/', 'account-details/', 'edit-account/', 'edit-address/billing/']) {
                await page.setViewportSize({width:1280,height:1000});
                const response=await page.goto(urlFor({path:'/my-account/'+endpoint,lang}),{waitUntil:'domcontentloaded'});
                assert.equal(response.status(),200,page.url());
                await page.waitForSelector('main.dg-account .dg-account__content');
                await page.evaluate(()=>document.fonts.ready);
                console.log(lang,endpoint||'dashboard',await page.locator('.dg-account__content').evaluate(e=>[...new Set([...e.querySelectorAll('h2,h3,button[type=submit],.dg-btn,.dg-account-panel__link')].map(n=>n.textContent.trim().replace(/\s+/g,' ')))].join('|').slice(0,220)));
                if(!endpoint) {
                    console.log(await page.locator('link[href*="/account.css"]').getAttribute('href'));
                    await page.setViewportSize({width:320,height:900});
                    const toggle=page.locator('#dg-account-nav-toggle');
                    await toggle.click();
                    await page.waitForSelector('#dg-account-nav-toggle[aria-expanded=true]');
                    await page.locator('.dg-account-nav__link--logout').click();
                    await page.locator('#dg-signout').waitFor({state:'visible'});
                    await page.locator('.dg-signout__user-email').evaluate(el=>el.textContent='longaccountname'.repeat(6)+'@example.invalid');
                    assert(await page.locator('.dg-signout__dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
                    await page.keyboard.press('Escape');
                    await page.locator('#dg-signout').waitFor({state:'hidden'});
                    if(await toggle.getAttribute('aria-expanded')==='true') await toggle.click();
                }
                for(const stress of [false,true]) {
                    if(stress) await page.evaluate(()=>{
                        for(const el of document.querySelectorAll('.dg-account-hero__name,.dg-account-hero__meta dd,.dg-account-panel__title,.dg-account-nav__label,.dg-account-nav__toggle-label,.dg-account-stat__label,.dg-account-order__num,.dg-account-detail-tile__value,.dg-account-form__section-title,.dg-account-form__section-subtitle,.dg-account-status,.dg-account-panel__link,.dg-account .dg-btn,.dg-account .woocommerce-orders-table th,.dg-account label')) {
                            for(const n of el.childNodes) if(n.nodeType===3 && n.textContent.trim()) n.textContent='LongTranslatedWordWithoutSpaces'.repeat(2);
                        }
                    });
                    const rows=await sweepWidths(page,stress?[320,390,640,768,1024,1280]:widths,measure,{settle:35});
                    const failed=rows.filter(r=>r.issues);
                    console.log(stress?'stress':'normal',failed.length,[...new Set(failed.map(r=>r.issues))].slice(0,5));
                    if(failed.length)process.exitCode=1;
                }
            }
        }
        assert.deepEqual(errors,[]);
        await done();
    } finally {await browser.close();fixture('clean');}
})();
