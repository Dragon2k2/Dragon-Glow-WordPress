const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
    const theme = path.resolve(__dirname, '../../wp-content/themes/dragon-glow');
    const home = fs.readFileSync(path.join(theme, 'assets/css/home.css'), 'utf8');
    const tokens = fs.readFileSync(path.join(theme, 'style.css'), 'utf8');
    const baseline = home.replace(/\/\* German translation is longer[\s\S]*?(?=\/\* ========== Hero Headline Gradient)/, '');
    assert.notEqual(home, baseline);
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
        const results = [];
        for (const lang of ['de', 'en']) {
            const page = await browser.newPage({ reducedMotion: 'reduce' });
            await page.route('**/dragon-glow/assets/css/home.css*', r => r.fulfill({ contentType: 'text/css', body: baseline }));
            await page.route('**/dragon-glow/style.css*', r => r.fulfill({ contentType: 'text/css', body: tokens }));
            await page.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}`, { waitUntil: 'networkidle', timeout: 60000 });
            await page.evaluate(() => document.fonts.ready);
            assert.equal(await page.evaluate(() => document.documentElement.lang.startsWith('de')), lang === 'de');
            const measure = async width => {
                await page.setViewportSize({ width, height: 1000 });
                return page.evaluate(() => {
                    const t = document.querySelector('.dg-glaze-orb-text'), o = t.parentElement;
                    const s = getComputedStyle(t), os = getComputedStyle(o);
                    const canvas = document.createElement('canvas').getContext('2d');
                    canvas.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
                    const text = Math.max(...t.innerHTML.replace(/<br\s*\/?\s*>/gi, ' ').replace(/<[^>]*>/g, '').trim().toUpperCase().split(/\s+/).map(line => canvas.measureText(line).width + line.length * (parseFloat(s.letterSpacing) || 0)));
                    const orb = parseFloat(os.width);
                    return { orb, text, inset: (orb - text) / 2, font: s.fontSize, spacing: s.letterSpacing, height: os.height, display: os.display, right: os.right, bottom: os.bottom };
                });
            };
            const widths = [320, 390, 639, 640, 768, 1023, 1024, 1025, 1280, 1536];
            const before = {};
            for (const w of widths) before[w] = await measure(w);
            if (lang === 'de') assert(before[1536].inset < 0, 'Reproduce German overflow before fix');
            await page.addStyleTag({ content: home.match(/\/\* German translation is longer[\s\S]*?(?=\/\* ========== Hero Headline Gradient)/)[0] });
            for (const w of widths) {
                const after = await measure(w);
                if (lang === 'en') assert.deepEqual(after, before[w], `English changed at ${w}`);
                else {
                    assert(after.inset >= 8, `Insufficient German inset at ${w}: ${after.inset}`);
                    for (const key of ['orb', 'height', 'right', 'bottom']) assert.equal(after[key], before[w][key]);
                }
                results.push({ lang, width: w, beforeInset: before[w].inset, afterInset: after.inset, font: after.font });
            }
            await page.emulateMedia({ reducedMotion: 'no-preference' });
            if (lang === 'de') {
                assert((await measure(390)).inset >= 8);
                await page.setViewportSize({ width: 1536, height: 1000 });
                await page.locator('.dg-home-hero__orb').screenshot({ path: path.join(__dirname, 'orb-de-after.png'), animations: 'disabled' });
            }
            await page.close();
        }
        console.log(JSON.stringify({ status: 'PASS', results, motionModes: 'PASS' }, null, 2));
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
