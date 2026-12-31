# Design: Inline quantity editing in cart stepper

- **Date**: 2026-12-30
- **Scope**: `wp-content/themes/dragon-glow/woocommerce/cart/cart.php`, `assets/js/cart.js`, `assets/css/cart.css`, `style.css`, `inc/enqueue/scripts.php`
- **Approaches considered**:
  1. **Inline input on demand (chosen)**: keep the accessible `<span class="dg-qty-value">` for resting state; clicking it swaps to `<input type="number" class="dg-qty-input">` with identical box metrics. No layout shift, no new popup layer, reuses `updateQty()` for optimistic paint / debounce / rollback.
  2. Permanent input replacing the span: simpler DOM but changes the selector the user pointed at, requires synthetic ARIA and pushes number spinners into a compact pill.
  3. Popover editor: heavy for a single integer, adds focus-trap and positioning complexity.
- **Behaviour**:
  - Click (or `Enter`/`Space` on the focused span) opens the input, auto-selects its value.
  - `Enter` or `blur` commits: parse positive integer, clamp to `[1, data-max-qty or 999]`, call `updateQty()` only when changed; also auto-selects the row just like `+`/`−`.
  - `Escape` cancels and restores the span. ArrowUp/ArrowDown adjust by 1 natively and commit on blur/Enter.
  - Non-numeric / zero / negative input falls back to current quantity (clamped to 1) with no broken state.
  - `paintQty()` updates the input value while editing if an external sync changes the quantity.
  - Server already validates `absint`, `get_max_purchase_quantity()` and `woocommerce_update_cart_validation`; `data-max-qty` is an optional client hint only.
- **Accessibility & constraints**: span is `role="button"`, `tabindex="0"` with a localized `aria-label`; input has `aria-label`, `inputmode="numeric"`, `min="1"`, step `1`, `:focus-visible` ring. CSS uses scoped tokens in `style.css :root`, no inline styles, reduced-motion friendly. No React, no build step, no git commit.
