'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage, sweepWidths } = require('./lib/target.cjs');
if (new URL(baseURL).hostname !== 'localhost') throw Error('Local only');
setTimeout(() => process.exit(2), 120000).unref();

function measure() {
    const main = document.querySelector('#main-content');
    const grid = main.querySelector('.dg-story-commitment__tile--compact').parentElement;
    const hero = main.querySelector('h1').closest('section');
    const cards = [...grid.children];
    const issues = [];
    const numbers = main.querySelectorAll('.dg-story-alchemy__number');
    if (numbers.length !== 3) issues.push('alchemy count');
    for (const number of numbers) {
        const range = document.createRange();
        const text = number.firstChild;
        const start = text.data.search(/\d/);
        const top = i => {
            range.setStart(text, i);
            range.setEnd(text, i + 1);
            return range.getBoundingClientRect().top;
        };
        if (top(start) !== top(start + 1)) {
            issues.push('wrapped ' + number.textContent.trim());
        }
    }
    for (const node of main.querySelectorAll('h1,h2,h3,p,a')) {
        if (node.clientWidth && node.scrollWidth > node.clientWidth + 1) issues.push(node.tagName);
    }
    if (hero.scrollHeight > hero.clientHeight + 1 && hero.querySelector('h1').parentElement.offsetHeight > hero.clientHeight) issues.push('hero crop');
    if (cards.length !== 4 || grid.scrollWidth > grid.clientWidth + 1) issues.push('grid');
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    if (columns !== (innerWidth >= 768 ? 3 : 1)) issues.push('columns');
    return {columns, padding:cards.map(c=>parseFloat(getComputedStyle(c).paddingLeft).toFixed()).join('/'), issues:[...new Set(issues)].join(',')};
}

(async () => {
    const browser = await chromium.launch({channel:'chrome'});
    try {
        for (const lang of ['en','de']) {
            const {page,done} = await openPage(browser,{path:'/our-story/',lang,width:1440});
            page.on('pageerror', e => { console.error(e.message); process.exitCode=1; });
            await page.evaluate(() => document.fonts.ready);
            console.log(page.url(), await page.evaluate(()=>[document.querySelector('link[href*="our-story.css"]').href,document.querySelector('h1').innerText]));
            const rows = await sweepWidths(page,[320,360,390,430,480,540,639,640,767,768,800,820,912,960,1023,1024,1100,1279,1280,1440],measure);
            console.table(rows.filter(r=>r.issues || [320,640,768,912,1024,1440].includes(r.width)));
            await page.emulateMedia({reducedMotion:'reduce'});
            await page.evaluate(()=>{
                for (const e of document.querySelectorAll('#main-content h1,#main-content h2,#main-content h3,#main-content p,#main-content a.dg-story-eyebrow')) e.append(' LongTranslationWithoutSpacesForLayoutTesting');
            });
            const extra = await sweepWidths(page,[320,390,640,768,1024,1440],measure);
            console.log('Stress failures:',extra.filter(r=>r.issues).map(r=>[r.width,r.issues]));
            if([...rows,...extra].some(r=>r.issues)) process.exitCode=1;
            await done();
        }
    } finally { await browser.close(); }
})();
