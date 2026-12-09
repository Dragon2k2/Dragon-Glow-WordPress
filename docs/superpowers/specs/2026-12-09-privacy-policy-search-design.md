# Privacy Policy Search Design

## Intent
Add the existing Help Center-style search surface to the Privacy Policy page so visitors can quickly locate sections by title or body content, without loading Help Center code on the legal page.

## Goals
- Render an accessible search field below the Privacy Policy introduction.
- Match the existing Help Center search visual language using the existing `--hc-search-*` tokens.
- Filter Privacy Policy sections and the desktop/mobile table of contents as the user types.
- Announce the number of visible sections through `role="status"` and restore all sections when the query is cleared.
- Preserve the existing scroll spy and table-of-contents interactions.
- Respect `prefers-reduced-motion`.

## Non-goals
- Full-site search, server-side search, URL query persistence, or AJAX.
- Reusing `help-center.js` or enqueueing Help Center assets on Privacy Policy.
- Changing the Privacy Policy content or table-of-contents structure beyond the filtering state.

## Constraints
- Classic WordPress theme: PHP templates plus vanilla JavaScript; no React, build step, or runtime dependency.
- All displayed strings use the `dragon-glow` text domain.
- CSS remains scoped to Privacy Policy and uses design tokens rather than new hard-coded values.
- No automatic Git commit.

## Approach
Use native Privacy Policy integration: add the search markup to `template-parts/privacy-policy/section-hero.php`, add scoped component rules to `assets/css/privacy-policy.css`, and add a small `initSearch()` routine to `assets/js/privacy-policy.js`. The search index will use each section's rendered text, while matching sections remain visible and non-matching sections receive the native `hidden` state; corresponding TOC links will receive the same state. This avoids coupling the legal page to Help Center's page-specific selectors and accordion logic while preserving visual parity.

## Files
- Modify `template-parts/privacy-policy/section-hero.php` for accessible markup.
- Modify `assets/css/privacy-policy.css` for the responsive search surface, focus state, status text, and reduced-motion behavior.
- Modify `assets/js/privacy-policy.js` for filtering and live status updates.
- Add a focused Playwright verification script under `tmp-resp/` only if needed for repeatable local/live verification; it is diagnostic and not production code.

## Verification
- Before implementation: confirm the current Privacy Policy page has no search and has all sections visible.
- After implementation: run `php -l` on changed PHP files; verify search rendering, title/body matching, zero-result state, clearing, TOC synchronization, keyboard focus, responsive layout at 640/768/1024px, reduced motion, no horizontal overflow, and no browser page errors.
