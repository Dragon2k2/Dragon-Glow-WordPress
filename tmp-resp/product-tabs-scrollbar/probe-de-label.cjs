/**
 * German mobile label: which abbreviated form fits the 280px strip at 320px
 * once the tab gap is reduced? Measures candidate labels with candidate gaps.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-de-label.cjs
 */
const { chromium } = require('playwright');

const BASE = 'https://dragonglow.freehosting.dev/product/browluxe-define-brow-mascara/?dg_lang=de';
const CB = Date.now();

const LABELS = ['Bewertungen (2,4 Mio.)', 'Bewertungen (2,4Mio.)', 'Bewertungen (2,4M)', 'Bewertungen (2,4 Mio)'];
const GAPS = [32, 24, 16, 12, 8];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${BASE}&cb=${CB}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
  await page.evaluate(() => document.fonts && document.fonts.ready);

  for (const w of [320, 360]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(150);

    const base = await page.evaluate(() => {
      const nav = document.querySelector('#product-tabs nav[role="tablist"]');
      const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
      return {
        content: nav.clientWidth,
        tabCount: tabs.length,
        firstW: Math.round(tabs[0].getBoundingClientRect().width * 10) / 10,
        firstLabel: tabs[0].textContent.trim(),
        font: getComputedStyle(tabs[0]).fontSize,
      };
    });
    console.log(`\n@${w}px  content ${base.content}  tabs ${base.tabCount}  "${base.firstLabel}" ${base.firstW}px  font ${base.font}`);

    for (const label of LABELS) {
      const row = [];
      for (const gap of GAPS) {
        const r = await page.evaluate(
          ({ label, gap }) => {
            const nav = document.querySelector('#product-tabs nav[role="tablist"]');
            const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
            const last = tabs[tabs.length - 1];
            const prevHTML = last.innerHTML;
            const prevGap = nav.style.columnGap;

            last.textContent = label;
            nav.style.columnGap = gap + 'px';

            const firstW = tabs[0].getBoundingClientRect().width;
            const lastW = last.getBoundingClientRect().width;
            const total = firstW + lastW + gap;
            const slack = Math.round((nav.clientWidth - total) * 10) / 10;

            last.innerHTML = prevHTML;
            nav.style.columnGap = prevGap;
            return { lastW: Math.round(lastW * 10) / 10, slack };
          },
          { label, gap }
        );
        row.push(`${gap}px:${r.slack >= 0 ? 'OK(+' + r.slack + ')' : 'OVER(' + r.slack + ')'}`);
      }
      console.log(`  "${label}" -> ${row.join('  ')}`);
    }
  }

  await browser.close();
})();
