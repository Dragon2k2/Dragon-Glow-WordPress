# Search Field — shared component

**Date:** 2026-12-09
**Status:** approved scope (option A / uniform / gutter in component)
**Owner:** Dragon Glow theme

---

## Intent

The rounded search bar exists in three places — FAQ, Help Center, Privacy Policy —
as three copies of the same block: ~240 lines of CSS and 44 design tokens whose
values are ~90% identical. Privacy Policy does not even own its tokens; it borrows
`--hc-search-*` from Help Center, which is the clearest proof these are one
component that was pasted three times.

The goal is a single component with one set of tokens and one render helper, so a
fourth consumer is a one-line change rather than a fourth copy.

## Goals

- One BEM block (`.dg-search-field`) and one token set (`--search-*`) serve all three pages.
- One PHP helper renders the whole field, so markup cannot drift again.
- Visual output on the three existing pages is preserved at 320–1440px.
- A new page can adopt the bar by calling the helper with no new CSS.

## Non-goals

- Redesigning the bar's look. Visual parity, not improvement.
- Touching the filtering logic (`faq.js`, `help-center.js`, `privacy-policy.js`).
- Touching the home/hero decorative page.
- Touching the WooCommerce/Select2 search fields (`.select2-search__field`) —
  different control, different concern, out of scope.

## Anti-goals

- A "configurable" API with a dozen options nobody asked for.
- A component that only looks shared while each page still overrides half of it.
- Changing behaviour that works, merely to achieve uniformity.

## Constraints

- No build step, no React, PHP templates + vanilla JS, token-first CSS, BEM `dg-`.
- PHP 8.0+, escape all output, i18n with `dragon-glow`.
- Accessibility preserved: 44px tap target, visible focus ring, `role="status"`
  live region, `aria-describedby`, native clear button suppressed.
- Zero visual regression on the three live pages.

## Current state (measured, not assumed)

Baseline at 1280px, Playwright on the dev site:

| Page | bar width | height | status position | gap section→next (empty / results) |
|---|---|---|---|---|
| FAQ | 640 | 60 | `absolute` | 68 / 68 (status hangs into the margin) |
| Help Center | 640 | 60 | `static` | 52 / 68 (**content jumps 16px**) |
| Privacy | 720 | 60 | `static` | — (last block) |

Key measurements:

- All three: `height: 60px`, `border-radius: 1rem`, gold-ish border at
  `rgba(gold, .32)`, same shadow `0 .375rem 1.5rem rgba(gold, .06)`,
  same padding `clamp(.75rem, 2vw, 1.125rem)`, same gap `clamp(.5rem, 1.5vw, .875rem)`.
- Status font `13px`, colour `rgb(80, 68, 68)` on all three.
- Status height when populated: `19.5px`.
- FAQ's status is `absolute`, positioned `top: calc(100% + .625rem)` — it lives
  inside the bar's `margin-bottom: clamp(3.25rem, 6vw, 4.25rem)` (52–68px), so it
  never pushes content and never overlaps.
- Help Center's status is `static` with `margin-top: .5rem`, which **adds 16px to
  the page when results appear** — content below shifts. This is the only real
  behavioural difference between the copies.
- `docOverflow: 12px` at 320px on all three pages comes from the announcement bar /
  decorative blob, **not** from the search bar (verified by disabling the bar).

## Approaches considered

### A. Full component — `.dg-search-field` + render helper (chosen)

New `assets/css/search-field.css` owns the block. New helper
`dg_render_search_field()` outputs the wrapper, icon, input, clear button and
status. Three templates call the helper. Three token sets collapse to one.
Old class names and old tokens are removed.

- **Trades:** markup changes, so `privacy-policy.js` (which queries
  `.dg-privacy-search`) must be updated, and all three pages need re-verification.
- **Wins:** one name per thing; a fourth consumer is one helper call.

### B. Shared CSS only, keep markup

One CSS file serving the three existing class sets, one token set.

- **Trades:** three different class names for one visual thing; the next developer
  still has to decide which to copy.
- **Wins:** near-zero risk.

### C. A with aliases for the old class names

Keeps JS untouched but leaves dead selectors in the stylesheet forever.

- **Rejected:** paying a permanent tax to avoid a 3-line JS edit.

**Decision: A.** B was rejected because the ask is specifically "make it a shared
component" — a rename-only refactor that leaves three names is not that. C was
rejected because the JS change is trivial and keeping aliases defeats the purpose.

