<?php
/**
 * Cart subtotal, discounts, shipping and fees shared by the page and AJAX.
 *
 * @package Dragon_Glow
 */
defined( 'ABSPATH' ) || exit;
?>
<div class="flex justify-between items-center text-on-surface-variant font-body-md text-sm">
    <span><?php esc_html_e( 'Subtotal', 'dragon-glow' ); ?></span>
    <span class="font-medium text-on-surface" id="dg-cart-subtotal" data-qty-pricing="<?php echo esc_attr( wp_json_encode( dg_cart_quantity_pricing() ) ); ?>"><?php echo wp_kses_post( wc_price( $args['subtotal'] ?? WC()->cart->get_displayed_subtotal() ) ); ?></span>
</div>
<?php if ( wc_tax_enabled() ) : ?>
<div class="flex justify-between items-center text-on-surface-variant font-body-md text-sm dg-cart-tax">
    <span><?php esc_html_e( 'Tax', 'dragon-glow' ); ?><?php if ( WC()->cart->display_prices_including_tax() ) : ?> <small><?php echo esc_html( WC()->countries->inc_tax_or_vat() ); ?></small><?php endif; ?></span>
    <span class="dg-cart-summary__estimate" id="dg-cart-tax"><?php esc_html_e( 'Calculated at next step', 'dragon-glow' ); ?></span>
</div>
<?php endif; ?>
<?php foreach ( WC()->cart->get_coupons() as $coupon ) : ?>
<div class="flex justify-between items-center text-sm">
    <span class="text-on-surface-variant"><?php wc_cart_totals_coupon_label( $coupon ); ?></span>
    <span class="text-primary font-semibold"><?php wc_cart_totals_coupon_html( $coupon ); ?></span>
</div>
<?php endforeach; ?>
<div class="flex justify-between items-center text-sm">
    <span class="text-on-surface-variant"><?php esc_html_e( 'Shipping', 'dragon-glow' ); ?></span>
    <span class="dg-cart-summary__estimate" id="dg-cart-shipping"><?php esc_html_e( 'Calculated at next step', 'dragon-glow' ); ?></span>
</div>
<p class="text-right text-sm font-medium text-primary">(<?php esc_html_e( 'Free Shipping on orders $75+', 'dragon-glow' ); ?>)</p>
<?php foreach ( WC()->cart->get_fees() as $fee ) : ?>
<div class="flex justify-between items-center text-sm">
    <span class="text-on-surface-variant"><?php echo esc_html( $fee->name ); ?></span>
    <span><?php wc_cart_totals_fee_html( $fee ); ?></span>
</div>
<?php endforeach; ?>
