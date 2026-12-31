<?php
/**
 * Dragon Glow — Shop Archive (The Collection)
 * WooCommerce override: woocommerce/archive-product.php
 * Layout: hero + section header + magazine grid + philosophy + rituals
 * Matches template-shop.php (mock) structure.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>

<!-- 1. Immersive hero banner -->
<?php get_template_part( 'template-parts/shop/hero' ); ?>

<!-- 2. Curated Glow section: header + product grid + pagination -->
<section class="dg-catalog__section" id="products">

	<?php get_template_part( 'template-parts/shop/section-header' ); ?>

	<!-- Active filter tags (driven by URL params) -->
	<?php get_template_part( 'template-parts/shop/active-filters' ); ?>

	<?php
		// ── Product loop ──────────────────────────────────────────
		$has_products    = have_posts();
		$found_posts     = (int) $GLOBALS['wp_query']->found_posts;
		$is_filtered_out = ! $has_products && $found_posts > 0;
		$is_empty_db    = ! $has_products && $found_posts === 0;
	?>

	<?php if ( $has_products ) : ?>

		<!-- Magazine staggered grid: 1/2/3 columns -->
		<div class="dg-shop-grid dg-catalog__products" id="dg-product-grid">
			<?php
			$delay = 0;
			while ( have_posts() ) :
				the_post();
				set_query_var( 'dg_product_delay', $delay );
				get_template_part( 'template-parts/shop/product-card' );
				$delay += 100;
			endwhile;
			?>
		</div>

		<?php
		// ── Pagination ──────────────────────────────────────────
		get_template_part( 'template-parts/shop/pagination' );
		?>

	<?php elseif ( $is_filtered_out ) : ?>
		<!-- Filtered out: products exist but nothing matched -->
		<div class="dg-catalog__empty">
			<div class="dg-catalog__emblem">
				<span class="material-symbols-outlined dg-shop-search__icon dg-catalog__search">search_off</span>
			</div>
			<h2 class="dg-catalog__title">
				<?php esc_html_e( 'No products found', 'dragon-glow' ); ?>
			</h2>
			<p class="dg-catalog__description">
				<?php esc_html_e( 'We could not find any products matching your current filters. Try adjusting your selection.', 'dragon-glow' ); ?>
			</p>
			<a class="btn-luxury dg-catalog__action"
			   href="<?php echo esc_url( get_permalink( wc_get_page_id( 'shop' ) ) ); ?>">
				<?php esc_html_e( 'Clear Filters', 'dragon-glow' ); ?>
			</a>
		</div>

	<?php else : ?>
		<!-- Database is empty -->
		<div class="dg-catalog__empty">
			<div class="dg-catalog__emblem">
				<span class="material-symbols-outlined dg-shop-search__icon dg-catalog__search">search</span>
			</div>
			<h2 class="dg-catalog__title">
				<?php esc_html_e( 'No products yet', 'dragon-glow' ); ?>
			</h2>
			<p class="dg-catalog__description">
				<?php esc_html_e( 'Our collection is growing. New rituals arrive every season — check back soon for luminous additions.', 'dragon-glow' ); ?>
			</p>
			<a class="btn-luxury dg-catalog__action"
			   href="<?php echo esc_url( home_url( '/' ) ); ?>">
				<?php esc_html_e( 'Back to Home', 'dragon-glow' ); ?>
			</a>
		</div>
	<?php endif; ?>

</section>

<!-- 3. Mobile filter sheet -->
<div id="dg-mobile-filter-panel" class="dg-catalog__filters is-concealed">
	<div class="dg-catalog__backdrop" id="dg-filter-overlay"></div>
	<div class="dg-catalog__panel">
		<div class="dg-catalog__header">
			<h3 class="dg-catalog__heading"><?php esc_html_e( 'Filters', 'dragon-glow' ); ?></h3>
			<button type="button" id="dg-close-filter" class="dg-catalog__close">
				<span class="material-symbols-outlined">close</span>
			</button>
		</div>
		<?php get_template_part( 'template-parts/shop/filter-sidebar' ); ?>
	</div>
</div>

<!-- 4. Ingredient philosophy section -->
<?php get_template_part( 'template-parts/shop/philosophy' ); ?>

<!-- 5. Brand rituals section (AM / PM) -->
<?php get_template_part( 'template-parts/shop/rituals' ); ?>

<?php
/**
 * Note: All shop JavaScript (hero parallax, reveal on scroll, filter dropdown,
 * mobile sheet, active tags, apply/reset) is now consolidated in assets/js/shop.js
 * which is enqueued via inc/enqueue/scripts.php when is_shop() or is_product_taxonomy().
 * No inline script needed here.
 */
?>

<?php get_footer();
