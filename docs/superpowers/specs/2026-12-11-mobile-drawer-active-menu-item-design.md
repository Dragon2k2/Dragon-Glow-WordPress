# Mobile/tablet drawer — active menu item

Date: 2026-12-11
Status: approved (approach A, keep the existing active token system)

## Intent

After tapping a drawer item and landing on that page, the item must look
active. Mobile + tablet only (the drawer is the only menu below 1024px).

## What exists today

- `assets/css/header-nav.css` §4 already styles
  `.dg-mobile-menu__list .current-menu-item > a` — gradient background, gold
  text, 600 weight, gold border, filled Material icon. The token set
  `--mobile-nav-active-*` in `style.css` is complete. **No CSS is missing.**
- The drawer is rendered by `template-parts/global/header-nav.php` through
  `wp_nav_menu()`. Account/Wishlist/Cart are appended by
  `dg_inject_mobile_menu_items()` and already compute
  `current-menu-item` + `aria-current="page"` themselves.
- The four editor items (Home, Shop, Our Story, Contact) are
  `menu-item-object-custom` — they rely on WordPress core.

## Root causes (measured, not assumed)

1. **Core's `custom` matching is query-string sensitive.** In
   `_wp_menu_item_classes_by_context()` the `custom` branch compares the item
   URL against `untrailingslashit( $_SERVER['REQUEST_URI'] )` — the query
   string is part of the comparison. `dg_language_link_attributes()` appends
   `?dg_lang=<locale>` to every menu link, and the host appends its own
   `?i=1`, so the current item never matches after navigation.
   Measured: `current-menu-item` count in the drawer = 1 on `/`,
   `/shop/`, `/contact/` without a query, and **0** with `?dg_lang=en` or
   `?foo=1`; **0** on `/our-story/` (served via the host's `?i=1` shim).
2. **The label colour is pinned by Tailwind, not inherited.** `link_before`
   wraps the label in `<span class="font-body text-body-md text-on-surface">`.
   `text-on-surface` sets `color` directly, so it wins over the `<a>` colour
   in every state. Measured on `/contact/`: active `<a>` =
   `rgb(115,92,0)`, but its label span = `rgb(28,27,27)`. Only the background,
   border and icon changed — the text stayed dark. The same bug hides the
   hover text colour.

## Decision

**A — the theme resolves the current item from the request path.** Chosen over
rewriting `$_SERVER['REQUEST_URI']` (core offers no filter there and a global
rewrite affects every other consumer) and over a client-side
`location.pathname` script (needs JS, flashes before it runs, and leaves no
state with JS off).

## Design

### PHP — `inc/helpers/ui-components.php`

- `dg_nav_menu_current_path(): string` — normalised path of the request,
  preferring `$GLOBALS['wp']->request` (already query-free) with
  `REQUEST_URI` as fallback; `untrailingslashit`; `/page/N/` folded back to
  the listing root so a paginated shop keeps "Shop" highlighted; `'/'` for the
  front page. Static-cached.
- `dg_nav_menu_item_matches_path( string $url ): bool` — same normalisation
  applied to a menu item URL, then compared.
- `dg_mobile_menu_is_drawer( object $args, int $depth ): bool` — the
  `primary` location + `dg-mobile-menu__list` guard already used by the icon
  filter, extracted so the new hooks cannot drift onto the desktop menu.
- `dg_mobile_menu_current_classes()` on `nav_menu_css_class` and
  `dg_mobile_menu_current_link_attributes()` on `nav_menu_link_attributes`,
  both priority 10 depth 4. Gated on the drawer **and** on
  `'custom' === $item->object` — post_type/taxonomy items are already resolved
  by core through object comparison and must not be touched. The class filter
  no-ops when core already added `current-menu-item`; the attribute filter
  no-ops when `aria-current` is already set.

### Markup — drop `text-on-surface` from the drawer label spans

- `template-parts/global/header-nav.php` — drawer `link_before`.
- `inc/helpers/ui-components.php` — the three injected
  Account/Wishlist/Cart spans.

The `<a>` already sets `color: var(--mobile-nav-primary-text)`, which is the
same `--color-on-surface` value, so the resting appearance is identical and
the colour now follows the anchor through hover and active. The desktop
menu's own `link_before` is left untouched.

## Non-goals

- No change to desktop, to the `--mobile-nav-*` tokens, or to the drawer
  layout.
- No JS.
- No SEO / structured-data change.

## Verification

- `php -l` on both PHP files.
- PHP harness with WP stubs rendering the real filters: every drawer page
  (home, shop, our-story, contact) marks exactly one item, with
  `aria-current="page"`, with and without `?dg_lang=en`, with `?i=1`, on
  `/page/2/`, and the desktop menu args produce zero markers.
- Live browser: inject the changed markup contract and confirm the active
  item's computed `color` is the gold token, not `rgb(28,27,27)`.
