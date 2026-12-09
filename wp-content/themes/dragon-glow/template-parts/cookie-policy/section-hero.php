<?php
/**
 * Template part — Cookie Policy / Hero
 *
 * Header block: title, last updated date, effective date, and introduction.
 * Data is provided by dg_cookie_policy_hero_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$hero = dg_cookie_policy_hero_data();
$search_empty = dg_cookie_policy_search_empty_data();
?>
<header class="dg-cookie-header" data-sr>
	<h1 class="dg-cookie-title"><?php echo esc_html( $hero['title'] ); ?></h1>
	<div class="dg-cookie-meta">
		<span><?php
			printf(
				/* translators: %s: last updated date */
				esc_html__( 'Last updated: %s', 'dragon-glow' ),
				esc_html( $hero['last_updated'] )
			);
		?></span>
		<span class="dg-cookie-meta-sep">&bull;</span>
		<span><?php
			printf(
				/* translators: %s: effective date */
				esc_html__( 'Effective date: %s', 'dragon-glow' ),
				esc_html( $hero['effective_date'] )
			);
		?></span>
	</div>
	<p class="dg-cookie-intro"><?php echo esc_html( $hero['intro'] ); ?></p>
	<section class="dg-cookie-search dg-search-field-area" aria-label="<?php esc_attr_e( 'Search the cookie policy', 'dragon-glow' ); ?>"
		data-dg-doc-search
		data-input="dg-cookie-search"
		data-status="dg-cookie-search-status"
		data-empty="dg-cookie-search-empty"
		data-result-one="<?php esc_attr_e( '1 section found', 'dragon-glow' ); ?>"
		data-result-many="<?php /* translators: %s: number of matching sections. */ esc_attr_e( '%s sections found', 'dragon-glow' ); ?>"
		data-result-empty="<?php esc_attr_e( '0 results', 'dragon-glow' ); ?>">
		<?php
		dg_render_search_field(
			array(
				'id'          => 'dg-cookie-search',
				'placeholder' => __( 'Search cookie policy sections', 'dragon-glow' ),
				'aria_label'  => __( 'Search the cookie policy', 'dragon-glow' ),
				'echo'        => true,
			)
		);

		dg_render_search_empty(
			array(
				'id'             => 'dg-cookie-search-empty',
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
