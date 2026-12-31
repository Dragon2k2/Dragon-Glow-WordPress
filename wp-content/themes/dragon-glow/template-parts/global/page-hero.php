<?php
/**
 * Dragon Glow — Page Hero Partial
 * Reusable hero block for interior pages.
 *
 * @package Dragon_Glow
 *
 * Usage:
 *   set_query_var( 'dg_hero_title',    __( 'Your Title',    'dragon-glow' ) );
 *   set_query_var( 'dg_hero_subtitle', __( 'Your subtitle.', 'dragon-glow' ) );
 *   get_template_part( 'template-parts/global/page-hero' );
 */

defined( 'ABSPATH' ) || exit;

$hero_title    = (string) get_query_var( 'dg_hero_title', '' );
$hero_subtitle = (string) get_query_var( 'dg_hero_subtitle', '' );
?>
<section class="page-hero-section dg-page-hero__container">
    <?php if ( $hero_title ) : ?>
        <h1 class="text-glow dg-page-hero__title">
            <?php echo esc_html( $hero_title ); ?>
        </h1>
    <?php endif; ?>
    <?php if ( $hero_subtitle ) : ?>
        <p class="dg-page-hero__copy">
            <?php echo esc_html( $hero_subtitle ); ?>
        </p>
    <?php endif; ?>
</section>
