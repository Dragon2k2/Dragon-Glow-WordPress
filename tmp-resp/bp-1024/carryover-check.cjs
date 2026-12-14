/**
 * Forward check for the 1024px -> 1024-1279px conversion.
 *
 * Asserts that every rule which was ACTIVE at exactly 1024px in HEAD is
 * still active at 1024, 1100 and 1279 in the working tree. That is the whole
 * point of the range: the laptop layout must hold across the tier instead of
 * snapping back to the base layout at 1025px.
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

const LAPTOP_WIDTHS = [1024, 1100, 1279];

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

const key = (r) => `${r.media} || ${r.selector} || ${r.decls.join('; ')}`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  let pass = 0;
  let fail = 0;

  for (const file of FILES) {
    const head = headVersion(file);
    const current = fs.readFileSync(path.join(CSS_DIR, file), 'utf8');
    if (head === null || head === current) continue;

    const before = collectRules(head);
    const after = collectRules(current);

    // Rules active at exactly 1024px in HEAD — the laptop baseline.
    await page.setViewportSize({ width: 1024, height: 900 });
    const baseline = [];
    for (const r of before) {
      const ok = await page.evaluate(
        (media) => media.split(' && ').filter(Boolean).every((q) => window.matchMedia(q).matches),
        r.media
      );
      if (ok) baseline.push(r);
    }

    for (const width of LAPTOP_WIDTHS) {
      await page.setViewportSize({ width, height: 900 });

      const activeAfter = [];
      for (const r of after) {
        const ok = await page.evaluate(
          (media) => media.split(' && ').filter(Boolean).every((q) => window.matchMedia(q).matches),
          r.media
        );
        if (ok) activeAfter.push(key(r));
      }
      const set = new Set(activeAfter);

      const missing = baseline.filter((r) => !set.has(key(r)));
      if (missing.length) {
        fail++;
        console.log(`\nFAIL ${file} @${width}: ${missing.length} laptop rule(s) from HEAD@1024 not active`);
        missing.slice(0, 10).forEach((r) => console.log(`    ${key(r)}`));
        if (missing.length > 10) console.log(`    ... +${missing.length - 10} more`);
      } else {
        pass++;
        console.log(`PASS ${file} @${width} (${baseline.length} laptop rules carried over)`);
      }
    }
  }

  await browser.close();
  console.log(`\n=== ${pass} passed, ${fail} failed ===`);
  if (fail) process.exitCode = 1;
})();
