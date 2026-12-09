# Legal pages — empty-state CTA opens Gmail compose in new tab

**Date:** 2026-12-10
**Status:** complete & verified
**Owner:** Dragon Glow theme

---

## Intent

The "no section matches" card under the search bar of the four legal pages
(Terms of Service, Cookie Policy, Privacy Policy, Accessibility Statement)
currently renders a `mailto:` link. When clicked, it launches whatever mail
client the OS has configured (Outlook, Apple Mail, etc.), breaking the user's
context and requiring them to either fill in the email or copy+paste from
elsewhere.

This change replaces `mailto:` with a Gmail compose URL, which:

- Opens a **web tab** instead of a desktop app → user stays in-browser.
- Carries **recipient + subject** as URL parameters → prefilled compose draft.
- Requires the user to be logged into Google; fallback is a login screen (not
  an error).
- Uses `target="_blank" rel="noopener noreferrer"` for security (address never
  leaks back via Referer header).

## Goals

- Each page's empty-state CTA opens Gmail (not a mail handler).
- Each CTA carries the **inbox unique to that page** (Accessibility →
  `accessibility@`, not `concierge@`).
- Each subject is **context-specific** and translated to German.
- Visible label stays readable and fits one line (a11y & responsive).
- Security: noreferrer + no address in page text.

## Non-goals

- Do not change the shared helper `dg_render_search_empty()` behavior for other
  pages (FAQ, Help Center) — only the four legal pages opt into new-tab mode.
- Do not change the visual style of the card or button.
- Do not embed Gmail-specific logic in templates; keep it in the data layer
  (§5b).

## Chosen approach

1. New helper `dg_compose_gmail_url( string $email, string $subject = '' ): string`
   in `inc/helpers/utilities.php` — builds the Gmail compose URL, sanitizes
   email, percent-encodes subject, includes filter hook.

2. Update 4 `dg_*_search_empty_data()` functions in each `template-parts/{page}/data-*.php`:
   - Add `'action_subject'` key (English; translated via `__()` for German).
   - Compute `'action_url'` by calling `dg_compose_gmail_url( $email, $subject )`.
   - Keep the URL raw (not escaped); helpers escape on render.

3. Update `dg_render_search_empty()` in `inc/helpers/ui-components.php`:
   - Add `'action_new_tab'` param (bool, default false).
   - When true: add `target="_blank" rel="noopener noreferrer"` and append
     `", opens in a new tab"` to `aria-label` (WCAG 2.5.3 — visible label
     stays a substring).
   - Retain backward compatibility for other pages.

4. Update 4 `template-parts/{page}/section-hero.php`:
   - Pass `'action_new_tab' => true` to `dg_render_search_empty()`.

5. Add German translations to `languages/de-DE-pages.php`:
   - 4 new subjects (one per page).
   - 1 new tooltip hint `'opens in a new tab'` → `'öffnet in einem neuen Tab'`.
   - Existing action labels + copy unchanged.

## Verification

- **Rendering:** `check-empty-copy.cjs` asserts the card uses the right inbox
  per page (via Gmail compose URL).
- **Browser test:** `check-gmail-click.cjs` navigates to each harness page,
  triggers 0-results, clicks the button, confirms `target="_blank"` and URL
  carries recipient + subject.
- **Escaping:** `check-gmail-cta.cjs` parses rendered HTML, verifies single
  `&amp;` escape level (not double), and confirms parameters decode correctly.
- **Layout:** `check-empty-layout.cjs` measures button on 7 viewports,
  confirms label stays 1 line and 47px ≥ 44px (WCAG 2.5.5).
- **German:** `check-de.cjs` checks 4 subjects + hint are in `de-DE-pages.php`.
- **Unit:** `check-gmail-unit.php` tests helper, subject i18n, ampersand
  encoding, and render modes.
- **Regression:** `verify.cjs` runs all 839 prior assertions — **ALL PASS**.

## Technical notes

- **No breaking changes:** FAQ / Help Center continue using the old behavior
  (action links without `target="_blank"`).
- **Email validation:** `dg_compose_gmail_url()` uses PHP's built-in
  `filter_var( $email, FILTER_VALIDATE_EMAIL )` before `rawurlencode()`.
  Invalid emails return `''`; callers must guard.
- **Secure:** URL-encoding happens client-side before browser navigation;
  `noreferrer` prevents the recipient address from leaking in HTTP Referer.
- **No dependencies:** No new WordPress or third-party libraries; uses only
  PHP builtins (`rawurlencode`, `sanitize_email`, `apply_filters`).

## Constraints

- PHP 8.0+, escape on output via `esc_url()`.
- Text must be i18n-able with text domain `'dragon-glow'`.
- No build step or runtime dependencies.
- No git commit.

## Impact on code

**Files changed:** 11 PHP + 2 JS harness tests (not committed).
**Lines added:** ~90 (helper + params + translations).
**Breaking changes:** None (opt-in param, backward compatible).
**Version:** `1.19.67` (from `1.19.66`).
