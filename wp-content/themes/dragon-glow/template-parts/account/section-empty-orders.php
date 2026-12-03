<?php
/**
 * Shared empty-orders state for the account dashboard and orders list.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;
?>
<div class="dg-account-empty">
	<span class="material-symbols-outlined dg-account-empty__icon" aria-hidden="true">shopping_bag</span>
	<p class="dg-account-empty__title"><?php esc_html_e( 'No orders yet', 'dragon-glow' ); ?></p>
	<p class="dg-account-empty__text">
		<?php esc_html_e( 'Your future ritual kits will appear here once you place an order.', 'dragon-glow' ); ?>
	</p>
	<a href="<?php echo esc_url( $args['shop_url'] ); ?>" class="dg-btn dg-btn--primary dg-account-empty__shop"
		data-dg-loading-link
		data-dg-loading-label="<?php echo esc_attr__( 'Loading…', 'dragon-glow' ); ?>">
		<span class="material-symbols-outlined dg-loading-icon--pending" data-dg-loading-icon aria-hidden="true">progress_activity</span>
		<span data-dg-loading-text><?php esc_html_e( 'Discover the collection', 'dragon-glow' ); ?></span>
	</a>
</div>
