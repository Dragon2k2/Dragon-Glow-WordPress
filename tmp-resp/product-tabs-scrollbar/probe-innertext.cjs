/**
 * Two questions, measured not guessed:
 *   1. Does `display: none` really remove the losing variant from innerText
 *      (i.e. is only ONE number ever painted and announced)?
 *   2. German header at 320px wrapped to 2 lines in the harness. Was the
 *      BASELINE (51 reviews) also 2 lines there, or did the millions figure
 *      make it worse?
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-innertext.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = path.resolve(__dirname, '../../wp-content/themes/dragon-glow');
const BASE = 'https://dragonglow.freehosting.dev/product/browluxe-define-brow-mascara/';
const CB = Date.now();

const HEADER_CANDIDATES = {
  de: [
    { tag: 'baseline-51', text: '(51 verifizierte Bewertungen)' },
    { tag: 'short-2,4M', text: '(2,4M verifizierte Bewertungen)' },
    { tag: 'short-2,4Mio', text: '(2,4 Mio. verifizierte Bewertungen)' },
    { tag: 'full', text: '(2.431.908 verifizierte Bewertungen)' },
  ],
  en: [
    { tag: 'baseline-51', text: '(51 verified reviews)' },
    { tag: 'short-2.4M', text: '(2.4M verified reviews)' },
    { tag: 'full', text: '(2,431,908 verified reviews)' },
  ],
};

(async () => {
  const labels = JSON.parse(
    require('child_process')
      .execSync('php tmp-resp/product-tabs-scrollbar/dump-labels.php', {
        cwd: path.resolve(__dirname, '../..'),
        encoding: 'utf8',
      })
      .trim()
  );

  const cssText = [path.join(THEME, 'style.css'), path.join(THEME, 'assets/css/product.css')]
    .map((f) => fs.readFileSync(f, 'utf8'))
    .join('\n\n');

  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    const page = await ctx.newPage();
    await page.goto(`${BASE}?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
    await page.waitForSelector('#product-tabs nav[role="tablist"]', { timeout: 90000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.addStyleTag({ content: cssText });

    console.log(`\n===== ${lang.toUpperCase()} =====`);

    for (const w of [320, 360, 390, 768, 1280]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(140);

      // 1. innerText vs textContent with the real markup
      const vis = await page.evaluate(
        ({ labels }) => {
          const a = document.querySelector('#product-info a[href="#product-tabs"]');
          a.innerHTML = '(' + labels.header + ')';
          const nav = document.querySelector('#product-tabs nav[role="tablist"]');
          const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
          const last = tabs[tabs.length - 1];
          last.innerHTML = labels.tab;
          return {
            headerTextContent: a.textContent.replace(/\s+/g, ' ').trim(),
            headerInnerText: a.innerText.replace(/\s+/g, ' ').trim(),
            tabTextContent: last.textContent.replace(/\s+/g, ' ').trim(),
            tabInnerText: last.innerText.replace(/\s+/g, ' ').trim(),
          };
        },
        { labels: labels[lang] }
      );
      console.log(`${lang}@${w} header  innerText="${vis.headerInnerText}"`);
      console.log(`${lang}@${w} tab     innerText="${vis.tabInnerText}"`);
      if (w === 320) {
        console.log(`         (textContent has both: "${vis.headerTextContent}")`);
      }

      // 2. header line count per candidate label
      if (w <= 390) {
        for (const c of HEADER_CANDIDATES[lang]) {
          const r = await page.evaluate((c) => {
            const a = document.querySelector('#product-info a[href="#product-tabs"]');
            const prev = a.innerHTML;
            a.innerHTML = '(' + c.text + ')';
            const range = document.createRange();
            range.selectNodeContents(a);
            const tops = new Set();
            for (const rect of range.getClientRects()) if (rect.width > 1) tops.add(Math.round(rect.top));
            const box = a.getBoundingClientRect();
            const row = a.parentElement.getBoundingClientRect();
            const res = {
              lines: tops.size,
              width: Math.round(box.width),
              clipped: box.right > row.right + 1,
              rowW: Math.round(row.width),
            };
            a.innerHTML = prev;
            return res;
          }, c);
          console.log(`   ${lang}@${w} ${c.tag.padEnd(14)} ${r.lines}L ${r.width}px clipped=${r.clipped} (row ${r.rowW})`);
        }
      }
    }

    await page.close();
  }

  await browser.close();
})();
