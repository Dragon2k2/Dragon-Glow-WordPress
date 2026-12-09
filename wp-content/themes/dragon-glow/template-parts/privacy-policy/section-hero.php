<?php
/**
 * Template part — Privacy Policy / Hero
 *
 * Header block: title, last updated + effective date, intro. Data lấy từ
 * dg_privacy_policy_hero_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$hero = dg_privacy_policy_hero_data();
?>
<header class="dg-privacy-header" data-sr>
	<h1 class="dg-privacy-title"><?php echo esc_html( $hero['title'] ); ?></h1>
	<div class="dg-privacy-meta">
		<span><?php
			printf(
				/* translators: %s: last updated date */
				esc_html__( 'Last updated: %s', 'dragon-glow' ),
				esc_html( $hero['last_updated'] )
			);
		?></span>
		<span class="dg-privacy-meta-sep">•</span>
		<span><?php
			printf(
				/* translators: %s: effective date */
				esc_html__( 'Effective date: %s', 'dragon-glow' ),
				esc_html( $hero['effective_date'] )
			);
		?></span>
	</div>
	<p class="dg-privacy-intro"><?php echo esc_html( $hero['intro'] ); ?></p>
	<section class="dg-privacy-search dg-search-field-area" aria-label="<?php esc_attr_e( 'Search the privacy policy', 'dragon-glow' ); ?>"
		data-result-one="<?php esc_attr_e( '1 section found', 'dragon-glow' ); ?>"
		data-result-many="<?php /* translators: %s: number of matching sections. */ esc_attr_e( '%s sections found', 'dragon-glow' ); ?>"
		data-result-empty="<?php esc_attr_e( '0 results', 'dragon-glow' ); ?>">
		<?php
		dg_render_search_field(
			array(
				'id'          => 'dg-privacy-search',
				'placeholder' => __( 'Search privacy policy sections', 'dragon-glow' ),
				'aria_label'  => __( 'Search the privacy policy', 'dragon-glow' ),
				'echo'        => true,
			)
		);
		?>
		<div class="dg-privacy-empty" id="dg-privacy-search-empty" hidden>
			<span class="material-symbols-outlined dg-privacy-empty-icon" aria-hidden="true">search_off</span>
			<p class="dg-privacy-empty-title"><?php esc_html_e( 'Nothing here, yet', 'dragon-glow' ); ?></p>
			<p class="dg-privacy-empty-text"><?php esc_html_e( 'No section matches those words. Try another search or contact our team.', 'dragon-glow' ); ?></p>
			<a class="dg-privacy-empty-link" href="<?php echo esc_url( home_url( '/contact/' ) ); ?>"><?php esc_html_e( 'Reach the concierge', 'dragon-glow' ); ?></a>
		</div>
	</section>
</header>
