# Search Field Shared Component — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace three copy-pasted search bars (FAQ, Help Center, Privacy Policy) with one `.dg-search-field` component, one `--search-*` token set and one `dg_render_search_field()` PHP helper.

**Architecture:** The block owns the bar only (`position: relative`, flex row, border, padding, shadow, `margin-bottom` reserving the overlay status). A thin optional `.dg-search-field-area` wrapper owns horizontal centring, optional gutter and per-page width. Pages keep their own `<section>` because each carries page-specific attributes (`data-sr-group`, `aria-label`, `data-result-*`).

**Tech Stack:** PHP 8.0 templates, vanilla JS (classic, no imports), CSS custom properties, BEM `dg-`.

**Spec:** `docs/superpowers/specs/2026-12-09-search-field-component-design.md`

## Global Constraints

- No build step, no React, no npm runtime dependency. PHP templates + vanilla JS only.
- Token-first: component CSS references `var(--token)` only, no raw `#hex`, `rgb()` or `px` for colour and spacing. All tokens live in `style.css :root`.
- BEM prefix `dg-`; state classes `.is-*`.
- Escape all output; i18n text-domain `'dragon-glow'`; comments in English.
- Accessibility: 44px tap target, `:focus-visible`, `role="status"` + `aria-live="polite"`, `aria-describedby`, `@media (prefers-reduced-motion: reduce)`.
- Breakpoints 640 / 768 / 1024px. Bump `DG_VERSION` only at the very end.
- Do not commit to git.

## Review Focus

- Async filter result arriving after the user clears the field — status must go blank, not keep the stale count.
- Two search fields rendered on one page (future) — clear button must clear its own input only.
- Keyboard-only user tabbing from the input to the clear button — the bar's `:focus-within` ring must stay visible.
- Long status copy in German at 320px — status must wrap inside `left/right: var(--search-gap)` without horizontal overflow.
- Chrome autofill painting its blue background over the brand bar — `-webkit-autofill` rule must travel with the component.

---

### Task 1: Add `--search-*` tokens to `style.css :root`

**Files:**
- Modify: `wp-content/themes/dragon-glow/style.css` (FAQ component block ~1790, HC block ~1869)

**Interfaces:**
- Produces: the token names every later task consumes:
  `--search-bg --search-border --search-border-hover --search-focus --search-ring --search-shadow --search-text --search-muted --search-icon --search-radius --search-width --search-height --search-padding --search-gap --search-margin --search-icon-size --search-font-size --search-touch-size --search-status-gap --search-status-size --search-transition --search-gutter-mobile --search-gutter-desktop --search-area-width --search-area-gutter`

- [ ] **Step 1:** Insert a `/* ========== Shared Search Field Component ========== */` block after the `--faq-search-transition` line, with the values measured in the baseline: bg `rgba(255,255,255,0.88)`, border `rgba(var(--gold-rgb),0.32)`, border-hover `rgba(var(--gold-rgb),0.6)`, focus `var(--gold-dark)`, ring `0 0 0 0.1875rem rgba(var(--gold-rgb),0.16)`, shadow `0 0.375rem 1.5rem rgba(var(--gold-rgb),0.06)`, text `var(--color-on-surface)`, muted `var(--color-on-surface-variant)`, icon `var(--gold-dark)`, radius `1rem`, width `40rem`, height `3.75rem`, padding `0.375rem clamp(0.75rem, 2vw, 1.125rem)`, gap `clamp(0.5rem, 1.5vw, 0.875rem)`, margin `clamp(3.25rem, 6vw, 4.25rem)`, icon-size `1.5rem`, font-size `1rem`, touch-size `2.75rem`, status-gap `0.625rem`, status-size `0.8125rem`, transition `0.2s`, gutter-mobile `1.25rem`, gutter-desktop `5rem`, `--search-area-width: var(--search-width)`, `--search-area-gutter: 0px`.
- [ ] **Step 2:** Keep `--faq-search-*` and `--hc-search-*` in place for now (the old CSS still reads them until Task 4).
- [ ] **Step 3:** Verify with `Select-String` that all 25 names are defined exactly once.

### Task 2: Create `assets/css/search-field.css` + enqueue

**Files:**
- Create: `wp-content/themes/dragon-glow/assets/css/search-field.css`
- Modify: `wp-content/themes/dragon-glow/inc/enqueue/styles.php` (next to `dg-search-clear`)

**Interfaces:**
- Consumes: tokens from Task 1.
- Produces: `.dg-search-field`, `.dg-search-field__icon`, `.dg-search-field__input`, `.dg-search-field__status`, `.dg-search-field-area`.

- [ ] **Step 1:** Write the stylesheet in this order: header comment, `.dg-search-field-area`, `.dg-search-field`, `:hover` (inside `@media (hover: hover)`), `:focus-within`, `__icon`, `__input`, `::placeholder` (`color: var(--search-placeholder); opacity: 1`), `__input:focus-visible { outline: none }`, `__input:-webkit-autofill` (+ `:hover`, `:focus`), `__status` (`position: absolute; top: calc(100% + var(--search-status-gap)); left/right: var(--search-gap)`), `@media (prefers-reduced-motion: reduce)`.
- [ ] **Step 2:** Enqueue `dg-search-field` in `inc/enqueue/styles.php` immediately before the `dg-search-clear` block, dependency `dg-main`, version `DG_VERSION`. No conditional — three templates on three page types use it.
- [ ] **Step 3:** Verify: `php -l inc/enqueue/styles.php`.

