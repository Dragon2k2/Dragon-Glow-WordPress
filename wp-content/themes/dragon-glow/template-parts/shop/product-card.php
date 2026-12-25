<?php
/**
 * Dragon Glow — Shop Product Card (Magazine Staggered)
 * Used in the 3-column "Curated Glow" grid
 * Matches Stitch design: shop-page1 / shop-page2
 *
 * @package Dragon_Glow
 */

defined('ABSPATH') || exit;

$product_id = get_the_ID();
$_product = dg_is_woocommerce_active() ? wc_get_product($product_id) : null;
if (!$_product) {
	return;
}

$product_slug = $_product->get_slug();

$product_name = $_product->get_name();
$product_price = dg_shop_card_price_html( $_product );
$product_link = get_permalink($product_id);
$image_id = $_product->get_image_id();
$image_url = $image_id ? wp_get_attachment_image_url($image_id, 'large') : wc_placeholder_img_src('large');

// Tags as feature pills (BRIGHTEN • HYDRATE • FIRM)
$tag_pills = '';
$tag_terms = get_the_terms($product_id, 'product_tag');
if (!empty($tag_terms) && !is_wp_error($tag_terms)) {
	$names = array();
	foreach ($tag_terms as $t) {
		// Normalize: split on ';' (some imports store as single tag name)
		$parts = array_map('trim', explode(';', $t->name));
		foreach ($parts as $p) {
			if ($p !== '') {
				$names[] = dg_translate_german( strtoupper( $p ) );
			}
		}
	}
	$tag_pills = implode(' • ', array_slice($names, 0, 3));
}

// Badges
$is_new = $_product->is_featured();
$is_on_sale = $_product->is_on_sale();
$badge_label = '';
$is_dark = false;

if ($is_on_sale) {
	$badge_label = __('Sale', 'dragon-glow');
	$is_dark = true;
} elseif ($is_new) {
	$badge_label = __('New', 'dragon-glow');
} else {
	// Pull first product_cat as a "feature" badge (e.g. Bestseller, Detox, SPF 50...)
	$cat_terms = get_the_terms($product_id, 'product_cat');
	if (!empty($cat_terms) && !is_wp_error($cat_terms)) {
		$badge_label = dg_translate_german( strtoupper( $cat_terms[0]->name ) );
	}
}
$delay_ms = (int) get_query_var('dg_product_delay', 0);
$delay_style = $delay_ms > 0 ? sprintf('transition-delay: %dms;', $delay_ms) : '';
?>
<div class="stagger-item group product-card-hover reveal-on-scroll active dg-product-card"
	style="<?php echo esc_attr($delay_style); ?>">
	<a href="<?php echo esc_url($product_link); ?>" aria-label="<?php echo esc_attr($product_name); ?>"
		class="dg-product-stretched-link">
	</a>
	<div class="relative aspect-[3/4] overflow-hidden bg-surface-container-low mb-6 dg-product-image">
		<img alt="<?php echo esc_attr($product_name); ?>" class="w-full h-full object-cover dg-product-img"
			src="<?php echo esc_url($image_url); ?>" />

		<?php if ($badge_label): ?>
			<div class="absolute top-4 left-4">
				<span class="<?php echo $is_dark ? 'dg-badge-right' : 'dg-badge-left'; ?>">
					<?php echo esc_html($badge_label); ?>
				</span>
			</div>
		<?php endif; ?>

		<?php
		// Heart toggle — universal wishlist action used across shop, related
		// products, and single product page. Backing JS lives in
		// assets/js/lib/wishlist-toggle.js (delegated click handler — auto
		// skips when `data-dg-wl-remove` is present so the wishlist page can
		// intercept its own remove flow).
		// SSR-aware: if the product is already saved, render `is-active` so
		// the heart stays "filled" before any JS runs (no FOUC).
		// Guest users still see the button — clicking redirects them to login
		// via the AJAX handler's `data.redirect` field.
		$dg_wl_active = dg_is_product_in_wishlist( $product_id );
		?>
		<button type="button"
				class="dg-wishlist-toggle absolute top-4 right-4 z-20<?php echo $dg_wl_active ? ' is-active' : ''; ?>"
				data-product-id="<?php echo esc_attr( (string) $product_id ); ?>"
				aria-label="<?php echo esc_attr( $dg_wl_active ? __( 'Remove from wishlist', 'dragon-glow' ) : __( 'Add to wishlist', 'dragon-glow' ) ); ?>"
				aria-pressed="<?php echo $dg_wl_active ? 'true' : 'false'; ?>">
			<span class="material-symbols-outlined" aria-hidden="true">favorite</span>
		</button>

		<?php
		// SSR-aware "already in cart" state.
		//
		// The client used to fetch the cart identifiers over AJAX on load,
		// which cost one full round-trip (~2s on this host) before the
		// buttons could show the correct "Added" state. Rendering it
		// server-side removes that delay entirely and avoids the visual
		// jump from "Add to Cart" to "Added".
		//
		// `dg_get_cart_identifiers()` reads the same cart the AJAX endpoint
		// reads, so the two can never drift.
		$dg_cart_ids = dg_get_cart_identifiers();
		$dg_in_cart  = in_array( (int) $product_id, array_map( 'intval', (array) ( $dg_cart_ids['product_ids'] ?? array() ) ), true );
		$dg_qa_label = $dg_in_cart
			? __( 'Added', 'dragon-glow' )
			: __( 'Add to Cart', 'dragon-glow' );
		?>
		<button class="dg-add-to-cart dg-quick-add inline-flex items-center justify-center gap-2<?php echo $dg_in_cart ? ' dg-quick-add--added' : ''; ?>"
			data-product-id="<?php echo esc_attr($product_id); ?>"
			data-product-slug="<?php echo esc_attr($product_slug); ?>"
			data-original-label="<?php esc_attr_e('Add to Cart', 'dragon-glow'); ?>"
			data-in-cart="<?php echo $dg_in_cart ? '1' : '0'; ?>"
			type="button">
		<span class="material-symbols-outlined" style="font-size:16px;line-height:1;"><?php echo $dg_in_cart ? 'check' : 'shopping_bag'; ?></span>
		<span class="dg-quick-add__label"><?php echo esc_html($dg_qa_label); ?></span>
		</button>
	</div>
	<a href="<?php echo esc_url($product_link); ?>" class="text-center px-2 dg-product-info-link">
		<?php
		// Display product rating with mock fallback (4.0-5.0)
		$rating = $_product->get_average_rating();
		$count  = $_product->get_review_count();
		
		// Fallback: nếu chưa có review, dùng mock rating đa dạng (4.0-5.0)
		if ( $rating == 0 && $count == 0 ) {
			$rating = dg_get_mock_rating( $product_id );
		}
		
		dg_star_rating( (float) $rating, $count, 'dg-stars-card' );
		?>
		<h3 class="dg-product-name">
			<?php echo esc_html($product_name); ?>
		</h3>
		<div class="dg-product-divider" aria-hidden="true"></div>
		<?php if ($tag_pills): ?>
			<p class="dg-product-tags"><?php echo esc_html($tag_pills); ?></p>
		<?php endif; ?>
		<p class="dg-product-price"><?php echo wp_kses_post($product_price); ?></p>
	</a>
</div>