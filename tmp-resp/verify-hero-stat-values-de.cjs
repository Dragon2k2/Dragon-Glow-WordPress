const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
        const page = await browser.newPage();
        const root = 'wp-content/themes/dragon-glow/';
        const home = fs.readFileSync(root + 'assets/css/home.css', 'utf8');
        const rule = home.match(/html:lang\(de\) \.dg-home-hero \.dg-home-hero__stat-value \{[^}]+\}/)[0];
        const token = fs.readFileSync(root + 'style.css', 'utf8').match(/--hero-stat-value-size-de:[^;]+;/)[0];
        for (const lang of ['de', 'en']) {
            await page.goto('https://dragonglow.freehosting.dev/?dg_lang=' + lang, { waitUntil: 'networkidle' });
            await page.evaluate(() => document.fonts.ready);
            const style = await page.addStyleTag({ content: ':root {' + token + '}\n' + rule });
            for (const width of [320, 390, 640, 768, 1024, 1280, 1536]) {
                await page.setViewportSize({ width, height: 1000 });
                const read = () => page.locator('.dg-home-hero__stat-value').evaluateAll(elements => elements.map(e => ({ text: e.textContent.trim(), size: getComputedStyle(e).fontSize })));
                await style.evaluate(e => e.sheet.disabled = true);
                const before = await read();
                await style.evaluate(e => e.sheet.disabled = false);
                const after = await read();
                if (lang === 'de') assert.deepEqual(after.map(e => e.size), ['21px', '21px']);
                else assert.deepEqual(after, before);
                console.log(JSON.stringify({ lang, width, before, after }));
            }
        }
        console.log('PASS: German values are 21px; English values unchanged.');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