## The component (decided)

### BEM block

```
.dg-search-field                 ← the bar itself (position: relative; flex row; border; padding; shadow)
.dg-search-field__icon           ← Material Symbols magnifier
.dg-search-field__input          ← the <input type="search">
.dg-search-field__status         ← live region; absolutely positioned INSIDE the bar
.dg-search-field-area            ← optional outer helper: max-width + horizontal gutter
```

**The status lives inside the bar**, exactly as FAQ already does. This is not a
cosmetic choice — it is what makes the overlay work. Because `.dg-search-field`
is `position: relative` and owns `margin-bottom`, the absolutely positioned status
hangs inside that margin and never pushes or collides with what follows. Putting
the status as a *sibling* of the bar would break it: the bar's own
`margin-bottom` would then push the status down too, so the status would sit
below the reserved gap and collide with the next block.

`.dg-search-field-area` is a thin optional wrapper (`max-width` +
`padding-inline` + `margin-inline: auto`) so all three pages centre their bar
identically instead of each inventing its own margin. The bar's own appearance
stays entirely inside `.dg-search-field`.

### Keeping the page-level wrapper in the template (resolves data attributes)

The helper renders the **bar and its status only** — never the surrounding
`<section>`. The pages keep their own wrapper because each carries things that
belong to the page, not the component:

- Privacy Policy's `<section class="dg-search-field-area">` carries
  `aria-label` and the three `data-result-*` strings that
  `assets/js/privacy-policy.js:250` reads from the wrapper element. Losing them
  would break its result-count messages.
- FAQ and Help Center put `data-sr` / `data-sr-group` reveal hooks on their
  wrappers, which the theme's Motion reveal pass depends on.

The helper therefore exposes an `attributes` argument so a page can still put a
reveal hook on the bar itself where it needs to (FAQ does today).

### Status: overlay, uniformly

The status becomes `position: absolute` on all three pages, exactly as FAQ
already does. This is the behaviour change we accept:

- Help Center content **stops jumping 16px** when results appear — a genuine
  improvement, and the reason "uniform" was chosen.
- The status fits inside the bar's `margin-bottom`: measured status height is
  19.5px plus a 10px offset = 29.5px, against `clamp(3.25rem, 6vw, 4.25rem)`
  (52–68px) of reserved space → ≥22px clearance at every measured viewport.
- Privacy Policy's `#dg-privacy-search-empty` is a **sibling after the bar**, so
  it starts below the bar's `margin-bottom` and cannot be overlapped by the
  status. To be proven empirically after implementation, not assumed.


### Tokens

One set on `:root`, replacing `--faq-search-*` (21) and `--hc-search-*` (23):

```
--search-bg, --search-border, --search-border-hover, --search-focus,
--search-ring, --search-shadow, --search-text, --search-muted, --search-icon,
--search-radius, --search-height, --search-padding, --search-gap,
--search-margin-top, --search-margin-bottom, --search-icon-size,
--search-font-size, --search-touch-size, --search-status-gap,
--search-status-size, --search-transition,
--search-gutter-mobile, --search-gutter-desktop
```

`--search-gutter-*` moves in from Help Center, per the decision that gutter
belongs to the component: the block provides a `.dg-search-field-area` helper
class that applies `max-width + horizontal padding`, so all three pages centre
identically instead of each inventing its own margin.

Colours reuse existing primitives (`--gold-rgb`, `--gold-dark`,
`--color-on-surface`, `--color-on-surface-variant`) — no new raw values.

### Helper signature

```php
dg_render_search_field( array $args ): string
```

Recognised keys (all optional except `id`):

| key | default | notes |
|---|---|---|
| `id` | — required | used for input id, status id, clear-button wiring |
| `placeholder` | `__( 'Search', 'dragon-glow' )` | escaped |
| `aria_label` | `__( 'Search', 'dragon-glow' )` | escaped |
| `status_id` | `{id}-status` | override for existing markup parity |
| `class` | `''` | extra classes on the bar |
| `attributes` | `array()` | extra name→value attrs on the bar (for `data-*` hooks, reveal hooks) |
| `echo` | `false` | return by default |

It returns escaped markup built with `sprintf` + `esc_attr`, following the
existing `dg_render_search_clear_button()` pattern in
`inc/helpers/ui-components.php:570`. There is **no** `dg_render_template()`
helper in this theme — an earlier draft of this doc cited one that does not
exist; the builder must not go looking for it.

