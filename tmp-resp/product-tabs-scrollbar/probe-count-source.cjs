/**
 * Fact check before touching data: is the number on the page the MOCK count or
 * a real WooCommerce comment count?
 *
 * The mock helper only runs when rating === 0 && review_count === 0
 * (see content-single-product.php L31 and product-tabs.php L40). If the page
 * renders real review cards and a star rating, the mock path never runs and
 * changing the mock range alone would leave the page unchanged.
 *
 * Usage: node tmp-resp/product-tabs-scrollbar/probe-count-source.cjs
 */
const { chromium } = require('playwright');

const HOST = 'https://dragonglow.freehosting.dev';
const CB = Date.now();
const SLUGS = [
  'browluxe-define-brow-mascara',
  'blushbloome-petal-blush',
  'lumired-velvet-serum',
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext();

  for (const slug of SLUGS) {
    const page = await ctx.newPage();
    await page.goto(`${HOST}/product/${slug}/?cb=${CB}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('#product-tabs', { timeout: 60000 });

    const m = await page.evaluate(() => {
      const header = document.querySelector('#product-info a[href="#product-tabs"]');
      const nav = document.querySelector('#product-tabs nav[role="tablist"]');
      const reviewTab = [...nav.querySelectorAll('.dg-tab-btn')].pop();
      const summary = document.querySelector('#tab-reviews .dg-product-review-card');
      // Review cards live under #reviews-list (rendered only when real comments exist).
      const list = document.getElementById('reviews-list');
      const cards = list ? list.querySelectorAll('article').length : 0;
      const stars = document.querySelector('#product-info .dg-stars');
      const starFill = stars ? stars.innerHTML.match(/--dg-star-fill:\s*1/g) : null;
      return {
        header: header ? header.textContent.trim() : null,
        reviewTab: reviewTab ? reviewTab.textContent.trim() : null,
        summaryCount: summary
          ? (summary.querySelector('.dg-stars span:last-child') || {}).textContent?.trim()
          : null,
        summaryRating: summary ? (summary.querySelector('.text-6xl') || {}).textContent?.trim() : null,
        reviewsListPresent: !!list,
        reviewCards: cards,
        starFilled: starFill ? starFill.length : 0,
        ctaTo: summary ? (summary.querySelector('a') || {}).getAttribute?.('href') ?? null : null,
        emptyVerdict: summary ? !!summary.textContent.match(/Be the first to review/i) : null,
      };
    });

    console.log(`\n${slug}`);
    for (const [k, v] of Object.entries(m)) console.log(`  ${k}: ${JSON.stringify(v)}`);

    // Ask the theme itself whether the mock branch could have run: rating 0 and
    // no approved comments would have forced the mock. A real rating plus real
    // review cards means the numbers come from the database.
    console.log(
      `  => ${m.reviewsListPresent && m.reviewCards > 0 ? 'REAL comments rendered' : 'no comments rendered'}` +
        ` | ${m.ctaTo ? '"Read Reviews" CTA present (count > 0 path)' : 'no CTA'}`
    );
    await page.close();
  }

  await browser.close();
})();
