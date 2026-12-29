'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
if (new URL(baseURL).hostname !== 'localhost') throw Error('Local only');
setTimeout(() => process.exit(2), 120000).unref();

function measure() {
    const main = document.querySelector('#main-content');
    const form = main.querySelector('#dg-contact-form');
    const row = form.querySelector('.dg-contact-form__row');
    const issues = [];
    for (const el of main.querySelectorAll('h1,h3,p,form,button,.dg-contact-field,.dg-contact-panel,select')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) issues.push(el.tagName);
    }
    for (const label of form.querySelectorAll('label')) {
        const box = label.getBoundingClientRect();
        const field = label.parentElement.getBoundingClientRect();
        if (box.right > field.right || box.bottom > field.bottom || box.top < field.top) issues.push('label');
    }
    return {form:form.clientWidth, columns:getComputedStyle(row).gridTemplateColumns.split(' ').length, issues:[...new Set(issues)].join(',')};
}

(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/contact/',lang,width:1440});
            page.on('pageerror', e => { console.error(e.message); process.exitCode=1; });
            await page.evaluate(() => document.fonts.ready);
            const form = page.locator('#dg-contact-form');
            console.log(page.url(), await page.evaluate(()=>[document.querySelector('link[href*="contact.css"]').href,document.querySelector('h1').innerText]));
            if (await form.evaluate(f=>f.checkValidity())) throw Error('Empty form accepted');
            const rows = await sweepWidths(page,[320,360,375,390,430,480,540,639,640,767,768,820,912,1023,1024,1100,1152,1279,1280,1440],measure);
            console.table(rows.filter(r=>r.issues || [320,640,768,1024,1440].includes(r.width)));
            await page.emulateMedia({reducedMotion:'reduce'});
            const email = form.locator('input[type=email]');
            await email.fill('invalid');
            if (!await email.evaluate(e=>e.validity.typeMismatch)) throw Error('Invalid email accepted');
            await email.fill('contact@example.test');
            if (!await email.evaluate(e=>e.checkValidity())) throw Error('Valid email rejected');
            await page.evaluate(()=>{
                for (const e of document.querySelectorAll('#main-content h1,#main-content h3,#main-content p,#dg-contact-form label,#dg-submit-btn,#dg-contact-form option')) e.append(' LongTranslationWithoutSpacesForLayoutTesting');
                document.querySelector('#dg-contact-msg').hidden=false;
            });
            const extra = await sweepWidths(page,[390,640,768,1024,1440,320],measure);
            console.log('Stress failures:',extra.filter(r=>r.issues).map(r=>[r.width,r.issues]));
            const select = form.locator('select');
            await select.click({timeout:5000});
            const overflow = await select.evaluate(s=>[...s.options].some(o=>o.clientWidth && o.scrollWidth>o.clientWidth+1));
            await page.keyboard.press('Escape');
            console.log('Picker overflow:',overflow);
            if(overflow || [...rows,...extra].some(r=>r.issues)) process.exitCode=1;
            await done();
        }
    } finally { await browser.close(); }
})();
