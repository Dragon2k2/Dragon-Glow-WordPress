<?php
/**
 * Provision the launch coupon once. WooCommerce owns its lifecycle thereafter.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/**
 * Run only on the admin dashboard, never during checkout or AJAX requests.
 */
function dg_install_glow20_coupon() {
	$option = 'dg_glow20_installed';
	if ( ! class_exists( 'WC_Coupon' ) || ! current_user_can( 'publish_shop_coupons' ) || get_option( $option ) ) {
		return;
	}

	// Claim the installation before writing so concurrent visits cannot create duplicates.
	if ( ! add_option( $option, 1, '', false ) ) {
		return;
	}

	try {
		// Respect existing campaigns, including drafts and trashed coupons.
		$existing = get_posts(
			array(
				'post_type'      => 'shop_coupon',
				'post_status'    => array_values( get_post_stati() ),
				'title'          => 'glow20',
				'fields'         => 'ids',
				'posts_per_page' => 1,
			)
		);
		if ( $existing ) {
			return;
		}

		$coupon = new WC_Coupon();
		$coupon->set_code( 'GLOW20' );
		$coupon->set_discount_type( 'percent' );
		$coupon->set_amount( 10 );
		$coupon->set_status( 'publish' );
		if ( ! $coupon->save() ) {
			throw new RuntimeException( 'Could not save GLOW20.' );
		}
	} catch ( Exception $error ) {
		delete_option( $option );
		wc_get_logger()->error( $error->getMessage(), array( 'source' => 'dragon-glow-coupons' ) );
	}
}
add_action( 'load-index.php', 'dg_install_glow20_coupon' );
