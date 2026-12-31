<?php
/**
 * Cart subtotal, shipping and fees shared by the page and AJAX.
 *
 * @package Dragon_Glow
 */
defined( 'ABSPATH' ) || exit;
?>
<div class="dg-totals__row">
    <span><?php esc_html_e( 'Subtotal', 'dragon-glow' ); ?>:</span>
    <span class="dg-totals__amount" id="dg-cart-subtotal" data-qty-pricing="<?php echo esc_attr( wp_json_encode( dg_cart_quantity_pricing() ) ); ?>"><?php echo wp_kses_post( wc_price( $args['subtotal'] ?? WC()->cart->get_displayed_subtotal() ) ); ?></span>
</div>
<?php if ( wc_tax_enabled() ) : ?>
<div class="dg-cart-tax dg-totals__row">
    <span><?php esc_html_e( 'Tax', 'dragon-glow' ); ?>:<?php if ( WC()->cart->display_prices_including_tax() ) : ?> <small><?php echo esc_html( WC()->countries->inc_tax_or_vat() ); ?></small><?php endif; ?></span>
    <span class="dg-cart-summary__estimate" id="dg-cart-tax"><?php esc_html_e( 'Calculated at next step', 'dragon-glow' ); ?></span>
</div>
<?php endif; ?>
<div class="dg-totals__shipping">
    <span class="dg-totals__label"><?php esc_html_e( 'Shipping', 'dragon-glow' ); ?>:</span>
    <span class="dg-cart-summary__estimate" id="dg-cart-shipping"><?php esc_html_e( 'Calculated at next step', 'dragon-glow' ); ?></span>
</div>
<p class="dg-totals__hint">(<?php esc_html_e( 'Free Shipping on orders $75+', 'dragon-glow' ); ?>)</p>
<?php foreach ( WC()->cart->get_fees() as $fee ) : ?>
<div class="dg-totals__row">
    <span class="dg-totals__label"><?php echo esc_html( $fee->name ); ?></span>
    <span><?php wc_cart_totals_fee_html( $fee ); ?></span>
</div>
<?php endforeach; ?>
