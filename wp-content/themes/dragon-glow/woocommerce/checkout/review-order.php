<?php
/**
 * Review order table — Dragon Glow override.
 *
 * Order-summary card for the WC checkout page: flex layout per cart line
 * (image + name + qty + price), explicit Shipping / Tax / Estimated Total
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
	<div class="dg-review-line flex gap-4 mb-4 pb-4 border-b border-outline-variant/20 last:border-b-0 last:mb-0 last:pb-0">
		<?php if ( $thumbnail ) : ?>
			<div class="w-16 h-20 rounded-xl overflow-hidden bg-surface-container flex-shrink-0">
				<?php echo $thumbnail; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped — $_product->get_image() returns safe markup. ?>
			</div>
		<?php endif; ?>

		<div class="flex-1 min-w-0">
			<p class="font-bold text-on-surface truncate"><?php echo esc_html( wp_strip_all_tags( $product_name ) ); ?></p>
			<?php if ( $item_data ) : ?>
				<div class="dg-review-line__meta mt-1 text-sm text-on-surface-variant">
					<?php echo wp_kses_post( $item_data ); ?>
				</div>
			<?php endif; ?>
			<p class="text-sm text-on-surface-variant">
				<?php
				printf(
					esc_html( _nx( '%d item', '%d items', (int) $cart_item['quantity'], 'checkout order summary', 'dragon-glow' ) ),
					(int) $cart_item['quantity']
				);
				?>
			</p>
		</div>

		<div class="text-right flex-shrink-0">
			<p class="font-bold text-primary"><?php echo wp_kses_post( $line_subtotal ); ?></p>
		</div>
	</div>
<?php endforeach; ?>

<?php do_action( 'woocommerce_review_order_after_cart_contents' ); ?>

<?php /* ── Totals (Subtotal / Shipping / Tax / Estimated Total) ────── */ ?>
<div class="dg-review-totals mt-6 pt-4 border-t border-outline-variant/20 space-y-3">
	<div class="flex justify-between text-on-surface-variant">
		<span><?php esc_html_e( 'Subtotal', 'dragon-glow' ); ?></span>
		<span><?php wc_cart_totals_subtotal_html(); ?></span>
	</div>

	<div class="flex justify-between text-on-surface-variant dg-review-shipping">
		<span><?php esc_html_e( 'Shipping', 'dragon-glow' ); ?></span>
		<span class="text-primary font-medium">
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

	<?php foreach ( WC()->cart->get_coupons() as $coupon ) : ?>
	<div class="flex justify-between text-on-surface-variant">
		<span><?php wc_cart_totals_coupon_label( $coupon ); ?></span>
		<span><?php wc_cart_totals_coupon_html( $coupon ); ?></span>
	</div>
	<?php endforeach; ?>

	<?php foreach ( WC()->cart->get_fees() as $fee ) : ?>
	<div class="flex justify-between text-on-surface-variant">
		<span><?php echo esc_html( $fee->name ); ?></span>
		<span><?php wc_cart_totals_fee_html( $fee ); ?></span>
	</div>
	<?php endforeach; ?>

	<?php if ( wc_tax_enabled() && ! WC()->cart->display_prices_including_tax() ) : ?>
		<?php if ( 'itemized' === get_option( 'woocommerce_tax_total_display' ) ) : ?>
			<?php foreach ( WC()->cart->get_tax_totals() as $tax ) : ?>
	<div class="flex justify-between text-sm text-on-surface-variant dg-review-tax">
		<span><?php echo esc_html( $tax->label ); ?></span>
		<span><?php echo wp_kses_post( $tax->formatted_amount ); ?></span>
	</div>
			<?php endforeach; ?>
		<?php else : ?>
	<div class="flex justify-between text-sm text-on-surface-variant dg-review-tax">
		<span><?php echo esc_html( WC()->countries->tax_or_vat() ); ?></span>
		<span><?php wc_cart_totals_taxes_total_html(); ?></span>
	</div>
		<?php endif; ?>
	<?php endif; ?>

	<?php do_action( 'woocommerce_review_order_before_order_total' ); ?>

	<div class="flex justify-between font-bold text-lg text-primary pt-3 border-t border-outline-variant/20">
		<span><?php esc_html_e( 'Estimated Total', 'dragon-glow' ); ?></span>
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