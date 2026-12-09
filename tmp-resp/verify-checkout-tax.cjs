const assert = require('node:assert/strict');
const { chromium } = require('playwright');
(async () => {
 const browser = await chromium.launch({ channel: 'msedge', headless: true });
 const page = await browser.newPage();
 try {
  for (const lang of ['en', 'de']) {
   for (const option of ['', '&itemized=1', '&inclusive=1', '&disabled=1', '&mode=selection', '&mode=buy-now']) {
    const response = await fetch(`http://127.0.0.1:9414/currency-verify.php?tax_verify=1&dg_lang=${lang}${option}`);
    const data = await response.json();
    const base = lang === 'de' ? 80 : 100;
    const inclusive = option.includes('inclusive');
    const disabled = option.includes('disabled');
    assert.ok(Math.abs(Number(data.total) - (disabled || inclusive ? base : base * 1.1)) < 0.001, JSON.stringify({ lang, option, total: data.total }));
    await page.setContent(data.html);
    const taxRows = await page.locator('.dg-review-tax').count();
    assert.equal(taxRows, inclusive || disabled ? 0 : 1);
    const totalText = await page.locator('.dg-review-totals > div').last().innerText();
    assert.ok(totalText.includes(lang === 'de' ? '€' : '$'));
    assert.ok(!await page.locator('.dg-review-tax').filter({ hasText: 'Calculated at next step' }).count());
    if (inclusive) assert.ok((await page.locator('.includes_tax').count()) > 0);
    for (const width of [640, 768, 1024]) {
     await page.setViewportSize({ width, height: 900 });
     assert.ok(await page.locator('.dg-review-totals').isVisible());
    }
    console.log('PASS checkout tax:', lang, option || 'exclusive', 'tax:', data.tax, 'total:', data.total);
   }
  }
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
