<?php
/**
 * Template part — Accessibility Statement / Hero
 *
 * Hero ngắn: eyebrow + H1 + intro (không kèm "Last updated").
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$hero = dg_accessibility_hero_data();
$search_empty = dg_accessibility_search_empty_data();
?>
<header class="dg-accessibility-header" data-sr>
	<p class="dg-accessibility-eyebrow"><?php echo esc_html( $hero['eyebrow'] ); ?></p>
	<h1 class="dg-accessibility-title"><?php echo esc_html( $hero['title'] ); ?></h1>
	<p class="dg-accessibility-intro"><?php echo esc_html( $hero['intro'] ); ?></p>
	<section class="dg-accessibility-search dg-search-field-area" aria-label="<?php esc_attr_e( 'Search the accessibility statement', 'dragon-glow' ); ?>"
		data-dg-doc-search
		data-input="dg-a11y-search"
		data-status="dg-a11y-search-status"
		data-empty="dg-a11y-search-empty"
		data-result-one="<?php esc_attr_e( '1 section found', 'dragon-glow' ); ?>"
		data-result-many="<?php /* translators: %s: number of matching sections. */ esc_attr_e( '%s sections found', 'dragon-glow' ); ?>"
		data-result-empty="<?php esc_attr_e( '0 results', 'dragon-glow' ); ?>">
		<?php
		dg_render_search_field(
			array(
				'id'          => 'dg-a11y-search',
				'placeholder' => __( 'Search accessibility sections', 'dragon-glow' ),
				'aria_label'  => __( 'Search the accessibility statement', 'dragon-glow' ),
				'echo'        => true,
			)
		);

		dg_render_search_empty(
			array(
				'id'             => 'dg-a11y-search-empty',
				'text'           => $search_empty['text'],
				'action_label'   => $search_empty['action_label'],
				'action_url'     => $search_empty['action_url'],
				'action_new_tab' => true,
				'echo'           => true,
			)
		);
		?>
	</section>
</header>