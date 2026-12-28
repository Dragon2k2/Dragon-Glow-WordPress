# Design: Language switch breathing room (mobile header)

## Intent
The `<img class="dg-language-switch__flag">` (DE) and `<span class="dg-language-switch__label">DE</span>` visually touch the rounded border of `<summary class="dg-language-switch">` in the mobile header. Give the flag and label balanced internal breathing room without changing the flag/label sizes or breaking the single-row mobile header.

## Measured baseline (localhost, `1.20.68`, `/`, `sweepWidths`)
- `@360–639px`: pill `42px`, inner content `22 + 4 + 13.41 + 2(border) = 41.41px` → `0.3px` on each side (flag and label flush against the border).
- `@320–359px`: pill `37px` (DE) / `38px` (EN) → `-2.2px` / `-1.7px` (content protrudes past the border).
- `@640px+`: pill `72px`, `9.6px` inset on each side — the desktop/tablet pattern to emulate proportionally on mobile.

## Goals / non-goals / anti-goals
- Goal: symmetric, visible internal padding on both sides of the flag and label at every mobile width, EN and DE, without document overflow or header wrap.
- Non-goal: changing flag size (`22px`), label font-size (`10px`), auth button sizing, or dropdown panel.
- Anti-goal: pushing `.dg-nav-auth-group` past the container's right inner gutter or wrapping the header onto two rows at 320px.

## Approach (chosen: A)
Keep flag `22px` and label `10px`; widen the mobile pill via scoped tokens and add horizontal padding + `justify-content: space-between` so content distributes evenly inside the border:
- `@360–639px`: `--nav-compact-language-width: 2.625rem → 3.375rem` (`54px`), `--nav-compact-language-padding-inline: 0.4375rem` (`7px`). Inner box = `54 - 2(border) - 14(padding) = 38px` vs content `39.41px` → need width ≥ `55.41px`; use `3.5rem` (`56px`) → `8.3px` from content to outer border each side (`7px` padding + `1px` border), `1.3px` free gap.
- Better: `--nav-compact-language-width: 3.5rem` (56px), `--nav-compact-language-padding-inline: 0.375rem` (6px), `space-between` → free `40 - 39.41 = 0.59px`, content sits `7px` inside border.
- `@<360px`: `--nav-compact-language-width-narrow: 3.375rem` (54px), same padding `6px` → inner `40px`, `7px` inset each side, `0.59px` free. Remove unused `--nav-de-mobile-language-width` override and its DE-only rule; update `@10h` for `justify-content`/padding.
- Add tokens in `style.css` `:root`, update `header-nav.css` §10h/§10j, bump `DG_VERSION` once.

## Constraints
- Token-first CSS (§8a/§8c), no markup/PHP/JS changes, media preludes consolidated in §RESPONSIVE (§8d), CRLF preserved.
- Verify only on localhost via `target.cjs` (§F); no git commit.

## Verification criteria
- `flagL` and `labR` ≥ `6px` at EN/DE × `320, 340, 359, 360, 375, 390, 414, 500, 639`.
- Single-row header, `ovf = 0`, auth right edge within container inner right gutter, logo `44px`.
- `verify-laptop-nav.cjs`, `smoke.cjs`, `php -l functions.php`, CSS brace/prelude/CRLF checks.
