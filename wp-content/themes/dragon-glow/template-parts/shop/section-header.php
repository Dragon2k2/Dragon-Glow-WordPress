<?php
/**
 * Dragon Glow — Shop Section Header
 * "The Curated Glow" heading + filter dropdown trigger row
 * Matches Stitch design: shop-page1 / shop-page2
 *
 * The filter trigger on the right is wrapped in a `relative` container that
 * also hosts the floating filter dropdown panel (rendered via the
 * filter-sidebar template part).
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$section_title = get_theme_mod( 'dg_shop_section_title', __( 'The Curated Glow', 'dragon-glow' ) );
$section_text  = get_theme_mod(
	'dg_shop_section_text',
	__( "A deliberate selection of our most transformative formulas, designed to synchronize with your skin's natural circadian rhythm.", 'dragon-glow' )
);
?>
<div class="reveal-on-scroll active dg-catalog-head__header" id="dg-curated-header">
	<div class="dg-catalog-head__copy">
		<h2 class="dg-shop-section__heading dg-catalog-head__title">
			<?php echo esc_html( $section_title ); ?>
		</h2>
		<p class="dg-shop-section__copy dg-catalog-head__intro">
			<?php echo esc_html( $section_text ); ?>
		</p>
	</div>

	<!-- Filter dropdown trigger (Material style) -->
	<div class="dg-catalog-head__tools">
		<button type="button"
				id="dg-shop-filter-trigger"
				class="dg-filter-trigger dg-catalog-head__trigger"
				aria-haspopup="dialog"
				aria-expanded="false"
				aria-controls="dg-filter-dropdown">
			<span class="dg-filter-trigger-text filter-transition dg-catalog-head__label">
				<?php esc_html_e( 'Filter by Skin Concern', 'dragon-glow' ); ?>
			</span>
			<span class="dg-filter-trigger-icon material-symbols-outlined dg-catalog-head__icon">
				expand_more
			</span>
		</button>

		<!-- Dropdown panel: filter content -->
		<div id="dg-filter-dropdown"
			 class="dg-filter-dropdown custom-scrollbar"
			 role="dialog"
			 aria-modal="false"
			 aria-label="<?php esc_attr_e( 'Filter products', 'dragon-glow' ); ?>">
			<?php get_template_part( 'template-parts/shop/filter-sidebar' ); ?>
		</div>
	</div>
</div>
