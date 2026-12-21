# Nav hover lift animation — Implementation Plan

> **For agentic workers:** execute inline in this session (small change, single file pair).

**Goal:** Add a subtle spring-like vertical lift (~2px) to the label text of desktop primary nav items on hover, alongside the existing halo bloom, without layout shift and respecting reduced motion.

**Architecture:** Pure CSS. Three scoped tokens in `style.css :root`; base label transition + hover transform in `header-nav.css` §4e/§10a; reduced-motion opt-out in §10k; `DG_VERSION` bump.

**Tech Stack:** CSS/CSS variables, WordPress theme PHP version constant. No JS.

**Spec:** `docs/superpowers/specs/2026-12-21-nav-hover-lift-design.md`

## Global Constraints

- No JS, no build step; token-first (`--nav-primary-*` in `style.css :root` only).
- Hover transform only inside `@media (hover: hover) and (pointer: fine)`.
- Reduced motion: no transitions, final state intact.
- Do not commit git (user instruction).

## Tasks

### Task 1: Nav hover lift animation

**Files:**
- Modify: `wp-content/themes/dragon-glow/style.css` (tokens ~1844)
- Modify: `wp-content/themes/dragon-glow/assets/css/header-nav.css` (§4e ~818, §10a ~1220, §10k ~1590)
- Modify: `wp-content/themes/dragon-glow/functions.php` (DG_VERSION)
- Verify: `tmp-resp/nav-active-styles/halo-geometry.cjs`, `verify-halo.cjs`, `smoke.cjs`, new lift probe

- [ ] **Step 1: Pre-fix check (RED)** — probe that hovered `> span` transform is currently `none` on a resting item.
- [ ] **Step 2: Add tokens** in `style.css :root`:
  ```css
  --nav-primary-hover-lift: -2px;
  --nav-primary-hover-lift-easing: cubic-bezier(0.34, 1.56, 0.64, 1);
  --nav-primary-hover-lift-duration: 0.28s;
  ```
- [ ] **Step 3: Base rule** in `header-nav.css` §4e — label span is `display: inline-block` and transitions `transform` with the token values. Update block comment.
- [ ] **Step 4: Hover rule** inside `@media (hover: hover) and (pointer: fine)` §10a — `.dg-nav-primary > ul > li > a:hover > span { transform: translateY(var(--nav-primary-hover-lift)); }`.
- [ ] **Step 5: Reduced-motion** §10k — include `.dg-nav-primary > ul > li > a > span` in `transition: none`.
- [ ] **Step 6: Bump** `DG_VERSION` → `1.20.16`.
- [ ] **Step 7: Verify (GREEN)** — hover probe transform `matrix(1, 0, 0, 1, 0, -2)`; resting `none`; active stays at rest; geometry 0 diff; verify-halo 147/147; reduced-motion transition 0s; smoke PASS; braces/CRLF/php -l.
- [ ] **Step 8: Changelog** — update `CLAUDE.md` + `docs/CHANGELOG.md` (`2026-12-21g`).
