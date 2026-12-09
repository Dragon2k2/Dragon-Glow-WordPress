const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');
const cssPath = 'wp-content/themes/dragon-glow/assets/css/careers.css';
const fix = '/* Fill the taller German text column on landscape tablets. */\n@media (min-width: 1024px) and (max-width: 1279px) {\n\t.dg-careers-life-media:lang(de) {\n\t\theight: auto;\n\t\tmin-height: 80vh;\n\t}\n}';
const css = fs.readFileSync(cssPath, 'utf8');
const baseline = css.replace(fix, '');
const finalCss = css.includes(fix) ? css : css + '\n' + fix;
const measure = page => page.evaluate(() => {
  const s = document.querySelector('.dg-careers-life');
  const m = s.querySelector('.dg-careers-life-media');
  const i = m.querySelector('img');
  const r = el => { const b = el.getBoundingClientRect(); return {x:b.x,y:b.y,width:b.width,height:b.height}; };
  return { lang:document.documentElement.lang, section:r(s), media:r(m), image:r(i), overflow:document.documentElement.scrollWidth-innerWidth };
});
(async () => {
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    for (const lang of ['de','en']) {
      await page.goto('https://dragonglow.freehosting.dev/careers/?dg_lang='+lang,{waitUntil:'domcontentloaded',timeout:60000});
      await page.addStyleTag({content:baseline});
      await page.evaluate(()=>document.fonts.ready);
      for (const width of [390,640,767,768,834,1023,1024,1100,1279,1280,1440]) {
        await page.setViewportSize({width,height:661});
        await page.locator('.dg-careers-life').scrollIntoViewIfNeeded();
        const before = await measure(page);
        assert.ok(before.lang.startsWith(lang), 'Correct page language');
        const style = await page.addStyleTag({content:finalCss});
        const after = await measure(page);
        if (lang === 'de' && width >= 768 && width <= 1279) {
          assert.ok(Math.abs(after.section.height-after.media.height)<1, 'Equal height '+width);
          assert.ok(Math.abs(after.section.y-after.media.y)<1, 'Equal top '+width);
          assert.ok(Math.abs(after.image.height-after.media.height)<1, 'Image fills media');
        }
        if (lang === 'en' || width < 1024 || width >= 1280) assert.deepEqual(after,before,'Unchanged '+lang+' '+width);
        assert.ok(after.overflow<=0,'No overflow');
        console.log(JSON.stringify({lang,width,before:before.media.height,section:after.section.height,after:after.media.height,pass:true}));
        if (lang==='de' && width===1024 && process.argv.includes('--screenshot')) await page.locator('.dg-careers-life').screenshot({path:'tmp-resp/careers-life-de-tablet-after.png'});
        await style.evaluate(el=>el.remove());
      }
    }
    console.log('ALL PASS');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
