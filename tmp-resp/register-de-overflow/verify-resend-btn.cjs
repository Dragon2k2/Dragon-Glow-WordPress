'use strict';
const { chromium } = require('playwright');
const { baseURL, openPage } = require('../lib/target.cjs');
if (baseURL !== 'http://localhost/wordpress-6.8.3-vi/wordpress') throw new Error('Local only');

const WIDTHS = [305, 320, 340, 360, 390, 414, 430, 480, 560, 639, 640, 768, 1024, 1279, 1280];
let fails = 0;
function check(ok, label, detail) {
  if (!ok) { fails++; console.log('FAIL', label, detail); }
}

async function reachCheckEmail(browser, lang, reducedMotion) {
  const { page, done } = await openPage(browser, { lang, path: '/login/?auth=forgot-password', waitFor: 'input[name="user_login"]', reducedMotion });
  await page.fill('input[name="user_login"]', 'test@example.com');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }),
    page.click('button.dg-login__submit'),
  ]);
  await page.waitForSelector('.dg-recovery__resend-button');
  return { page, done };
}

function measure() {
  return (sel) => {
    const btn = document.querySelector(sel);
    const form = btn.closest('form');
    const txt = btn.querySelector('[data-dg-loading-text]');
    const ico = btn.querySelector('.material-symbols-outlined');
    const br = btn.getBoundingClientRect(), tr = txt.getBoundingClientRect(), ir = ico.getBoundingClientRect();
    const cs = getComputedStyle(btn);
    const rg = document.createRange(); rg.selectNodeContents(txt);
    return {
      text: txt.textContent.trim(),
      h: +br.height.toFixed(1), formH: +form.getBoundingClientRect().height.toFixed(1),
      dir: cs.flexDirection, fs: cs.fontSize, ls: cs.letterSpacing, gap: cs.gap,
      lines: new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size,
      txtOver: txt.scrollWidth - txt.clientWidth,
      inside: tr.left >= br.left + 8 && tr.right <= br.right - 8 && tr.top >= br.top + 4 && tr.bottom <= br.bottom - 4,
      docOvf: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ver: (performance.getEntriesByType('resource').find(e => e.name.includes('login.css')) || {}).name || '',
    };
  };
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const lang of ['de', 'en']) {
      const { page, done } = await reachCheckEmail(browser, lang);
      let lastVer = '';
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.addStyleTag({ content: '.dg-login__submit { transition: none !important; }' });
        await page.waitForTimeout(35);
        const d = await page.evaluate(measure(), '.dg-recovery__resend-button');
        check(d.h === 48 && d.formH === 48, `${lang}@${w} resend height`, `${d.h}/${d.formH}`);
        check(d.dir === 'row' && d.lines === 1 && d.txtOver === 0 && d.inside, `${lang}@${w} resend layout`, JSON.stringify(d));
        check(d.docOvf === 0, `${lang}@${w} docOverflow`, d.docOvf);
        lastVer = d.ver;
        console.log(`${lang.toUpperCase()} ${w} "${d.text}" H${d.h}/form${d.formH}/${d.dir}/L${d.lines}/in${d.inside ? 1 : 0} ovf=${d.docOvf}`);
      }
      check(lastVer.includes('ver=1.20.61'), `${lang} login.css version`, lastVer);
      await done();
    }
    // Regression: the forgot-password stacked button must stay intact for DE mobile.
    const { page, done } = await openPage(browser, { lang: 'de', path: '/login/?auth=forgot-password', waitFor: 'button.dg-login__submit' });
    for (const w of [305, 320, 390, 639, 640, 1024, 1279]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.addStyleTag({ content: '.dg-login__submit { transition: none !important; }' });
      await page.waitForTimeout(35);
      const d = await page.evaluate(measure(), 'button.dg-login__submit');
      if (w <= 639) {
        check(d.dir === 'column' && d.h === 68 && d.lines === 2, `de forgot@${w} stacked`, JSON.stringify(d));
      } else {
        check(d.dir === 'row' && d.h === 48 && d.lines === 1, `de forgot@${w} normal`, JSON.stringify(d));
      }
      console.log(`DE forgot ${w} H${d.h}/${d.dir}/L${d.lines}`);
    }
    await done();
    // Reduced motion + loading on check-email.
    const rm = await reachCheckEmail(browser, 'de', 'reduce');
    await rm.page.setViewportSize({ width: 320, height: 900 });
    await rm.page.waitForTimeout(60);
    const r = await rm.page.evaluate(measure(), '.dg-recovery__resend-button');
    check(r.h === 48 && r.inside && r.docOvf === 0, 'reduced-motion 320', r);
    await rm.page.evaluate(() => document.querySelector('.dg-recovery__resend-button').classList.add('dg-loading'));
    const ld = await rm.page.evaluate(() => {
      const btn = document.querySelector('.dg-recovery__resend-button');
      return { h: btn.getBoundingClientRect().height, txtOp: getComputedStyle(btn.querySelector('[data-dg-loading-text]')).opacity };
    });
    check(ld.h === 48 && ld.txtOp === '0', 'loading state', ld);
    console.log('REDUCED-MOTION', JSON.stringify(r), 'LOADING', JSON.stringify(ld));
    await rm.done();
  } finally {
    await browser.close();
  }
  console.log(fails === 0 ? 'ALL PASS' : `${fails} FAILS`);
  process.exit(fails ? 1 : 0);
})();
