<?php
/**
 * Dragon Glow — Cart Page
 * WooCommerce override: woocommerce/cart/cart.php
 *
 * Luxury glassmorphism cart layout.
 * Quantity updates and item removal are handled via AJAX (assets/js/cart.js).
 * Coupon application uses standard WooCommerce form POST.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

do_action( 'woocommerce_before_cart' );

// Check if cart has items (must be initialized before the layout if/endif below)
$cart_items = WC()->cart->get_cart();
$has_items  = ! empty( $cart_items );
?>

<!-- ── Atmospheric background blobs ─────────────────────── -->
<div class="dg-cart-bg" aria-hidden="true">
    <div class="dg-cart-blob-1 js-cart-blob"></div>
    <div class="dg-cart-blob-2"></div>
</div>

<div class="dg-cart-page dg-basket__page">
<div class="dg-basket__inner">

    <!-- Page heading -->
    <div class="dg-basket__header">
        <h1 class="dg-cart-title dg-basket__title">
            <span class="dg-cart-title__icon dg-cart-title__icon--gold" aria-hidden="true">
                <svg viewBox="0 0 32 32" fill="none" focusable="false">
                    <path d="M5 7h3l2 11h14l2-8H10"
                        stroke="currentColor" stroke-width="1.5"
                        stroke-linecap="round" stroke-linejoin="round" fill="none" />
                    <circle cx="13" cy="24" r="2"
                        stroke="currentColor" stroke-width="1.5" fill="none" />
                    <circle cx="22" cy="24" r="2"
                        stroke="currentColor" stroke-width="1.5" fill="none" />
                    <path d="M11 13l-1-3"
                        stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </svg>
            </span>
            <?php esc_html_e( 'Your Cart', 'dragon-glow' ); ?>
        </h1>
        <p class="dg-basket__subtitle">
            <?php esc_html_e( 'Review your items and quantities before proceeding to secure checkout.', 'dragon-glow' ); ?>
        </p>
    </div>

    <!-- ── Cart layout ──────────────────────────────────────── -->
    <?php if ( $has_items ) : ?>
    <div class="dg-basket__grid" id="dg-cart-view">

        <!-- LEFT COL: Product table + trust badges (8 / 12) -->
        <div class="dg-cart-products dg-basket__items">

            <!-- Glass product panel -->
            <div class="dg-glass-panel dg-basket__panel">

                <form class="woocommerce-cart-form"
                      action="<?php echo esc_url( wc_get_cart_url() ); ?>"
                      method="post"
                      id="dg-cart-form">

                    <?php do_action( 'woocommerce_before_cart_table' ); ?>

                    <table class="dg-basket__table" id="dg-cart-table">

                        <thead class="dg-basket__head">
                            <tr class="dg-gold-border dg-basket__headings">
                                <th class="dg-basket__select-column" scope="col">
                                    <label class="dg-cart-select-all-label">
                                        <input type="checkbox"
                                               class="dg-cart-select-all"
                                               data-dg-cart-select-all
                                               data-dg-cart-no-restore
                                               autocomplete="off"
                                               aria-label="<?php esc_attr_e( 'Select all items', 'dragon-glow' ); ?>" />
                                        <span aria-hidden="true" class="dg-cart-select-all-mark"></span>
                                        <span class="dg-cart-select-all-text"><?php esc_html_e( 'Select all items', 'dragon-glow' ); ?></span>
                                    </label>
                                </th>
                                <th class="dg-basket__product-column">
                                    <?php esc_html_e( 'Product', 'dragon-glow' ); ?>
                                </th>
                                <th class="dg-basket__quantity-column">
                                    <?php esc_html_e( 'Quantity', 'dragon-glow' ); ?>
                                </th>
                                <th class="dg-basket__price-column">
                                    <?php esc_html_e( 'Price', 'dragon-glow' ); ?>
                                </th>
                            </tr>
                        </thead>

                        <tbody id="dg-cart-items">

                        <?php do_action( 'woocommerce_before_cart_contents' ); ?>

                        <?php
                        foreach ( $cart_items as $cart_item_key => $cart_item ) :
                            $_product   = apply_filters( 'woocommerce_cart_item_product', $cart_item['data'], $cart_item, $cart_item_key );
                            $product_id = apply_filters( 'woocommerce_cart_item_product_id', $cart_item['product_id'], $cart_item, $cart_item_key );

                            if ( ! $_product || ! $_product->exists() || $cart_item['quantity'] <= 0 ) {
                                continue;
                            }
                            if ( ! apply_filters( 'woocommerce_cart_item_visible', true, $cart_item, $cart_item_key ) ) {
                                continue;
                            }

                            $product_permalink = apply_filters(
                                'woocommerce_cart_item_permalink',
                                $_product->is_visible() ? $_product->get_permalink( $cart_item ) : '',
                                $cart_item,
                                $cart_item_key
                            );

                            $current_qty = (int) $cart_item['quantity'];
                            $variation_id = (int) ( $cart_item['variation_id'] ?? 0 );
                            // Encode for JS-side undo restore. Empty object for simple products.
                            $variation_attrs_json = '{}';
                            if ( ! empty( $cart_item['variation'] ) && is_array( $cart_item['variation'] ) ) {
                                $variation_attrs_json = wp_json_encode( $cart_item['variation'] );
                            }
                            // Product name (transient — used by the undo toast message).
                            $product_name = apply_filters( 'woocommerce_cart_item_name', $_product->get_name(), $cart_item, $cart_item_key );
                            $product_name_plain = wp_strip_all_tags( (string) $product_name );
                        ?>

                        <tr class="dg-cart-row dg-basket__row"
                            id="dg-row-<?php echo esc_attr( $cart_item_key ); ?>"
                            data-cart-key="<?php echo esc_attr( $cart_item_key ); ?>"
                            data-product-id="<?php echo esc_attr( (string) $product_id ); ?>"
                            data-variation-id="<?php echo esc_attr( (string) $variation_id ); ?>"
                            data-quantity="<?php echo esc_attr( (string) $current_qty ); ?>"
                            data-variation="<?php echo esc_attr( $variation_attrs_json ); ?>"
                            data-product-name="<?php echo esc_attr( $product_name_plain ); ?>">

                            <!-- Bulk-select checkbox (used by select-all + bulk-remove) -->
                            <td class="dg-cart-row__select-cell dg-basket__select">
                                <label class="dg-cart-row__select-label" aria-label="<?php
                                    /* translators: %s: product name */
                                    echo esc_attr( sprintf( __( 'Select %s', 'dragon-glow' ), $product_name_plain ) );
                                ?>">
                                    <input type="checkbox"
                                           class="dg-cart-row__select"
                                           data-dg-cart-select
                                           data-dg-cart-no-restore
                                           autocomplete="off"
                                           value="<?php echo esc_attr( $cart_item_key ); ?>" />
                                    <span aria-hidden="true" class="dg-cart-row__select-mark"></span>
                                </label>
                            </td>

                            <!-- Product: image + name/variant -->
                            <td class="dg-cart-row__product-cell dg-basket__product">
                                <div class="dg-cart-row__product dg-basket__details">

                                    <!-- Thumbnail -->
                                    <div class="dg-cart-img-wrap">
                                        <?php
                                        $thumbnail = apply_filters(
                                            'woocommerce_cart_item_thumbnail',
                                            $_product->get_image( 'woocommerce_thumbnail' ),
                                            $cart_item,
                                            $cart_item_key
                                        );
                                        if ( $product_permalink ) {
                                            echo '<a href="' . esc_url( $product_permalink ) . '">' . wp_kses_post( $thumbnail ) . '</a>';
                                        } else {
                                            echo wp_kses_post( $thumbnail );
                                        }
                                        ?>
                                    </div>

                                    <!-- Name + variant -->
                                    <div class="dg-cart-row__details">
                                        <?php if ( $product_permalink ) : ?>
                                            <a href="<?php echo esc_url( $product_permalink ); ?>"
                                               class="dg-basket__link">
                                                <?php echo wp_kses_post( apply_filters( 'woocommerce_cart_item_name', $_product->get_name(), $cart_item, $cart_item_key ) ); ?>
                                            </a>
                                        <?php else : ?>
                                            <span class="dg-basket__name">
                                                <?php echo wp_kses_post( apply_filters( 'woocommerce_cart_item_name', $_product->get_name(), $cart_item, $cart_item_key ) ); ?>
                                            </span>
                                        <?php endif; ?>

                                        <?php
                                        // Variant / attribute data (size, colour, etc.)
                                        $item_data = wc_get_formatted_cart_item_data( $cart_item );
                                        if ( $item_data ) :
                                        ?>
                                        <div class="dg-cart-row__attributes dg-basket__attributes">
                                            <span class="dg-basket__swatch" aria-hidden="true"></span>
                                            <?php echo wp_kses_post( $item_data ); ?>
                                        </div>
                                        <?php endif; ?>

                                        <?php do_action( 'woocommerce_after_cart_item_name', $cart_item, $cart_item_key ); ?>

                                        <?php if ( $_product->backorders_require_notification() && $_product->is_on_backorder( $cart_item['quantity'] ) ) : ?>
                                            <p class="dg-basket__note">
                                                <?php esc_html_e( 'Available on backorder', 'dragon-glow' ); ?>
                                            </p>
                                        <?php endif; ?>
                                    </div>
                                </div>
                            </td>

                            <!-- Quantity stepper (AJAX, no page reload) -->
                            <td class="dg-cart-row__quantity-cell dg-basket__quantity" data-label="<?php esc_attr_e( 'Quantity', 'dragon-glow' ); ?>">
                                <?php
                                // Client-side hint only; the AJAX endpoint still
                                // enforces stock and woocommerce_update_cart_validation.
                                $max_purchase_qty = (int) $_product->get_max_purchase_quantity();
                                ?>
                                <div class="dg-qty-stepper dg-basket__stepper"
                                     data-cart-key="<?php echo esc_attr( $cart_item_key ); ?>"
                                     data-qty="<?php echo esc_attr( $current_qty ); ?>"
                                     data-max-qty="<?php echo esc_attr( (string) $max_purchase_qty ); ?>">
                                    <button type="button"
                                            class="dg-qty-stepper-btn dg-qty-decrease"
                                            aria-label="<?php esc_attr_e( 'Decrease quantity', 'dragon-glow' ); ?>"
                                            <?php echo $current_qty <= 1 ? 'disabled' : ''; ?>>
                                        &minus;
                                    </button>
                                    <span class="dg-qty-value"
                                          role="button"
                                          tabindex="0"
                                          aria-label="<?php esc_attr_e( 'Edit quantity', 'dragon-glow' ); ?>"><?php echo esc_html( $current_qty ); ?></span>
                                    <button type="button"
                                            class="dg-qty-stepper-btn dg-qty-increase"
                                            aria-label="<?php esc_attr_e( 'Increase quantity', 'dragon-glow' ); ?>">
                                        +
                                    </button>
                                </div>
                            </td>

                            <!-- Price (subtotal for this line) -->
                            <td class="dg-cart-row__price-cell dg-basket__price" data-label="<?php esc_attr_e( 'Price', 'dragon-glow' ); ?>">
                                <span class="dg-basket__amount">
                                    <?php echo apply_filters( 'woocommerce_cart_item_subtotal', dg_cart_line_subtotal_html( $_product, (int) $cart_item['quantity'] ), $cart_item, $cart_item_key ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
                                </span>
                            </td>

                        </tr>

                        <?php endforeach; ?>

                        <?php do_action( 'woocommerce_cart_contents' ); ?>

                        <!-- Hidden WooCommerce form requirements (nonce, update) -->
                        <tr class="dg-basket__spacer">
                            <td colspan="4">
                                <?php wp_nonce_field( 'woocommerce-cart', 'woocommerce-cart-nonce' ); ?>
                                <?php do_action( 'woocommerce_cart_actions' ); ?>
                                <button type="submit" name="update_cart" value="<?php esc_attr_e( 'Update cart', 'dragon-glow' ); ?>">
                                    <?php esc_html_e( 'Update cart', 'dragon-glow' ); ?>
                                </button>
                            </td>
                        </tr>

                        <?php do_action( 'woocommerce_after_cart_contents' ); ?>
                        <?php do_action( 'woocommerce_after_cart_table' ); ?>

                        </tbody>
                    </table>

                </form><!-- .woocommerce-cart-form -->
            </div><!-- .dg-glass-panel -->

            <!-- Trust badge pills -->
            <div class="dg-cart-trust-badges dg-basket__trust">
                <span class="dg-trust-badge">
                    <span class="material-symbols-outlined dg-cart-trust__icon">verified</span>
                    <?php esc_html_e( 'Vegan Formula', 'dragon-glow' ); ?>
                </span>
                <span class="dg-trust-badge">
                    <span class="material-symbols-outlined dg-cart-trust__icon">eco</span>
                    <?php esc_html_e( 'Cruelty-Free', 'dragon-glow' ); ?>
                </span>
                <span class="dg-trust-badge">
                    <span class="material-symbols-outlined dg-cart-trust__icon">auto_fix_high</span>
                    <?php esc_html_e( 'Organic Ingredients', 'dragon-glow' ); ?>
                </span>
            </div>

        </div><!-- end col-span-8 -->

        <!-- RIGHT COL: Order summary sidebar (4 / 12) -->
        <aside class="dg-cart-summary dg-basket__aside">
            <div class="dg-glass-panel dg-basket__summary">

                <h2 class="dg-basket__heading">
                    <?php esc_html_e( 'Order Summary', 'dragon-glow' ); ?>
                </h2>

                <!-- Subtotal + Shipping rows -->
                <div class="dg-basket__totals" id="dg-cart-summary-totals" aria-live="polite">
                    <?php
                    // All rows start unchecked. Render the empty selection before cart.js runs.
                    get_template_part( 'template-parts/cart/summary-totals', null, array( 'subtotal' => 0 ) );
                    ?>
                </div>

                <!-- Total -->
                <div class="dg-basket__total">
                    <div>
                        <span class="dg-basket__total-label">
                            <?php esc_html_e( 'Total', 'dragon-glow' ); ?>:
                        </span>
                    </div>
                    <div class="dg-basket__value" id="dg-cart-total">
                        <strong><?php echo wp_kses_post( wc_price( 0 ) ); ?></strong>
                    </div>
                </div>

                <!-- Checkout CTA. The original "Proceed to Checkout" link is kept
                     in the markup but permanently `hidden`: shoppers must tick
                     at least one row, then use "Checkout with selected", which
                     is revealed by updateSelectionCta() in cart.js. The
                     .dg-has-selection body class is set by
                     dg_add_selection_body_class() in
                     inc/woocommerce/cart-selection.php.

                     The hint row sits above both variants so it is always
                     visible: it prompts the shopper to pick items while
                     nothing is selected, and shows the live count otherwise
                     (text is swapped by updateSelectionCta() in cart.js). -->
                <div class="dg-cart-checkout-group">
                    <p class="dg-cart-checkout-cta__hint" aria-live="polite">
                        <span class="material-symbols-outlined dg-cart-checkout-cta__hint-icon" aria-hidden="true">checklist</span>
                        <span data-dg-cart-selected-count-hint>
                            <?php esc_html_e( 'Please select one or more products to proceed to checkout', 'dragon-glow' ); ?>
                        </span>
                    </p>

                    <a href="<?php echo esc_url( wc_get_checkout_url() ); ?>"
                       hidden
                       class="dg-shimmer-btn dg-cart-checkout-cta dg-cart-checkout-cta--all dg-basket__proceed">
                        <?php esc_html_e( 'Proceed to Checkout', 'dragon-glow' ); ?>
                        <span class="material-symbols-outlined dg-cart-action__icon dg-cart-action__icon--arrow">arrow_forward</span>
                    </a>

                    <div class="dg-cart-checkout-cta dg-cart-checkout-cta--selected" hidden>
                        <button type="button"
                                class="dg-shimmer-btn dg-basket__checkout"
                                data-dg-cart-checkout-with-selected>
                            <span class="material-symbols-outlined dg-cart-action__icon">verified</span>
                            <?php esc_html_e( 'Checkout with selected', 'dragon-glow' ); ?>
                            <span class="material-symbols-outlined dg-cart-action__icon dg-cart-action__icon--arrow">arrow_forward</span>
                        </button>
                        <button type="button"
                                class="dg-cart-checkout-cta__clear"
                                data-dg-cart-clear-selection>
                            <?php esc_html_e( 'Clear selection', 'dragon-glow' ); ?>
                        </button>
                    </div>
                </div>

                <!-- SSL trust notice -->
                <div class="dg-basket__payment">
                    <p class="dg-cart-secure-notice dg-basket__security">
                        <?php esc_html_e( 'Secure Checkout with SSL encryption. We accept Visa, Mastercard, and Apple Pay.', 'dragon-glow' ); ?>
                    </p>
                    <div class="dg-basket__methods">
                        <span class="material-symbols-outlined dg-cart-action__icon">credit_card</span>
                        <span class="material-symbols-outlined dg-cart-action__icon">account_balance_wallet</span>
                        <span class="material-symbols-outlined dg-cart-action__icon">payments</span>
                    </div>
                </div>

            </div><!-- .dg-glass-panel -->
        </aside>

    </div><!-- #dg-cart-view -->

    <!-- ── Bulk action bar ──────────────────────────────────────────────────
         Fixed bottom bar, hidden until at least one row is checked. JS
         toggles .is-visible when the selection count crosses 0 ↔ ≥1.
         The .dg-cart-bulkbar__count span reflects the live selection
         count. Server-rendered (not JS-built) so the markup is in
         the accessibility tree from first paint. -->
    <div class="dg-cart-bulkbar" data-dg-cart-bulkbar aria-live="polite" aria-atomic="true">
        <div class="dg-cart-bulkbar__inner">
            <p class="dg-cart-bulkbar__count">
                <span data-dg-cart-bulk-count>0</span>
                <?php esc_html_e( 'selected', 'dragon-glow' ); ?>
            </p>
            <div class="dg-cart-bulkbar__actions">
                <button type="button"
                        class="dg-cart-bulkbar__btn dg-cart-bulkbar__btn--ghost"
                        data-dg-cart-bulk-remove>
                    <span class="material-symbols-outlined" aria-hidden="true">delete</span>
                    <?php esc_html_e( 'Remove selected', 'dragon-glow' ); ?>
                </button>
                <button type="button"
                        class="dg-cart-bulkbar__btn dg-cart-bulkbar__btn--danger"
                        data-dg-cart-clear-all>
                    <span class="material-symbols-outlined" aria-hidden="true">layers_clear</span>
                    <?php esc_html_e( 'Clear cart', 'dragon-glow' ); ?>
                </button>
            </div>
        </div>
    </div>

    <!-- ── Confirm modal — bulk-remove + clear-all ──────────────────────────
         Glassmorphism panel reused for both destructive actions. JS opens
         the matching instance via data-dg-cart-confirm="bulk" / "clear"
         and resolves a Promise when the user clicks a button. Pattern
         mirrors the wishlist confirm modal for consistency. -->
    <div class="dg-cart-confirm"
         data-dg-cart-confirm="bulk"
         hidden
         aria-hidden="true"
         role="dialog"
         aria-modal="true"
         aria-labelledby="dg-cart-confirm-bulk-title">
        <div class="dg-cart-confirm__overlay" data-dg-cart-confirm-close></div>
        <div class="dg-cart-confirm__panel" role="document">
            <div class="dg-cart-confirm__head">
                <div class="dg-cart-confirm__icon" aria-hidden="true">
                    <span class="material-symbols-outlined">delete_sweep</span>
                </div>
                <div class="dg-cart-confirm__text">
                    <h2 class="dg-cart-confirm__title" id="dg-cart-confirm-bulk-title">
                        <?php esc_html_e( 'Remove selected items?', 'dragon-glow' ); ?>
                    </h2>
                    <p class="dg-cart-confirm__message">
                        <?php esc_html_e( 'You are about to remove', 'dragon-glow' ); ?>
                        &nbsp;<span class="dg-cart-confirm__count" data-dg-cart-confirm-count>0</span>&nbsp;
                        <?php esc_html_e( 'item(s) from your bag. This action cannot be undone.', 'dragon-glow' ); ?>
                    </p>
                </div>
            </div>
            <div class="dg-cart-confirm__actions">
                <button type="button"
                        class="dg-cart-btn dg-cart-btn--ghost"
                        data-dg-cart-confirm-close>
                    <span class="material-symbols-outlined" aria-hidden="true">close</span>
                    <?php esc_html_e( 'Cancel', 'dragon-glow' ); ?>
                </button>
                <button type="button"
                        class="dg-cart-btn dg-cart-btn--danger"
                        data-dg-cart-confirm-yes>
                    <span class="material-symbols-outlined" aria-hidden="true">delete</span>
                    <span data-dg-cart-confirm-confirm-label>
                        <?php esc_html_e( 'Remove items', 'dragon-glow' ); ?>
                    </span>
                </button>
            </div>
        </div>
    </div>

    <div class="dg-cart-confirm"
         data-dg-cart-confirm="clear"
         hidden
         aria-hidden="true"
         role="dialog"
         aria-modal="true"
         aria-labelledby="dg-cart-confirm-clear-title">
        <div class="dg-cart-confirm__overlay" data-dg-cart-confirm-close></div>
        <div class="dg-cart-confirm__panel" role="document">
            <div class="dg-cart-confirm__head">
                <div class="dg-cart-confirm__icon dg-cart-confirm__icon--warning" aria-hidden="true">
                    <span class="material-symbols-outlined">warning</span>
                </div>
                <div class="dg-cart-confirm__text">
                    <h2 class="dg-cart-confirm__title" id="dg-cart-confirm-clear-title">
                        <?php esc_html_e( 'Clear your cart?', 'dragon-glow' ); ?>
                    </h2>
                    <p class="dg-cart-confirm__message">
                        <?php esc_html_e( 'Every item in your cart will be permanently removed. This action cannot be undone.', 'dragon-glow' ); ?>
                    </p>
                </div>
            </div>
            <div class="dg-cart-confirm__actions">
                <button type="button"
                        class="dg-cart-btn dg-cart-btn--ghost"
                        data-dg-cart-confirm-close>
                    <span class="material-symbols-outlined" aria-hidden="true">close</span>
                    <?php esc_html_e( 'Cancel', 'dragon-glow' ); ?>
                </button>
                <button type="button"
                        class="dg-cart-btn dg-cart-btn--danger"
                        data-dg-cart-confirm-yes>
                    <span class="material-symbols-outlined" aria-hidden="true">layers_clear</span>
                    <?php esc_html_e( 'Clear cart', 'dragon-glow' ); ?>
                </button>
            </div>
        </div>
    </div>

    <!-- Non-destructive confirm: deselects items only, cart contents stay. -->
    <div class="dg-cart-confirm"
         data-dg-cart-confirm="clear-selection"
         hidden
         aria-hidden="true"
         role="dialog"
         aria-modal="true"
         aria-labelledby="dg-cart-confirm-clear-selection-title"
         aria-describedby="dg-cart-confirm-clear-selection-desc">
        <div class="dg-cart-confirm__overlay" data-dg-cart-confirm-close></div>
        <div class="dg-cart-confirm__panel" role="document">
            <div class="dg-cart-confirm__head">
                <div class="dg-cart-confirm__icon dg-cart-confirm__icon--warning" aria-hidden="true">
                    <span class="material-symbols-outlined">deselect</span>
                </div>
                <div class="dg-cart-confirm__text">
                    <h2 class="dg-cart-confirm__title" id="dg-cart-confirm-clear-selection-title">
                        <?php esc_html_e( 'Clear your selection?', 'dragon-glow' ); ?>
                    </h2>
                    <p class="dg-cart-confirm__message" id="dg-cart-confirm-clear-selection-desc">
                        <?php esc_html_e( 'All selected items will be deselected. Your items will stay in your cart.', 'dragon-glow' ); ?>
                    </p>
                </div>
            </div>
            <div class="dg-cart-confirm__actions">
                <button type="button"
                        class="dg-cart-btn dg-cart-btn--ghost"
                        data-dg-cart-confirm-close>
                    <span class="material-symbols-outlined" aria-hidden="true">close</span>
                    <?php esc_html_e( 'Cancel', 'dragon-glow' ); ?>
                </button>
                <button type="button"
                        class="dg-cart-btn dg-cart-btn--danger"
                        data-dg-cart-confirm-yes>
                    <span class="material-symbols-outlined" aria-hidden="true">check</span>
                    <?php esc_html_e( 'Clear selection', 'dragon-glow' ); ?>
                </button>
            </div>
        </div>
    </div>
    <?php endif; // $has_items ?>

    <!-- ── Empty cart state ──────────────────────────────────────────────────
         Always rendered (hidden by default via CSS) so the JS layer can
         smoothly transition into it after the user removes the last item
         without a page reload. The initial server-side render adds the
         `is-visible` class when the cart is already empty. -->
    <div id="dg-empty-cart-view"
         class="<?php echo $has_items ? '' : ' is-visible'; ?> dg-basket__empty">
        <div class="dg-basket__circle">
            <span class="material-symbols-outlined dg-cart-empty__basket dg-cart-empty__basket--compact dg-basket__icon">shopping_basket</span>
        </div>
        <h2 class="dg-basket__empty-title">
            <?php esc_html_e( 'Your cart is empty', 'dragon-glow' ); ?>
        </h2>
        <p class="dg-basket__empty-copy">
            <?php esc_html_e( 'Browse our collection to find the right products for your skin.', 'dragon-glow' ); ?>
        </p>
        <a href="<?php echo esc_url( apply_filters( 'woocommerce_return_to_shop_redirect', wc_get_page_permalink( 'shop' ) ) ); ?>"
           class="dg-shimmer-btn dg-cart-empty__shop dg-basket__shop" data-dg-loading-link data-dg-loading-label="<?php echo esc_attr__( 'Loading…', 'dragon-glow' ); ?>">
            <span class="material-symbols-outlined dg-loading-icon--pending" aria-hidden="true" data-dg-loading-icon>progress_activity</span>
            <span data-dg-loading-text><?php esc_html_e( 'Shop New Arrivals', 'dragon-glow' ); ?></span>
        </a>
    </div>

</div><!-- .max-w-container-max -->
</div><!-- .min-h-screen -->

<!-- ── Toasts (undo remove + status feedback) ──────────────────────────────
     Fixed-position container, sibling of the cart view. The JS layer injects
     individual toast nodes here. aria-live="polite" announces changes to
     assistive tech without interrupting the user. -->
<div class="dg-cart-toasts" id="dg-cart-toasts" aria-live="polite" aria-atomic="false"></div>

<?php do_action( 'woocommerce_after_cart' ); ?>
