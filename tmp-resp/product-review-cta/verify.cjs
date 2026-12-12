/**
 * GREEN verification for the mobile rating row.
 *
 * Live already serves the new .dg-count markup, so the only thing not yet
 * deployed is product.css from disk. Inject it last (exactly what a deploy plus
 * DG_VERSION bump does) and assert:
 *   1. the count label itself occupies ONE line, at every mobile width, both locales
 *   2. it does not overflow the card content box
 *   3. no horizontal document overflow
 *   4. tablet/desktop are byte-identical to before (row does not wrap, label 1 line)
 *   5. only ONE count variant is painted (innerText, not textContent)
 *
 * Usage: node tmp-resp/product-review-cta/verify.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = path.resolve(__dirname, '../../wp-content/themes/dragon-glow');
const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const SLUGS = ['blushbloome-petal-blush', 'browluxe-define-brow-mascara'];
const VIEWPORTS = [
  { w: 320, kind: 'mobile' },
  { w: 360, kind: 'mobile' },
  { w: 375, kind: 'mobile' },
  { w: 390, kind: 'mobile' },
  { w: 414, kind: 'mobile' },
  { w: 480, kind: 'mobile' },
  { w: 639, kind: 'mobile' },
  { w: 767, kind: 'mobile' },
  { w: 768, kind: 'tablet' },
  { w: 834, kind: 'tablet' },
  { w: 1024, kind: 'tablet' },
  { w: 1280, kind: 'desktop' },
  { w: 1440, kind: 'desktop' },
];

let pass = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) pass++;
  else failures.push(`${name} :: ${detail || ''}`);
}

const cssText = fs.readFileSync(path.join(THEME, 'assets/css/product.css'), 'utf8');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const lang of ['en', 'de']) {
    for (const slug of SLUGS) {
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(e.message));
      await page.goto(`${HOST}/product/${slug}/?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
        waitUntil: 'domcontentloaded',
        timeout: 90000,
      });
      await page.waitForSelector('#tab-reviews .dg-product-review-card', { state: 'attached', timeout: 90000 });
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.evaluate(() => {
        document.querySelectorAll('#product-tabs .dg-tab-pane').forEach((p) => p.classList.add('hidden'));
        document.getElementById('tab-reviews').classList.remove('hidden');
      });
      await page.addStyleTag({ content: cssText });

      console.log(`\n=== ${lang} / ${slug} ===`);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.w, height: 1200 });
        await page.waitForTimeout(130);
        const m = await page.evaluate(() => {
          const card = document.querySelector('#tab-reviews .dg-product-review-card');
          const row = card.querySelector('.dg-stars');
          const label = row.querySelector(':scope > span:last-child');
          const stars = row.querySelector(':scope > span.flex');

          const range = document.createRange();
          range.selectNodeContents(label);
          const tops = new Set();
          for (const r of range.getClientRects()) if (r.width > 1) tops.add(Math.round(r.top));

          const cs = getComputedStyle(card);
          const cardBox = card.getBoundingClientRect();
          const padR = parseFloat(cs.paddingRight);
          const contentW = cardBox.width - parseFloat(cs.paddingLeft) - padR;
          const labelBox = label.getBoundingClientRect();
          const starsBox = stars.getBoundingClientRect();
          const rowBox = row.getBoundingClientRect();

          const vis = (el) => el && getComputedStyle(el).display !== 'none';
          const f = label.querySelector('.dg-count__full');
          const s = label.querySelector('.dg-count__short');
          let variant = 'plain';
          if (f && s) {
            if (vis(f) && !vis(s)) variant = 'full';
            else if (vis(s) && !vis(f)) variant = 'short';
            else variant = 'both/none';
          }

          return {
            lines: tops.size,
            labelW: Math.round(labelBox.width),
            contentW: Math.round(contentW),
            labelOver: Math.round((labelBox.right - (cardBox.right - padR)) * 10) / 10,
            rowOverflow: row.scrollWidth - row.clientWidth,
            rowLines: Math.round(rowBox.height) > Math.round(starsBox.height) + 4 ? 2 : 1,
            wrap: getComputedStyle(row).flexWrap,
            docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            innerText: label.innerText.replace(/\s+/g, ' ').trim(),
            variant,
          };
        });

        console.log(
          `${lang}@${String(vp.w).padEnd(4)} ${vp.kind.padEnd(7)} label ${m.lines}L ${m.labelW}/${m.contentW}px ` +
            `over ${m.labelOver} | row ${m.rowLines}L wrap ${m.wrap} over ${m.rowOverflow} | ${m.variant} docOver ${m.docOver} "${m.innerText}"`
        );

        check(`${lang}/${slug}@${vp.w} count label on ONE line`, m.lines === 1, `${m.lines} lines`);
        check(`${lang}/${slug}@${vp.w} label inside card`, m.labelOver <= 0.5, `${m.labelOver}px`);
        check(`${lang}/${slug}@${vp.w} row no overflow`, m.rowOverflow === 0, `${m.rowOverflow}px`);
        check(`${lang}/${slug}@${vp.w} no doc overflow`, m.docOver === 0, `${m.docOver}px`);
        check(`${lang}/${slug}@${vp.w} one variant painted`, m.variant !== 'both/none', m.variant);

        if (vp.w >= 768) {
          check(`${lang}/${slug}@${vp.w} desktop row not wrapped`, m.wrap === 'nowrap', m.wrap);
          check(`${lang}/${slug}@${vp.w} shows full figure`, m.variant === 'full', m.variant);
          check(`${lang}/${slug}@${vp.w} full has 7 digits`, /[0-9][.,][0-9]{3}[.,][0-9]{3}/.test(m.innerText), m.innerText);
        } else {
          check(`${lang}/${slug}@${vp.w} shows short figure`, m.variant === 'short', m.variant);
        }
      }

      check(`${lang}/${slug} no page errors`, errs.length === 0, errs.join(' | '));
      await page.close();
    }
  }

  await browser.close();
  console.log(`\nRESULT: ${pass} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('FAILURES:');
    failures.forEach((f) => console.log('  - ' + f));
    process.exitCode = 1;
  }
})();
