<?php
/**
 * Review order table — Dragon Glow override.
 *
 * Order-summary card for the WC checkout page: flex layout per cart line
 * (image + name + qty + price), explicit Shipping / Tax / Order Total
 * rows, and a single "Place Order" CTA at the bottom. WC core's
 * `checkout/review-order.php` is replaced entirely because the default
 * `shop_table` markup and payment block do not match the Dragon Glow design.
 *
 * Hooks fired (kept compatible with WC core so the existing
 * `woocommerce_checkout_create_order` / `woocommerce_checkout_order_review`
 * wiring still works):
 *   - `woocommerce_review_order_before_cart_contents`
 *   - `woocommerce_review_order_after_cart_contents`
 *   - `woocommerce_review_order_before_order_total`
 *   - `woocommerce_review_order_after_order_total`
 *   - `woocommerce_review_order_before_payment`
 *   - `woocommerce_review_order_after_payment`
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;
?>

<?php // WC checkout.js replaces this complete fragment after update_order_review. ?>
<div class="woocommerce-checkout-review-order-table dg-review-order">
<?php /* ── Cart line items (image + name + qty + price) ────────────── */ ?>
<?php do_action( 'woocommerce_review_order_before_cart_contents' ); ?>

<?php
// Check if Buy Now mode is active.
$dg_has_buy_now = false;
foreach ( WC()->cart->get_cart() as $dg_check_item ) {
	if ( ! empty( $dg_check_item['dg_is_buy_now'] ) ) {
		$dg_has_buy_now = true;
		break;
	}
}

// Check if "checkout with selected" mode is active. The single source
// of truth is `WC()->session['dg_checkout_selection']`; every
// downstream filter in `inc/woocommerce/cart-selection.php` reads from
// the same session value via `dg_is_cart_item_selected()`. We mirror
// that here in the template as a defensive guard so the Order Summary
// is correct even if a third-party plugin short-circuits the
// `woocommerce_cart_item_visible` filter chain.
$dg_has_selection = false;
if ( function_exists( 'dg_has_active_selection' ) ) {
	$dg_has_selection = dg_has_active_selection();
} elseif ( WC()->session ) {
	$fallback_selection = WC()->session->get( 'dg_checkout_selection' );
	$dg_has_selection   = is_array( $fallback_selection ) && ! empty( $fallback_selection );
}
?>

<?php foreach ( WC()->cart->get_cart() as $cart_item_key => $cart_item ) :
	$_product = apply_filters( 'woocommerce_cart_item_product', $cart_item['data'], $cart_item, $cart_item_key );
	if ( $_product && ! $_product->exists() || $cart_item['quantity'] <= 0 || ! apply_filters( 'woocommerce_cart_item_visible', true, $cart_item, $cart_item_key ) ) {
		continue;
	}
	
	// CRITICAL: Skip non-Buy-Now items when Buy Now mode is active.
	if ( $dg_has_buy_now && empty( $cart_item['dg_is_buy_now'] ) ) {
		continue;
	}
	
	// CRITICAL: Skip non-selected items when "checkout with selected"
	// mode is active. Mirrors the Buy Now guard so the Order Summary
	// matches the totals even if a third-party filter adds visible
	// items back into the cart before the template loop runs.
	if ( $dg_has_selection ) {
		$dg_item_is_selected = function_exists( 'dg_is_cart_item_selected' )
			? dg_is_cart_item_selected( $cart_item_key )
			: in_array( $cart_item_key, (array) WC()->session->get( 'dg_checkout_selection' ), true );
		if ( ! $dg_item_is_selected ) {
			continue;
		}
	}
	
	$product_name  = apply_filters( 'woocommerce_cart_item_name', $_product->get_name(), $cart_item, $cart_item_key );
	$thumbnail     = apply_filters( 'woocommerce_cart_item_thumbnail', $_product->get_image( array( 64, 80 ) ), $cart_item, $cart_item_key );
	$product_price = apply_filters( 'woocommerce_cart_item_price', WC()->cart->get_product_price( $_product ), $cart_item, $cart_item_key );
	$line_subtotal = apply_filters( 'woocommerce_cart_item_subtotal', WC()->cart->get_product_subtotal( $_product, $cart_item['quantity'] ), $cart_item, $cart_item_key );
	// Variation attributes + filtered meta (e.g. "Size: 50ml" via dg_display_cart_item_size()).
	$item_data     = wc_get_formatted_cart_item_data( $cart_item );
	?>
	<div class="dg-review-line dg-review__item">
		<?php if ( $thumbnail ) : ?>
			<div class="dg-review__thumbnail">
				<?php echo $thumbnail; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped — $_product->get_image() returns safe markup. ?>
			</div>
		<?php endif; ?>

		<div class="dg-review__content">
			<p class="dg-review__name"><?php echo esc_html( wp_strip_all_tags( $product_name ) ); ?></p>
			<?php if ( $item_data ) : ?>
				<div class="dg-review-line__meta dg-review__meta">
					<?php echo wp_kses_post( $item_data ); ?>
				</div>
			<?php endif; ?>
			<p class="dg-review__quantity">
				<?php
				printf(
					esc_html( _nx( '%d item', '%d items', (int) $cart_item['quantity'], 'checkout order summary', 'dragon-glow' ) ),
					(int) $cart_item['quantity']
				);
				?>
			</p>
			<p class="dg-review__amount"><?php echo wp_kses_post( $line_subtotal ); ?></p>
		</div>
	</div>
