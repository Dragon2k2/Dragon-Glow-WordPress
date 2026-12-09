const { chromium } = require('playwright');
const path = require('path');

const dir = 'C:/du-an-html/Dragon-Glow-WordPress-main/tmp-resp/doc-filter';
const PAGES = [
  { key: 'terms', input: '#dg-terms-search' },
  { key: 'cookie', input: '#dg-cookie-search' },
  { key: 'privacy', input: '#dg-privacy-search' },
  { key: 'a11y', input: '#dg-a11y-search' },
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  let bad = 0;

  for (const pg of PAGES) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto('file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });

    const d = await page.evaluate(() => {
      const card = document.querySelector('.dg-search-empty');
      card.hidden = false;

      // Glyph width via Range: the inline-flex box is the container, not the glyph.
      const textW = (el) => {
        const r = document.createRange();
        r.selectNodeContents(el);
        const rects = r.getClientRects();
        return rects.length ? Math.round(rects[0].width) : 0;
      };

      const emptyIcon = card.querySelector('.dg-search-empty__icon');
      const barIcon = document.querySelector('.dg-search-field__icon');
      return {
        emptyIconTextW: textW(emptyIcon),
        emptyIconFontSize: parseFloat(getComputedStyle(emptyIcon).fontSize),
        barIconTextW: textW(barIcon),
        barIconFontSize: parseFloat(getComputedStyle(barIcon).fontSize),
        emptyIconChar: emptyIcon.textContent,
        barIconChar: barIcon.textContent,
      };
    });

    // A ligature collapses "search_off" to one glyph: width ≈ font-size.
    // Falling back to Geist renders the literal string, ~4-5x wider.
    const emptyOk = d.emptyIconTextW <= d.emptyIconFontSize * 1.8;
    const barOk = d.barIconTextW <= d.barIconFontSize * 1.8;
    if (!emptyOk || !barOk) bad++;

    console.log(
      pg.key.padEnd(8),
      `empty "${d.emptyIconChar}" glyph=${d.emptyIconTextW}px @${d.emptyIconFontSize}px ${emptyOk ? 'LIGATURE' : 'FALLBACK'}`,
      `| bar "${d.barIconChar}" glyph=${d.barIconTextW}px @${d.barIconFontSize}px ${barOk ? 'LIGATURE' : 'FALLBACK'}`
    );
    await page.close();
  }

  await browser.close();
  console.log(bad === 0 ? '\nALL LIGATURES OK' : `\n${bad} page(s) fall back`);
  if (bad) process.exitCode = 1;
})();
