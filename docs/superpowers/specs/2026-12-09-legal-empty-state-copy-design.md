# Legal pages — per-page empty state copy and inbox

**Date:** 2026-12-09
**Status:** approved in conversation (page data / Terms → customer care, Cookie → privacy / German included)
**Owner:** Dragon Glow theme

---

## Intent

The "no section matches" card under the search bar of the four legal pages
(Terms of Service, Cookie Policy, Privacy Policy, Accessibility Statement) was
copied verbatim from one template to four:

- text: *"No section matches those words. Try another search or contact our team."*
- action: *"Reach the concierge"* → `/contact/`

Every page already publishes its own inbox in its "How to contact us" section,
so the card contradicts the page it sits on: an accessibility reader is told to
reach the concierge, a privacy reader likewise. The card should name the team
that actually answers that document.

## Goals

- Each page's empty state carries its own sentence and its own inbox.
- Copy and inbox live in that page's data file, next to the content they
  describe, so a future fifth legal page is one function plus one helper call.
- All strings translatable; German parity with the rest of the theme UI.

## Non-goals

- The shared card component (`dg_render_search_empty()`, `search-empty.css`,
  `--search-empty-*`) stays as it is. Only the data changes.
- The card headline ("Nothing here, yet") stays shared — it is page-agnostic.
- No visual change: same markup, same classes, same tokens.

## Chosen mapping

| Page | Inbox | Action label |
|---|---|---|
| Terms of Service | `concierge@dragonglows.page.gd` (customer care — the inbox its own §22 lists first) | Email customer care |
| Cookie Policy | `privacy@dragonglows.page.gd` | Email our privacy team |
| Privacy Policy | `privacy@dragonglows.page.gd` | Email our privacy team |
| Accessibility Statement | `accessibility@dragonglows.page.gd` | Email the accessibility team |

## Approaches

1. **Per-page data function** (chosen) — `dg_{page}_search_empty_data()` in each
   `template-parts/{page}/data-{page}.php`, filterable like every other data
   function on those pages; the hero template only binds values. Matches §5b
   (data out of markup) and keeps the copy next to the policy it describes.
2. One shared map in `inc/helpers/` keyed by page — fewer functions, but the
   copy then sits away from the page and every reader has to jump files.
3. Extra `search_empty` key on the existing `dg_*_hero_data()` — no new
   function, but hero data would carry a concern that is not the hero.

## Constraints

- No build step, PHP 8.0+, escape on output, i18n text domain `dragon-glow`.
- `esc_url()` permits `mailto:` (it is in `wp_allowed_protocols`).
- No git commit.

## Verification

- Render the four heroes through the real templates with a WP stub
  (`tmp-resp/doc-filter/render-pages.php`), assert the card text + `mailto:` per
  page, and that clicking the filter to zero results still shows the card.
- `php -l` on every touched PHP file.