<?php endforeach; ?>

<?php do_action( 'woocommerce_review_order_after_cart_contents' ); ?>

<?php /* ── Totals (Subtotal / Shipping / Tax / Order Total) ────── */ ?>
<div class="dg-review-totals dg-review__totals">
	<div class="dg-review__subtotal">
		<span><?php esc_html_e( 'Subtotal', 'dragon-glow' ); ?>:</span>
		<span><?php wc_cart_totals_subtotal_html(); ?></span>
	</div>

	<div class="dg-review-shipping dg-review__discount">
		<span><?php esc_html_e( 'Shipping', 'dragon-glow' ); ?>:</span>
		<span class="dg-review__saving">
			<?php
			if ( dg_cart_has_shipping_quote() ) {
				$shipping = (float) WC()->cart->get_shipping_total();
				if ( WC()->cart->display_prices_including_tax() ) {
					$shipping += (float) WC()->cart->get_shipping_tax();
				}
				echo wp_kses_post( wc_price( $shipping ) );
			} else {
				esc_html_e( 'Enter your address to calculate shipping', 'dragon-glow' );
			}
			?>
		</span>
	</div>

	<?php foreach ( WC()->cart->get_fees() as $fee ) : ?>
	<div class="dg-review__tax">
		<span><?php echo esc_html( $fee->name ); ?></span>
		<span><?php wc_cart_totals_fee_html( $fee ); ?></span>
	</div>
	<?php endforeach; ?>

	<?php if ( wc_tax_enabled() && ! WC()->cart->display_prices_including_tax() ) : ?>
		<?php if ( 'itemized' === get_option( 'woocommerce_tax_total_display' ) ) : ?>
			<?php foreach ( WC()->cart->get_tax_totals() as $tax ) : ?>
	<div class="dg-review-tax dg-review__fee">
		<span><?php echo esc_html( rtrim( $tax->label, ': ' ) ); ?>:</span>
		<span><?php echo wp_kses_post( $tax->formatted_amount ); ?></span>
	</div>
			<?php endforeach; ?>
		<?php else : ?>
	<div class="dg-review-tax dg-review__line">
		<span><?php echo esc_html( rtrim( WC()->countries->tax_or_vat(), ': ' ) ); ?>:</span>
		<span><?php wc_cart_totals_taxes_total_html(); ?></span>
	</div>
		<?php endif; ?>
	<?php endif; ?>

	<?php foreach ( WC()->cart->get_coupons() as $coupon ) : ?>
	<div class="dg-review__shipping">
		<span><?php wc_cart_totals_coupon_label( $coupon ); ?></span>
		<span><?php wc_cart_totals_coupon_html( $coupon ); ?></span>
	</div>
	<?php endforeach; ?>

	<?php // Buy Now has an isolated cart; WC's coupon endpoint targets the regular cart. ?>
	<?php if ( wc_coupons_enabled() && ! apply_filters( 'dg_buy_now_checkout_token', '' ) ) : ?>
		<div class="dg-basket__coupon">
			<label class="dg-basket__label" for="dg-coupon-code"><?php esc_html_e( 'Promo Code', 'dragon-glow' ); ?>:</label>
			<div class="dg-basket__fields">
				<input type="text" id="dg-coupon-code" class="dg-promo-input" placeholder="GLOW20" autocomplete="off" aria-describedby="dg-coupon-notice" />
				<button type="button" class="dg-promo-apply-btn">
					<svg class="dg-promo-apply-btn__icon" aria-hidden="true" focusable="false" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
						<path d="M6 18 18 6" />
						<circle cx="7" cy="7" r="2" />
						<circle cx="17" cy="17" r="2" />
					</svg>
					<span><?php esc_html_e( 'Apply', 'dragon-glow' ); ?></span>
				</button>
			</div>
			<div id="dg-coupon-notice" role="status"></div>
		</div>
	<?php endif; ?>

	<?php do_action( 'woocommerce_review_order_before_order_total' ); ?>

	<div class="dg-review__total">
		<span><?php esc_html_e( 'Order Total', 'dragon-glow' ); ?>:</span>
		<?php // Checkout isolation hooks already exclude unselected items before WC calculates taxes and totals. ?>
		<span><?php wc_cart_totals_order_total_html(); ?></span>
	</div>

	<?php do_action( 'woocommerce_review_order_after_order_total' ); ?>
</div>

</div>

<?php
/*
 * Payment methods are intentionally not rendered here — they live in
 * `dg_render_wc_checkout()` outside this template so they appear AFTER
 * the totals instead of being collapsed inside the review-order block.
 */
?>