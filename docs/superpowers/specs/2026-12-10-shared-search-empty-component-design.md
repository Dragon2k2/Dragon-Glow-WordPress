# Shared Search Empty State — design

Date: 2026-12-10
Status: approved (see Decisions)

## Intent

Six pages currently render a "no results" card after a live search: FAQ, Help
Center, and the four legal documents (Terms of Service, Cookie Policy, Privacy
Policy, Accessibility Statement). Three near-identical implementations exist.
This consolidates them into one component so a change to the card — copy, tokens,
accessibility behaviour — happens once.

## What exists today

| Variant | Markup | CSS | Tokens | JS |
|---|---|---|---|---|
| Legal (4 pages) | helper `dg_render_search_empty()` | `assets/css/search-empty.css` | `--search-empty-*` | `assets/js/lib/doc-filter.js` |
| FAQ | inline in `template-parts/faq/accordion.php` | `assets/css/faq.css` §EMPTY STATE | `--faq-empty-*` | `initSearch()` in `assets/js/faq.js` |
| Help Center | inline in `template-parts/help-center/section-sustainability.php` | `assets/css/help-center.css` §EMPTY-STATE | `--hc-empty-*` | `initSearch()` in `assets/js/help-center.js` |

Measured differences (not assumptions):

- width `36rem` (legal, FAQ) vs `40rem` (HC)
- padding `clamp(1.5rem, 4vw, 3rem)` vs `clamp(1.5rem, 5vw, 3rem)`
- icon colour `--gold-800` vs `--gold-dark`
- HC has no action link at all
- legal needs `--search-empty-margin` so the overlay status in the bar's reserved
  margin never collides with the card; FAQ/HC do not
- toggle rules already diverge: legal `hidden = !query || visible > 0`,
  FAQ `hidden = visible > 0`, HC `hidden = !(hasQuery && visible === 0)`.
  FAQ therefore shows the card on an empty query when the page has zero items.

## Goals

- One CSS file, one naming scheme, one token set for the card on all six pages.
- One PHP renderer; no inline card markup left in any template part.
- One rule for when the card is shown, owned by one JS lib.
- Visual result matches the legal variant (5 of 6 pages today).

## Non-goals

- Merging the three *filters*. `doc-filter.js` (data-attribute driven) and the
  page-level `initSearch()` functions stay as they are.
- Changing the search field, the clear button, or the status line.
- Renaming any page-scoped class that is not part of the card.

## Anti-goals

- A component that silently changes the visual weight of the FAQ or Help Center
  cards beyond the width/padding/icon-colour alignment decided here.
- Duplicating the show/hide rule back into each caller "for safety".
- Touching `--faq-*` / `--hc-*` tokens that belong to other components.

## Decisions (chosen in conversation)

1. **Visual baseline: the legal variant.** `36rem`, `clamp(1.5rem, 4vw, 3rem)`,
   `--gold-800` icon. FAQ already matches; Help Center changes.
2. **JS scope: thin.** A new classic lib owns only the card's show/hide contract.
   The three existing filters keep their own item/group logic and call the lib
   with `(hasQuery, visible)`.
3. **Help Center gains an action link**, matching the four legal pages.

## Approaches considered

### A. One class set, page CSS keeps overrides (rejected)
Keep `.dg-faq-empty` / `.dg-hc-empty` and add a shared base. Two naming schemes
survive; the drift that caused this task remains possible.

### B. One `dg-search-empty` component, page CSS trimmed (chosen)
- `assets/css/search-empty.css` becomes the single source: base rules, `hidden`
  contract, `@media (hover: hover)`, `:focus-visible`, reduced-motion.
- `faq.css` and `help-center.css` lose their card blocks entirely.
- Templates call `dg_render_search_empty()`; the returned element carries
  `data-dg-search-empty` so the lib can find it without an id convention.
- `assets/js/lib/search-empty.js` (classic, ES5, no Motion) exposes
  `window.DGSearchEmpty.toggle(element, { hasQuery, visible })` and applies the
  single rule `hidden = !(hasQuery && visible === 0)`.
- Each filter keeps its own debounce and item logic, and calls the lib once per
  pass. If the lib is missing (classic script blocked, ES module still running),
  each caller falls back to its own local rule so a page never loses its card.

Trade-off: an extra indirection in three places, in exchange for one place where
the rule can be wrong.

### C. Full merge of the three filters into `doc-filter.js` (rejected)
FAQ and Help Center filter items *and* groups *and* sections; legal filters
sections only. Unifying means one config surface with three modes — more code
than it replaces, and it touches animation-driving page modules.

## Constraints

- No React, no build step, PHP templates + vanilla JS, token-first CSS, BEM `dg-`.
- `faq.js` and `help-center.js` are ES modules that import Motion from a CDN.
  The shared lib must be a classic script and must degrade gracefully if it is
  absent, because the module cannot import a `window`-global lib synchronously.
- Token ownership per CLAUDE.md §8c: the card gets one component token set. The
  `--faq-empty-*` and `--hc-empty-*` sets are deleted, not aliased.

## What the builder still decides

- Exact token names stay `--search-empty-*` (already correct: component-scoped).
- Whether `--search-empty-margin` also applies to FAQ/HC: it depends on each page
  owning an overlay status line. Only apply it where a status exists.

## Verification plan (RED → GREEN, this repo has no test suite)

1. Capture the current card geometry on all six pages before touching code
   (Playwright, 320/390/640/768/1024/1280/1440) — that is the RED baseline.
2. After the change, assert: one `.dg-search-empty` per page, no
   `.dg-faq-empty`/`.dg-hc-empty` remains, card width `576px`, padding, icon
   colour, tap target ≥ 44px, card hidden when the query is empty.
3. Help Center: the action link exists and opens in a new tab with the same
   `rel`/`aria-label` contract as the legal pages.
4. Regression: existing `verify.cjs` (legal), plus FAQ and Help Center filter
   suites; `php -l` every touched PHP file; `node --check` every touched JS file.
