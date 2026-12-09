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

  for (const pg of PAGES) {
    for (const width of [320, 390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.goto('file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });

      await page.evaluate(() => {
        const card = document.querySelector('.dg-search-empty');
        card.hidden = false;
      });

      const d = await page.evaluate((p) => {
        const input = document.querySelector(p.input);
        const card = document.querySelector('.dg-search-empty');
        const icon = card.querySelector('.dg-search-empty__icon');
        const barIcon = document.querySelector('.dg-search-field__icon');

        const box = (el) => el.getBoundingClientRect();
        // A Material symbol ligature is one glyph: its width tracks font-size.
        // A fallback would render the literal "search_off" and be far wider.
        const measure = (el, text) => {
          const cs = getComputedStyle(el);
          const c = document.createElement('canvas').getContext('2d');
          c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          return c.measureText(text).width;
        };

        const iconBox = box(icon);
        const inputBox = box(input);
        const cs = getComputedStyle(input);
        const c = document.createElement('canvas').getContext('2d');
        c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const phWidth = c.measureText(input.placeholder).width;

        return {
          iconGlyphW: Math.round(iconBox.width),
          iconFontSize: parseFloat(getComputedStyle(icon).fontSize),
          iconFallbackW: Math.round(measure(icon, 'search_off')),
          barIconW: Math.round(box(barIcon).width),
          barIconFallbackW: Math.round(measure(barIcon, 'search')),
          inputW: Math.round(inputBox.width),
          placeholder: input.placeholder,
          placeholderW: Math.round(phWidth),
          placeholderFits: phWidth <= inputBox.width,
          cardTextW: Math.round(box(card.querySelector('.dg-search-empty__text')).width),
        };
      }, pg);

      const glyphOk = d.iconGlyphW < d.iconFontSize * 1.6;
      const barGlyphOk = d.barIconW < 24 * 1.6;
      console.log(
        `${pg.key}@${width}`.padEnd(14),
        `emptyIcon=${d.iconGlyphW}px (fallback would be ${d.iconFallbackW}px) ${glyphOk ? 'LIGATURE' : 'FALLBACK!'}`,
        `| barIcon=${d.barIconW}px ${barGlyphOk ? 'LIGATURE' : 'FALLBACK!'}`,
        `| ph "${d.placeholder}" ${d.placeholderW}/${d.inputW}px ${d.placeholderFits ? 'fits' : 'CLIPPED'}`
      );
      await page.close();
    }
  }

  await browser.close();
})();
