<?php
/**
 * Shared document hero for Privacy Policy, Terms of Service, and Cookie Policy.
 *
 * Renders the title / "Last updated" + "Effective date" metadata / intro /
 * live-search block with the caller's class prefix, so every page keeps its
 * existing BEM classes and scoped CSS untouched.
 *
 * Expected $args keys:
 *  - prefix:        'dg-privacy' | 'dg-terms' | 'dg-cookie'
 *  - hero:          array{title: string, last_updated: string, effective_date: string, intro: string}
 *  - search_empty:  array{text: string, action_label: string, action_url: string}
 *  - search_label:  translated aria-label for the search section
 *  - search_placeholder: translated input placeholder
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

if ( empty( $args['prefix'] ) || empty( $args['hero'] ) ) {
	return;
}

$prefix       = $args['prefix'];
$hero         = $args['hero'];
$search_empty = $args['search_empty'] ?? array();
$search_label = $args['search_label'] ?? '';
$placeholder  = $args['search_placeholder'] ?? '';
?>
<header class="<?php echo esc_attr( $prefix ); ?>-header" data-sr>
	<h1 class="<?php echo esc_attr( $prefix ); ?>-title"><?php echo esc_html( $hero['title'] ); ?></h1>
	<div class="<?php echo esc_attr( $prefix ); ?>-meta">
		<span><?php
			printf(
				/* translators: %s: last updated date */
				esc_html__( 'Last updated: %s', 'dragon-glow' ),
				esc_html( $hero['last_updated'] )
			);
		?></span>
		<span class="<?php echo esc_attr( $prefix ); ?>-meta-sep">•</span>
		<span><?php
			printf(
				/* translators: %s: effective date */
				esc_html__( 'Effective date: %s', 'dragon-glow' ),
				esc_html( $hero['effective_date'] )
			);
		?></span>
	</div>
	<p class="<?php echo esc_attr( $prefix ); ?>-intro"><?php echo esc_html( $hero['intro'] ); ?></p>
	<section class="<?php echo esc_attr( $prefix ); ?>-search dg-search-field-area" aria-label="<?php echo esc_attr( $search_label ); ?>"
		data-dg-doc-search
		data-input="<?php echo esc_attr( $prefix ); ?>-search"
		data-status="<?php echo esc_attr( $prefix ); ?>-search-status"
		data-empty="<?php echo esc_attr( $prefix ); ?>-search-empty"
		data-result-one="<?php esc_attr_e( '1 section found', 'dragon-glow' ); ?>"
		data-result-many="<?php /* translators: %s: number of matching sections. */ esc_attr_e( '%s sections found', 'dragon-glow' ); ?>"
		data-result-empty="<?php esc_attr_e( '0 results', 'dragon-glow' ); ?>">
		<?php
		dg_render_search_field(
			array(
				'id'          => $prefix . '-search',
				'placeholder' => $placeholder,
				'aria_label'  => $search_label,
				'echo'        => true,
			)
		);

		if ( ! empty( $search_empty ) ) {
			dg_render_search_empty(
				array(
					'id'             => $prefix . '-search-empty',
					'text'           => $search_empty['text'] ?? '',
					'action_label'   => $search_empty['action_label'] ?? '',
					'action_url'     => $search_empty['action_url'] ?? '',
					'action_new_tab' => true,
					'echo'           => true,
				)
			);
		}
		?>
	</section>
</header>
