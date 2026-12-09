const { chromium } = require('playwright');
const path = require('path');

const dir = 'C:/du-an-html/Dragon-Glow-WordPress-main/tmp-resp/doc-filter';
const PAGES = ['terms', 'cookie', 'privacy', 'a11y'];

function lum(r, g, b) {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const ratio = (a, b) => {
  const l1 = Math.max(a, b);
  const l2 = Math.min(a, b);
  return (l1 + 0.05) / (l2 + 0.05);
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  let failures = 0;

  for (const key of PAGES) {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
    await page.goto('file:///' + path.join(dir, `page-${key}.html`).replace(/\\/g, '/'), { waitUntil: 'load' });
    await page.evaluate(() => (document.querySelector('.dg-search-empty').hidden = false));
    await page.waitForTimeout(150);

    const boxes = await page.evaluate(() => {
      const card = document.querySelector('.dg-search-empty');
      const pick = (sel) => {
        const el = card.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, color: getComputedStyle(el).color, text: el.textContent.trim() };
      };
      const cr = card.getBoundingClientRect();
      return {
        card: { x: cr.x, y: cr.y, w: cr.width, h: cr.height },
        title: pick('.dg-search-empty__title'),
        text: pick('.dg-search-empty__text'),
        action: pick('.dg-search-empty__action'),
        actionBorder: pick('.dg-search-empty__action') ? getComputedStyle(card.querySelector('.dg-search-empty__action')).borderColor : null,
        actionBg: pick('.dg-search-empty__action') ? getComputedStyle(card.querySelector('.dg-search-empty__action')).backgroundColor : null,
      };
    });

    const shot = await page.screenshot();
    const png = await browser.newPage();
    // Decode pixel data in-page via canvas (no extra deps).
    const pixels = await png.evaluate(async (b64) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const dpr = 2;
      const sample = (x, y, w, h) => {
        const d = ctx.getImageData(Math.round(x * dpr), Math.round(y * dpr), Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr))).data;
        const counts = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const k = d[i] + ',' + d[i + 1] + ',' + d[i + 2];
          counts.set(k, (counts.get(k) || 0) + 1);
        }
        // darkest and lightest clusters
        let dark = null, light = null, dk = -1, lk = -1;
        for (const [k, n] of counts) {
          const [r, g, b] = k.split(',').map(Number);
          const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (dk < 0 || l < dk) { dk = l; dark = [r, g, b]; }
          if (lk < 0 || l > lk) { lk = l; light = [r, g, b]; }
        }
        return { dark, light };
      };
      return {
        cardSample: sample(0, 0, 0, 0) && null,
      };
    }, shot.toString('base64')).catch(() => null);
    await png.close();

    // Simpler & reliable: read the rendered colours, composite the card's
    // semi-transparent white over the page background, then compute contrast.
    const computed = await page.evaluate(() => {
      const card = document.querySelector('.dg-search-empty');
      const parse = (s) => {
        const m = s.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const p = m[1].split(',').map((v) => parseFloat(v.trim()));
        return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
      };
      const over = (fg, bg) => ({
        r: fg.r * fg.a + bg.r * (1 - fg.a),
        g: fg.g * fg.a + bg.g * (1 - fg.a),
        b: fg.b * fg.a + bg.b * (1 - fg.a),
        a: 1,
      });
      const pageBg = parse(getComputedStyle(document.body).backgroundColor);
      const cardBg = over(parse(getComputedStyle(card).backgroundColor), pageBg);
      const out = { cardBg };
      for (const sel of ['.dg-search-empty__title', '.dg-search-empty__text', '.dg-search-empty__action']) {
        const el = card.querySelector(sel);
        const cs = getComputedStyle(el);
        const fg = parse(cs.color);
        const ownBg = parse(cs.backgroundColor);
        const surface = ownBg && ownBg.a > 0 ? over(ownBg, cardBg) : cardBg;
        out[sel] = { fg: over(fg, surface), surface, fs: cs.fontSize, fw: cs.fontWeight };
      }
      return out;
    });

    const checks = [
      ['title', 4.5],
      ['text', 4.5],
      ['.dg-search-empty__action', 4.5],
    ];
    const lines = [];
    let pageBad = 0;
    for (const sel of ['.dg-search-empty__title', '.dg-search-empty__text', '.dg-search-empty__action']) {
      const d = computed[sel];
      const c = ratio(lum(d.fg.r, d.fg.g, d.fg.b), lum(d.surface.r, d.surface.g, d.surface.b));
      const need = 4.5;
      const ok = c >= need;
      if (!ok) pageBad++;
      lines.push(`${sel.replace('.dg-search-empty__', '')}=${c.toFixed(2)}:1 ${ok ? 'AA' : 'FAIL'}`);
    }
    if (pageBad) failures++;
    console.log(key.padEnd(8), lines.join('  '));
    await page.close();
  }

  await browser.close();
  console.log(failures === 0 ? '\nCONTRAST: all text meets WCAG AA (>=4.5:1)' : `\nCONTRAST FAILURES in ${failures} page(s)`);
  if (failures) process.exitCode = 1;
})();
