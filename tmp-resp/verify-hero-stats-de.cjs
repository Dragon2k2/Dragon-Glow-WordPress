const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    const page = await browser.newPage();
    const theme = path.resolve('wp-content/themes/dragon-glow');
    const home = fs.readFileSync(path.join(theme, 'assets/css/home.css'), 'utf8');
    const css = home.slice(home.indexOf('/* Reserve room for the longer German proof labels'), home.indexOf('/* Laptop preset only:'));
    const tokenFile = fs.readFileSync(path.join(theme, 'style.css'), 'utf8');
    const tokens = ':root {' + tokenFile.split('\n').filter(line => /--hero-(stats-de-|stat-label-size-de)/.test(line)).join('\n') + '}';
    const measure = () => page.evaluate(() => {
        const stats = document.querySelector('.dg-home-hero__stats');
        const labels = [...stats.querySelectorAll('.dg-home-hero__stat-label')].map(e => {
            const box = e.getBoundingClientRect();
            const style = getComputedStyle(e);
            return { width: box.width, height: box.height, font: style.font, lines: Math.round(box.height / parseFloat(style.lineHeight)) };
        });
        return { labels, overflow: document.documentElement.scrollWidth > innerWidth, statsOverflow: stats.scrollWidth > stats.clientWidth + 1 };
    });
    for (const lang of ['de', 'en']) {
        await page.goto(`https://dragonglow.freehosting.dev/?dg_lang=${lang}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const original = await page.evaluate(() => document.querySelector('link[href*="/assets/css/home.css"]').href);
        for (const width of [320, 390, 640, 768, 1024, 1100, 1279, 1280, 1440, 1536]) {
            await page.setViewportSize({ width, height: 1000 });
            await page.evaluate(() => { document.querySelectorAll('[data-stats-verification]').forEach(e => e.remove()); });
            const before = await measure();
            await page.addStyleTag({ content: tokens + '\n' + css }).then(h => h.evaluate(e => e.dataset.statsVerification = 'true'));
            const after = await measure();
            if (lang === 'de' && width >= 1024) assert.deepEqual(after.labels.map(e => e.lines), [2, 2], `${lang} ${width}: labels`);
            if (lang === 'en' || width < 1024) assert.deepEqual(after.labels, before.labels, `${lang} ${width}: unchanged labels`);
            assert.equal(after.overflow, before.overflow, `${lang} ${width}: no new page overflow`);
            if (width >= 1024) assert.equal(after.statsOverflow, false, `${lang} ${width}: stats overflow`);
            console.log(JSON.stringify({ lang, width, before: before.labels.map(e => e.lines), after }));
            if (lang === 'de' && width === 1536) await page.locator('.dg-home-hero__stats').screenshot({ path: 'tmp-resp/hero-stats-de-after.png' });
        }
        console.log(`Verified against ${original}`);
    }
    await browser.close();
})().catch(error => { console.error(error); process.exitCode = 1; });