### Task 3: Add `dg_render_search_field()` to `inc/helpers/ui-components.php`

**Files:**
- Modify: `wp-content/themes/dragon-glow/inc/helpers/ui-components.php` (after `dg_render_search_clear_button()`)

**Interfaces:**
- Consumes: `dg_render_search_clear_button( string $input_id, string $label = '' ): string`.
- Produces: `dg_render_search_field( array $args ): string` with keys `id` (required), `placeholder`, `aria_label`, `status_id`, `class`, `attributes`, `echo`.

- [ ] **Step 1:** Implement: validate `$id` is non-empty (return `''` otherwise), resolve defaults through `wp_parse_args`, build `sprintf` markup — one `<div class="dg-search-field …">` containing the icon span, `<input type="search">`, the clear button (echoed helper output) and `<p class="dg-search-field__status" role="status" aria-live="polite">`. Bar attributes rendered with `esc_attr`/`esc_url` per value.
- [ ] **Step 2:** Support `echo` (print + return `''`) so templates can call without `echo`.
- [ ] **Step 3:** Verify: `php -l inc/helpers/ui-components.php` and a CLI render with a WP stub (empty `$id` → `''`; supplied `attributes` appear escaped).

### Task 4: Rewrite the three templates + delete the three CSS blocks

**Files:**
- Modify: `template-parts/faq/section-search.php`
- Modify: `template-parts/help-center/section-search.php`
- Modify: `template-parts/privacy-policy/section-hero.php`
- Modify: `assets/css/faq.css` (delete the SEARCH block, keep reduced-motion)
- Modify: `assets/css/help-center.css` (delete the SEARCH block)
- Modify: `assets/css/privacy-policy.css` (delete the SEARCH block, keep `.dg-privacy-empty*`)
- Modify: `assets/js/privacy-policy.js:250` (`.dg-privacy-search` → `.dg-search-field-area`)
- Modify: `assets/css/search-clear.css` (class list → `.dg-search-field__input`)

**Interfaces:**
- Consumes: `dg_render_search_field()` from Task 3, `.dg-search-field*` from Task 2.

- [ ] **Step 1:** FAQ: `<div class="dg-search-field-area">` wrapper, helper with `attributes => array( 'data-sr' => '' )`, id `dg-faq-search`, placeholder `__( 'Search', 'dragon-glow' )`, aria-label `__( 'Search the questions', 'dragon-glow' )`.
- [ ] **Step 2:** Help Center: keep `<section class="dg-hc-search" … data-sr-group>` but make it also `dg-search-field-area`; helper with `data-sr` on the bar, id `dg-hc-search`, copy from `dg_hc_data()['search']`.
- [ ] **Step 3:** Privacy: keep `<section class="dg-privacy-search dg-search-field-area" … aria-label + data-result-*>`, helper id `dg-privacy-search`, then keep `#dg-privacy-search-empty` after the helper output.
- [ ] **Step 4:** Delete the dead CSS blocks; leave `.dg-privacy-empty*` and every `@media (prefers-reduced-motion)` block intact (swap `.dg-faq-search` → `.dg-search-field` in the FAQ reduced-motion list).
- [ ] **Step 5:** Update the `search-clear.css` selector list to `.dg-search-field__input::-webkit-search-cancel-button` / `-decoration`.
- [ ] **Step 6:** Verify: `php -l` on the three templates; `rg "dg-faq-search|dg-hc-search|dg-privacy-search"` in `assets/css` returns only the privacy `.dg-privacy-search-*` empty-state rules that were intentionally kept.

### Task 5: Delete the superseded token sets

- [ ] **Step 1:** `rg "faq-search-|hc-search-"` across the theme → expect zero references.
- [ ] **Step 2:** Remove `--faq-search-*` (21) and `--hc-search-*` (23) from `style.css`.
- [ ] **Step 3:** Confirm `rg "var\(--faq-search-|var\(--hc-search-"` returns nothing.

### Task 6: Verify on the live site

- [ ] **Step 1:** `tmp-resp/search-component/verify-shared.cjs` — 3 pages × 320/390/640/768/1024/1280/1440: bar height 60, width per baseline (FAQ 640, HC 640, Privacy 720 at ≥1280), exactly one clear button, no native X, no horizontal overflow introduced, status fits inside `margin-bottom` (`statusEndsAt < nextTop`), and `gapBelowBar` identical with empty and populated status.
- [ ] **Step 2:** Behavioural: type → filters, status text correct, clear resets and refocuses, `prefers-reduced-motion` freezes transitions.
- [ ] **Step 3:** Regression: `verify-all.cjs`, `verify-filter.cjs`, `verify-faq-search-ui.cjs`.
- [ ] **Step 4:** Bump `DG_VERSION` last.
