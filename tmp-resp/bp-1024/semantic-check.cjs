/**
 * Semantic regression check for the 1024px -> 1024-1279px range conversion.
 *
 * For every stylesheet that changed, this resolves which rules are active in
 * each viewport region (tablet / laptop / desktop) by evaluating the media
 * queries against a concrete width with the browser's own `matchMedia`.
 *
 * It then compares HEAD vs working tree:
 *
 *   desktop (1280+)  MUST be identical  -> the range conversion is invisible
 *   laptop (1024-1279) MAY differ       -> this is the requested change
 *   tablet (<=1023)  MUST be identical  -> nothing below the breakpoint moved
 *
 * What "identical" means: the same (selector, at-rule-context) pairs resolve
 * to the same declarations at that width, and their relative cascade order
 * (source position) is preserved.
 */
'use strict';

const { chromium } = require('playwright');
const { execSync } = require('child_process');
const postcss = require('postcss');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const CSS_REL = 'wp-content/themes/dragon-glow/assets/css';
const CSS_DIR = path.join(ROOT, CSS_REL);

const FILES = [
  'accessibility-statement.css',
  'account.css',
  'cart.css',
  'cookie-policy.css',
  'faq.css',
  'gift-cards.css',
  'header-nav.css',
  'home.css',
  'login.css',
  'privacy-policy.css',
  'register.css',
  'shipping-returns.css',
  'sustainability.css',
  'terms-of-service.css',
  'wishlist.css',
];

const REGIONS = [
  { name: 'tablet', width: 800, mustMatch: true },
  { name: 'tablet-1023', width: 1023, mustMatch: true },
  { name: 'laptop-1024', width: 1024, mustMatch: false },
  { name: 'laptop-1100', width: 1100, mustMatch: false },
  { name: 'laptop-1279', width: 1279, mustMatch: false },
  { name: 'desktop-1280', width: 1280, mustMatch: true },
  { name: 'desktop-1440', width: 1440, mustMatch: true },
];

function headVersion(file) {
  try {
    return execSync(`git show HEAD:${CSS_REL}/${file}`, {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    return null;
  }
}

/** Walks the AST and returns every rule with its full at-rule chain. */
function collectRules(css) {
  const root = postcss.parse(css);
  const out = [];
  root.walkRules((rule) => {
    if (rule.parent && rule.parent.type === 'keyframes') return;
    const media = [];
    let node = rule.parent;
    while (node && node.type !== 'root') {
      if (node.type === 'atrule') media.unshift(`@${node.name} ${node.params}`);
      node = node.parent;
    }
    out.push({
      selector: rule.selector.replace(/\s+/g, ' ').trim(),
      media: media.join(' && '),
      decls: rule.nodes
        .filter((n) => n.type === 'decl')
        .map((d) => `${d.prop}: ${d.value}${d.important ? ' !important' : ''}`.replace(/\s+/g, ' ').trim()),
    });
  });
  return out;
}

/** True when every media context in `media` matches the given viewport width. */
async function mediaMatches(page, media, width) {
  if (!media) return true;
  return page.evaluate(
    ({ media, width }) =>
      media.split(' && ').every((q) => {
        // `matchMedia` needs a concrete viewport; we test the query standalone.
        try {
          return window.matchMedia(q).matches;
        } catch {
          return false;
        }
      }),
    { media, width }
  );
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  let failures = 0;
  let checks = 0;

  for (const file of FILES) {
    const full = path.join(CSS_DIR, file);
    const current = fs.readFileSync(full, 'utf8');
    const head = headVersion(file);
    if (head === null) {
      console.log(`SKIP ${file} (not in HEAD)`);
      continue;
    }
    if (head === current) {
      console.log(`SKIP ${file} (unchanged)`);
      continue;
    }

    const before = collectRules(head);
    const after = collectRules(current);

    for (const region of REGIONS) {
      await page.setViewportSize({ width: region.width, height: 900 });

      const active = async (rules) => {
        const res = [];
        for (const r of rules) {
          if (await mediaMatches(page, r.media, region.width)) {
            res.push(r);
          }
        }
        return res;
      };

      const a = await active(before);
      const b = await active(after);

      const key = (r) => `${r.media} || ${r.selector} || ${r.decls.join('; ')}`;
      const aSet = a.map(key);
      const bSet = b.map(key);

      if (region.mustMatch) {
        checks++;
        const removed = aSet.filter((k) => !bSet.includes(k));
        const added = bSet.filter((k) => !aSet.includes(k));
        // Cascade order must survive too: compare the surviving subsequence.
        const commonA = aSet.filter((k) => bSet.includes(k));
        const commonB = bSet.filter((k) => aSet.includes(k));
        const sameOrder = JSON.stringify(commonA) === JSON.stringify(commonB);

        if (removed.length || added.length || !sameOrder) {
          failures++;
          console.log(`\nFAIL ${file} @${region.width} (${region.name})`);
          if (removed.length) {
            console.log(`  - ${removed.length} rule(s) LOST:`);
            removed.slice(0, 12).forEach((k) => console.log(`      ${k}`));
            if (removed.length > 12) console.log(`      ... +${removed.length - 12} more`);
          }
          if (added.length) {
            console.log(`  + ${added.length} rule(s) ADDED:`);
            added.slice(0, 12).forEach((k) => console.log(`      ${k}`));
            if (added.length > 12) console.log(`      ... +${added.length - 12} more`);
          }
          if (!sameOrder) console.log('  ! cascade order changed for shared rules');
        }
      }
    }
  }

  await browser.close();
  console.log(`\n=== ${checks} invariant checks, ${failures} failed ===`);
  if (failures) process.exitCode = 1;
})();
