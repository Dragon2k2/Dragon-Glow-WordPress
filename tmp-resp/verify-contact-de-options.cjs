const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({ channel: 'chrome', headless: true });
 const page = await browser.newPage({ viewport: { width: 320, height: 800 } });
 try {
  for (const lang of ['de', 'en']) {
   await page.goto('https://dragonglow.freehosting.dev/contact/?dg_lang=' + lang, { waitUntil: 'domcontentloaded', timeout: 60000 });
   await page.waitForFunction(() => getComputedStyle(document.querySelector('#contact-subject')).appearance === 'base-select');
   await page.evaluate(() => document.fonts.ready);
   for (const width of [320, 390, 639, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const select = page.locator('#contact-subject');
    await select.scrollIntoViewIfNeeded();
    const measure = () => select.evaluate(el => ({
     lang: document.documentElement.lang,
     options: [...el.options].map(o => {
      const s = getComputedStyle(o), r = o.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(o);
      const text = range.getBoundingClientRect();
      return { value: o.value, width: r.width, client: o.clientWidth, scroll: o.scrollWidth, whiteSpace: s.whiteSpace, padding: s.padding, textRight: text.right, right: r.right, height: r.height };
     }),
     picker: { width: getComputedStyle(el, '::picker(select)').width, overflowX: getComputedStyle(el, '::picker(select)').overflowX },
     docOverflow: document.documentElement.scrollWidth - innerWidth
    }));
    await select.click();
    const before = await measure();
    await page.keyboard.press('Escape');
    if (process.argv.includes('--baseline')) { console.log(JSON.stringify({ lang, width, before })); continue; }
    const css = fs.readFileSync('wp-content/themes/dragon-glow/assets/css/contact.css', 'utf8');
    const tokens = fs.readFileSync('wp-content/themes/dragon-glow/style.css', 'utf8').match(/--contact-[^;]+;/g) || [];
    const style = await page.addStyleTag({ content: ':root {' + tokens.join('\n') + '}\n' + css });
    await select.click();
    const after = await measure();
    if (lang === 'de' && width < 640) {
     for (const o of after.options) {
      assert(o.scroll <= o.client + 1, `German ${width} ${o.value}: horizontal overflow`);
      assert(o.textRight <= o.right - 15, `German ${width} ${o.value}: missing right padding`);
     }
     assert.equal(after.docOverflow, 0);
     if (width === 320) await page.screenshot({ path: 'tmp-resp/contact-de-options-320.png' });
    } else assert.deepEqual(after, before, `${lang} ${width}: regression`);
    console.log(JSON.stringify({ lang, width, before, after }));
    await page.keyboard.press('Escape');
    await style.evaluate(el => el.remove());
   }
  }
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
