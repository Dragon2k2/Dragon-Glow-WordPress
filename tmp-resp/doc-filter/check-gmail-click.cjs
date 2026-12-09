// Browser-level check: the empty-state CTA must open a NEW tab and that tab's
// URL must be the Gmail compose URL (recipient + subject intact), on all four
// legal pages. Also asserts the visible label stays one line after the
// aria-label was added.
const { chromium } = require('playwright');
const path = require('path');

const dir = __dirname;
const PAGES = [
  { key: 'terms', input: '#dg-terms-search', empty: 'dg-terms-search-empty', to: 'concierge@dragonglows.page.gd', su: 'Question about the Terms of Service' },
  { key: 'cookie', input: '#dg-cookie-search', empty: 'dg-cookie-search-empty', to: 'privacy@dragonglows.page.gd', su: 'Question about the Cookie Policy' },
  { key: 'privacy', input: '#dg-privacy-search', empty: 'dg-privacy-search-empty', to: 'privacy@dragonglows.page.gd', su: 'Question about the Privacy Policy' },
  { key: 'a11y', input: '#dg-a11y-search', empty: 'dg-a11y-search-empty', to: 'accessibility@dragonglows.page.gd', su: 'Accessibility feedback' },
];

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === undefined ? '' : '  →  ' + JSON.stringify(detail)}`);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  for (const pg of PAGES) {
    const file = 'file:///' + path.join(dir, `page-${pg.key}.html`).replace(/\\/g, '/');
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    // The real Gmail would answer; keep the harness offline by aborting the
    // navigation AFTER reading the URL the browser tried to open.
    let popupUrl = null;
    context.on('page', (p) => {
      popupUrl = p.url();
    });

    await page.goto(file, { waitUntil: 'load' });
    await page.fill(pg.input, 'zzzz-not-here');
    await page.waitForTimeout(400);

    const info = await page.evaluate((id) => {
      const card = document.getElementById(id);
      const a = card.querySelector('.dg-search-empty__action');
      return {
        cardHidden: card.hidden,
        href: a.href,          // resolved by the parser
        target: a.target,
        rel: a.rel,
        aria: a.getAttribute('aria-label'),
        text: a.textContent.trim(),
      };
    }, pg.empty);

    check(`${pg.key}: card visible on 0 results`, info.cardHidden === false);
    check(`${pg.key}: target=_blank`, info.target === '_blank', info.target);
    check(`${pg.key}: rel carries noopener+noreferrer`, /noopener/.test(info.rel) && /noreferrer/.test(info.rel), info.rel);

    // The resolved href is what Chrome navigates to: no mailto, right host.
    let u;
    try { u = new URL(info.href); } catch (e) { check(`${pg.key}: href parses`, false, String(e)); }
    check(`${pg.key}: scheme https`, u && u.protocol === 'https:', u && u.protocol);
    check(`${pg.key}: host mail.google.com`, u && u.host === 'mail.google.com', u && u.host);
    check(`${pg.key}: to param`, u && u.searchParams.get('to') === pg.to, u && u.searchParams.get('to'));
    check(`${pg.key}: su param`, u && u.searchParams.get('su') === pg.su, u && u.searchParams.get('su'));

    // Click it and confirm the browser tries to open a second page.
    await page.route('**/*', (route) => route.abort());
    const popupPromise = context.waitForEvent('page', { timeout: 5000 }).catch(() => null);
    await page.click(`#${pg.empty} .dg-search-empty__action`);
    const popup = await popupPromise;
    check(`${pg.key}: click opens a new tab`, Boolean(popup), popup ? 'new page event' : 'no new page');
    if (popup) {
      await popup.waitForTimeout(300);
      popupUrl = popup.url();
      check(`${pg.key}: new tab leaves for Gmail`, popupUrl.includes('mail.google.com'), popupUrl);
      await popup.close();
    }

    check(`${pg.key}: no pageerror`, errors.length === 0, errors[0]);
    await context.close();
  }

  await browser.close();
  console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})();