`dg_render_search_clear_button()` becomes the inner part of
`dg_render_search_field()`; its public signature is unchanged so nothing else
breaks.

### Rules that must travel with the component

Three per-page rules currently exist only on one page each and would be silently
lost in the migration. All three move into `search-field.css`:

| rule | currently only in | why it must move |
|---|---|---|
| `.dg-faq-search-input:-webkit-autofill` (+ `:hover`, `:focus`) | `faq.css:125` | Without it, Chrome paints its own blue autofill background over the brand bar. |
| `::placeholder { opacity: 1 }` | all three, separately | Firefox dims placeholders by default; `opacity: 1` is required for the muted token to be exact. |
| `:focus-visible { outline: none }` on the input | `help-center.css:455` | The bar's `:focus-within` ring is the visible focus indicator; a second outline on the input is a double ring. |


## Migration plan

Ordered so the tree is never broken between steps.

1. Add `--search-*` tokens to `style.css :root` (**keep** `--faq-search-*` /
   `--hc-search-*` for now, so nothing breaks mid-migration).
2. Create `assets/css/search-field.css`; enqueue globally in
   `inc/enqueue/styles.php` next to the existing `dg-search-clear` handle (dep
   `dg-main`), same justification comment.
3. Update `assets/css/search-clear.css` — its explicit list of three input
   classes (`faq`/`hc`/`privacy`) collapses to the one new
   `.dg-search-field__input` class, so the native-X suppression follows the
   component automatically.
4. Add `dg_render_search_field()` to `inc/helpers/ui-components.php`; make it
   call the existing `dg_render_search_clear_button()` internally.
5. Rewrite the three templates to call the helper, keeping their own
   `<section>`/`<div>` wrappers with all their existing attributes:
   - `template-parts/faq/section-search.php` — wrapper is the bar today, so it
     becomes `.dg-search-field-area` around the helper output, keeping `data-sr`
     on the bar.
   - `template-parts/help-center/section-search.php` — keep `data-sr-group` on the
     section and `data-sr` on the bar.
   - `template-parts/privacy-policy/section-hero.php` — keep `aria-label` and all
     three `data-result-*` attributes on the section; keep
     `#dg-privacy-search-empty` where it is (after the bar).
6. Delete the three search CSS blocks from `faq.css` (~85 lines),
   `help-center.css` (~90 lines), `privacy-policy.css` (~75 lines).
7. Update `assets/js/privacy-policy.js:250` — `.dg-privacy-search` →
   `.dg-search-field-area`.
8. Delete `--faq-search-*` and `--hc-search-*` from `style.css`.
9. Verify, then bump `DG_VERSION`.

Input IDs (`dg-faq-search`, `dg-hc-search`, `dg-privacy-search`) and status IDs
stay unchanged, so `faq.js:167`, `help-center.js:151` and the rest of
`privacy-policy.js` need no edits.

## What's left to the builder

- Whether `.dg-search-field-area` defaults to FAQ's `40rem` max-width or each
  page sets its own width. Measured: FAQ 640px, HC 640px, Privacy 720px at
  1280px — so the value is **not** uniform today and the page must override it.
- Exact `margin-top` for Privacy's hero (it has its own
  `clamp(1.5rem, 4vw, 2.5rem)` today; not part of the bar).
- The precise wording of the `--search-*` comment section, following the
  existing `style.css` header style.

## Verification

- `php -l` on every touched PHP file.
- Playwright on all three pages × 7 viewports (320/390/640/768/1024/1280/1440):
  bar height 60px, width per page as measured in the baseline, no horizontal
  overflow introduced, exactly one clear button, exactly one X (no native one),
  status fits inside `margin-bottom` with no collision, and content does **not**
  shift when results appear (measured as: `gap section→next` identical with an
  empty and a populated status).
- Privacy Policy specifically: `#dg-privacy-search-empty` never overlaps the
  status, and the three `data-result-*` messages still render.
- Behavioural: typing filters, clear resets everything, focus returns to the
  input, `prefers-reduced-motion` freezes transitions.
- Regression: the existing suites must still pass — `verify-all.cjs` (36
  assertions), `verify-filter.cjs` (3 pages), `verify-faq-search-ui.cjs` (12).

