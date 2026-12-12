/**
 * Real-file test: take product.css from disk and produce the two merge variants
 * of its FIVE @media (max-width: 767px) blocks, then measure the live card.
 *
 *   variant "end"    -> all five gathered into ONE block at the END of the file
 *   variant "early"  -> all five gathered into ONE block at the position of the
 *                       FIRST one (L84), i.e. what "gather them together" means
 *                       if you optimise for locality rather than safety
 *
 * Measures whether the review count is still painted on mobile. A blank figure
 * is exactly the failure mode a mid-file merge causes.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/merge-variants.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const THEME = path.resolve(__dirname, '../../wp-content/themes/dragon-glow');
const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const MOBILE_WIDTHS = [320, 390, 767];
const DESKTOP_WIDTHS = [768, 1280];

const original = fs.readFileSync(path.join(THEME, 'assets/css/product.css'), 'utf8');

/** Split the file into [prelude, ...mediaBlocks] and the non-media tail. */
function parse(file) {
  const lines = file.split('\n');
  const blocks = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*@media/.test(lines[i])) {
      start = i;
      depth = 0;
    }
    if (start >= 0) {
      depth += (lines[i].match(/\{/g) || []).length;
      depth -= (lines[i].match(/\}/g) || []).length;
      if (depth === 0) {
        blocks.push({ from: start, to: i, text: lines.slice(start, i + 1).join('\n') });
        start = -1;
      }
    }
  }
  return { lines, blocks };
}

/** Strip the @media wrapper, keep the inner declarations. */
function inner(blockText) {
  const body = blockText.slice(blockText.indexOf('{') + 1, blockText.lastIndexOf('}'));
  return body.replace(/^\s*\n/, '').replace(/\s+$/, '');
}

function mergedMedia(blocks) {
  return '@media (max-width: 767px) {\n' + blocks.map((b) => inner(b.text)).join('\n') + '\n}';
}

function buildVariants(file) {
  const { lines, blocks } = parse(file);
  const mediaBlocks = blocks.filter((b) => /max-width:\s*767px/.test(b.text));

  // Remove every media block, remembering where the first one was.
  const keep = [];
  let firstMediaLine = -1;
  const removed = new Set();
  mediaBlocks.forEach((b) => {
    if (firstMediaLine < 0) firstMediaLine = keep.length;
    for (let i = b.from; i <= b.to; i++) removed.add(i);
  });
  for (let i = 0; i < lines.length; i++) if (!removed.has(i)) keep.push(lines[i]);

  const merged = mergedMedia(mediaBlocks);

  // "end": append after everything.
  const endVariant = keep.concat(['', '/* MERGED AT END */', merged]).join('\n');

  // "early": splice in at the first former media position, adjusting for the
  // fact that the removed text no longer occupies those lines.
  const earlyKeep = keep.slice();
  // firstMediaLine indexes `keep`; good enough because removal shifted it left.
  const insertAt = Math.max(0, Math.min(firstMediaLine, earlyKeep.length));
  earlyKeep.splice(insertAt, 0, '/* MERGED EARLY */', merged);
  const earlyVariant = earlyKeep.join('\n');

  return {
    blockCount: mediaBlocks.length,
    end: endVariant,
    early: earlyVariant,
  };
}

async function measure(page, cssText) {
  const handle = await page.addStyleTag({ content: cssText });
  await page.waitForTimeout(120);
  const r = await page.evaluate(() => {
    const card = document.querySelector('#tab-reviews .dg-product-review-card');
    const row = card.querySelector('.dg-stars');
    const label = row.querySelector(':scope > span:last-child');
    const full = label.querySelector('.dg-count__full');
    const short = label.querySelector('.dg-count__short');
    const vis = (el) => el && getComputedStyle(el).display !== 'none';

    const nav = document.querySelector('#product-tabs nav[role="tablist"]');
    const tabs = [...nav.querySelectorAll('.dg-tab-btn')];
    const last = tabs[tabs.length - 1];

    return {
      fullShown: vis(full),
      shortShown: vis(short),
      countVisible: vis(full) || vis(short),
      presented: [full, short].filter(vis).map((e) => e.textContent.trim()),
      wrap: getComputedStyle(row).flexWrap,
      stripGap: getComputedStyle(nav).columnGap,
      stripOverflow: nav.scrollWidth - nav.clientWidth,
      tabMarginRight: getComputedStyle(last).marginRight,
      tabsMarginTop: getComputedStyle(document.getElementById('product-tabs')).marginTop,
    };
  });
  await handle.evaluate((el) => el.remove());
  return r;
}

(async () => {
  const variants = buildVariants(original);
  console.log(`product.css has ${variants.blockCount} @media (max-width: 767px) blocks\n`);

  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await (await browser.newContext()).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));

  for (const lang of ['en', 'de']) {
    await page.goto(`${HOST}/product/blushbloome-petal-blush/?${lang === 'de' ? 'dg_lang=de&' : ''}cb=${CB}`, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
    await page.waitForSelector('#tab-reviews .dg-product-review-card', { state: 'attached', timeout: 90000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.evaluate(() => {
      document.querySelectorAll('#product-tabs .dg-tab-pane').forEach((p) => p.classList.add('hidden'));
      document.getElementById('tab-reviews').classList.remove('hidden');
    });

    console.log(`=== ${lang.toUpperCase()} ===`);
    for (const [name, css] of [
      ['current (5 blocks)', original],
      ['MERGED AT END', variants.end],
      ['MERGED EARLY', variants.early],
    ]) {
      for (const w of [...MOBILE_WIDTHS, ...DESKTOP_WIDTHS]) {
        await page.setViewportSize({ width: w, height: 1200 });
        await page.waitForTimeout(110);
        const m = await measure(page, css);
        const kind = w >= 768 ? 'desktop' : 'mobile';
        console.log(
          `  ${name.padEnd(18)} @${String(w).padEnd(4)} ${kind.padEnd(8)} count ${String(m.countVisible).padEnd(5)} ` +
            `full=${String(m.fullShown).padEnd(5)} short=${String(m.shortShown).padEnd(5)} ` +
            `wrap=${m.wrap.padEnd(6)} gap=${m.stripGap} tabMR=${m.tabMarginRight} mt=${m.tabsMarginTop} ` +
            `over=${m.stripOverflow}` +
            (m.countVisible ? '' : '  <-- COUNT INVISIBLE')
        );
      }
    }
  }

  if (errs.length) console.log('pageerrors:', errs);
  await browser.close();
})();
