<?php
/**
 * Template part — Terms of Service / Hero
 *
 * Header block: title, last updated + effective date, intro. Data lấy từ
 * dg_terms_of_service_hero_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$hero = dg_terms_of_service_hero_data();
$search_empty = dg_terms_of_service_search_empty_data();
?>
<header class="dg-terms-header" data-sr>
	<h1 class="dg-terms-title"><?php echo esc_html( $hero['title'] ); ?></h1>
	<div class="dg-terms-meta">
		<span><?php
			printf(
				/* translators: %s: last updated date */
				esc_html__( 'Last updated: %s', 'dragon-glow' ),
				esc_html( $hero['last_updated'] )
			);
		?></span>
		<span class="dg-terms-meta-sep">•</span>
		<span><?php
			printf(
				/* translators: %s: effective date */
				esc_html__( 'Effective date: %s', 'dragon-glow' ),
				esc_html( $hero['effective_date'] )
			);
		?></span>
	</div>
	<p class="dg-terms-intro"><?php echo esc_html( $hero['intro'] ); ?></p>
	<section class="dg-terms-search dg-search-field-area" aria-label="<?php esc_attr_e( 'Search the terms of service', 'dragon-glow' ); ?>"
		data-dg-doc-search
		data-input="dg-terms-search"
		data-status="dg-terms-search-status"
		data-empty="dg-terms-search-empty"
		data-result-one="<?php esc_attr_e( '1 section found', 'dragon-glow' ); ?>"
		data-result-many="<?php /* translators: %s: number of matching sections. */ esc_attr_e( '%s sections found', 'dragon-glow' ); ?>"
		data-result-empty="<?php esc_attr_e( '0 results', 'dragon-glow' ); ?>">
		<?php
		dg_render_search_field(
			array(
				'id'          => 'dg-terms-search',
				'placeholder' => __( 'Search terms sections', 'dragon-glow' ),
				'aria_label'  => __( 'Search the terms of service', 'dragon-glow' ),
				'echo'        => true,
			)
		);

		dg_render_search_empty(
			array(
				'id'             => 'dg-terms-search-empty',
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
