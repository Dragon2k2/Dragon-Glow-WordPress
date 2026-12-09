const { chromium } = require('playwright');
(async () => {
    const browser = await chromium.launch({ headless: true, channel: 'chrome' });
    const page = await browser.newPage();
    await page.goto('https://dragonglow.freehosting.dev/contact/?dg_lang=de', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.dg-contact-panel').parentElement).display === 'grid');
    for (const width of [390, 640, 768, 1023, 1024, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        const result = await page.evaluate(() => {
            const visual = document.querySelector('#contact-parallax-img').parentElement.parentElement;
            const panel = document.querySelector('.dg-contact-panel');
            const measure = () => {
                const a = visual.getBoundingClientRect(), b = panel.getBoundingClientRect();
                return { visualOrder: getComputedStyle(visual).order, panelOrder: getComputedStyle(panel).order, visualX: a.x, visualY: a.y, panelX: b.x, panelY: b.y, visualWidth: a.width, panelWidth: b.width };
            };
            visual.classList.remove('order-1'); visual.classList.add('order-2');
            panel.classList.remove('order-2'); panel.classList.add('order-1');
            const before = measure();
            visual.classList.replace('order-2', 'order-1');
            panel.classList.replace('order-1', 'order-2');
            const after = measure();
            return { width: innerWidth, before, after, pass: innerWidth < 1024 ? after.visualY < after.panelY : JSON.stringify(before) === JSON.stringify(after), overflow: document.documentElement.scrollWidth > innerWidth };
        });
        console.log(JSON.stringify(result));
        if (!result.pass || result.overflow) throw Error('Layout failed');
    }
    await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
