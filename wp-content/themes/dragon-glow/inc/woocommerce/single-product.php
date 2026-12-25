<?php
/**
 * Dragon Glow — WooCommerce: Single Product
 *
 * Single product page customizations: product-thumbnail column count and the
 * number/columns of related products.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/** Supply the summary even when WooCommerce omits identical variation prices. */
function dg_size_variation_price( array $data, WC_Product $parent, WC_Product_Variation $variation ): array {
	if ( ! isset( $data['attributes']['attribute_pa_size'] ) || ! $data['variation_is_visible'] ) {
		return $data;
	}

	if ( empty( $data['price_html'] ) ) {
		$data['dg_price_html'] = wp_kses_post( $variation->get_price_html() );
	}
	$data['dg_discount'] = dg_product_gallery_discount( $variation );
	return $data;
}
add_filter( 'woocommerce_available_variation', 'dg_size_variation_price', 10, 3 );

/** Calculate the gallery discount from the same tax-adjusted amounts as WC_Product::get_price_html(). */
function dg_product_gallery_discount( WC_Product $product ): string {
	if ( ! $product->is_on_sale() || '' === $product->get_regular_price() || '' === $product->get_price() ) {
		return '';
	}

	// Round both prices to the shopper's currency precision before comparing them.
	$decimals = wc_get_price_decimals();
	$regular  = round( wc_get_price_to_display( $product, array( 'price' => $product->get_regular_price() ) ), $decimals );
	$current  = round( wc_get_price_to_display( $product ), $decimals );
	if ( $regular <= 0 || $current < 0 || $current >= $regular ) {
		return '';
	}

	$discount = round( ( $regular - $current ) / $regular * 100, 2 );
	return $discount > 0 ? number_format( $discount, 2, 'de' === dg_language() ? ',' : '.', '' ) : '';
}

/**
 * Set product thumbnails columns.
 *
 * @return int
 */
function dg_product_thumbnails_columns(): int {
    return 4;
}
add_filter( 'woocommerce_product_thumbnails_columns', 'dg_product_thumbnails_columns' );

/**
 * Change number of related products.
 *
 * @param array $args Related products query args.
 * @return array
 */
function dg_related_products_args( array $args ): array {
    $args['posts_per_page'] = 4;
    $args['columns']        = 4;
    return $args;
}
add_filter( 'woocommerce_output_related_products_args', 'dg_related_products_args' );

/**
 * Enable AJAX add to cart on single product pages.
 * Prevents page reload when adding products to cart.
 *
 * @return bool
 */
function dg_enable_ajax_add_to_cart(): bool {
	return true;
}
add_filter( 'woocommerce_product_add_to_cart_url', '__return_false' );
add_filter( 'woocommerce_loop_add_to_cart_link', function( $html ) {
	return str_replace( 'ajax_add_to_cart', 'ajax_add_to_cart ajax-enabled', $html );
} );

/**
 * Add "Buy Now" button after "Add to Cart" button.
 * Uses woocommerce_after_add_to_cart_button hook to inject the button
 * directly into the form.cart, creating a horizontal button row.
 *
 * @return void
 */
function dg_add_buy_now_button(): void {
	global $product;
	
	if ( ! $product ) {
		return;
	}
	?>
	<button type="button" 
	        class="dg-buy-now-btn" 
	        data-buy-now
	        data-product-id="<?php echo esc_attr( $product->get_id() ); ?>"
	        data-product-slug="<?php echo esc_attr( $product->get_slug() ); ?>"
	        aria-label="<?php esc_attr_e( 'Buy now', 'dragon-glow' ); ?>">
		<span class="material-symbols-outlined dg-buy-now-icon" aria-hidden="true">shopping_cart_checkout</span>
		<span class="dg-buy-now-label"><?php esc_html_e( 'Buy Now', 'dragon-glow' ); ?></span>
	</button>
	<?php
}
add_action( 'woocommerce_after_add_to_cart_button', 'dg_add_buy_now_button' );
