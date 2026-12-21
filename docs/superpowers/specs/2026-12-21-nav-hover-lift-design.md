# Desktop primary nav — hover lift animation for label text

Date: 2026-12-21
Status: approved (option C — minimal lift, user picked "lift_only")

## Intent

When hovering a desktop primary-nav item (Home, Shop, Our Story, Contact),
the label text gets a smooth, subtle lift (`translateY`) with a spring-like
easing, alongside the existing halo bloom. Active item is unchanged.
User chose the minimal option: **only lift the text ~2px with spring easing +
halo blooming, no underline, no shimmer, no letter stagger**.

## Constraints

- WordPress classic theme: CSS only, no JS, no build step.
- Token-first (§8a): all values are `--nav-primary-*` tokens in
  `style.css :root`; `header-nav.css` only consumes `var(--…)`.
- Hover rules live inside `@media (hover: hover) and (pointer: fine)` (§10a)
  so touch taps don't latch the lift.
- `prefers-reduced-motion: reduce`: lift transition disabled, final state
  (no transform) intact.
- Zero layout shift: the lift is `transform: translateY()` on the label
  `<span>` (inline element, transform works via `inline-block`).
  `transform` does not affect layout; geometry script confirms 0 diff.
- Do not touch the active item's static state (it stays at rest position —
  active is not hovered).

## Decision

- `--nav-primary-hover-lift: -2px` (negative = up).
- `--nav-primary-hover-lift-easing: cubic-bezier(0.34, 1.56, 0.64, 1)`
  (gentle overshoot — spring-like but controlled).
- `--nav-primary-hover-lift-duration: 0.28s`.
- Label `<span>` gets `display: inline-block` (a transform needs a
  non-inline box; `translateY` on `display: inline` is ignored).
- Base `.dg-nav-primary > ul > li > a > span` transition:
  `transform var(--nav-primary-hover-lift-duration) var(--nav-primary-hover-lift-easing)`.
- Hover rule: `transform: translateY(var(--nav-primary-hover-lift))`.
- Only applies on `@media (hover: hover) and (pointer: fine)`.
- Reduced-motion block adds the span to `transition: none`.

## Files

- `wp-content/themes/dragon-glow/style.css` — 3 new tokens under the
  `--nav-primary-*` block.
- `wp-content/themes/dragon-glow/assets/css/header-nav.css` —
  base `> span` display + transition in §4e, hover `transform` inside §10a
  hover guard, reduced-motion entry in §10k; comment update.
- `wp-content/themes/dragon-glow/functions.php` — `DG_VERSION` bump.

## Verification

- Geometry 11 cases → 0 diff (pre-lift vs post-lift).
- `verify-halo.cjs` 147/147 PASS (no regressions to active/hover halo).
- New measurement: hovered label span computed `transform` is
  `matrix(1, 0, 0, 1, 0, -2)` on hover; resting is `none`; reduced-motion
  transition `0s`; touch/non-fine pointer doesn't get the hover transform.
- `smoke.cjs` PASS.
