<?php
/**
 * Dragon Glow — Help Center: Search
 * Rounded search surface with filtering handled by assets/js/help-center.js.
 *
 * The bar is the shared `.dg-search-field` component; the wrapper keeps the
 * page's own look (width + responsive gutter) and its Motion reveal group.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$search = dg_hc_data()['search'];
?>
<section
	class="dg-hc-search dg-search-field-area"
	aria-label="<?php esc_attr_e( 'Search the help center', 'dragon-glow' ); ?>"
	data-sr-group
>
	<?php
	dg_render_search_field(
		array(
			'id'          => 'dg-hc-search',
			'placeholder' => $search['placeholder'],
			'aria_label'  => $search['aria_label'],
			'attributes'  => array( 'data-sr' => true ),
			'echo'        => true,
		)
	);
	?>
</section>
