<?php
/**
 * Dragon Glow — Shop Hero Banner
 * Immersive narrative hero for the shop page
 * Matches Stitch design: shop-page1 / shop-page2
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

// ACF / Customizer support (optional). Falls back to defaults.
$hero_image     = get_theme_mod( 'dg_shop_hero_image', get_template_directory_uri() . '/assets/images/shop/hero-default.jpg' );
$hero_eyebrow   = get_theme_mod( 'dg_shop_hero_eyebrow', __( 'Editorial Edition', 'dragon-glow' ) );
$hero_title_a   = get_theme_mod( 'dg_shop_hero_title_a', __( 'The Art of', 'dragon-glow' ) );
$hero_title_b   = get_theme_mod( 'dg_shop_hero_title_b', __( 'Luminous', 'dragon-glow' ) );
$hero_title_c   = get_theme_mod( 'dg_shop_hero_title_c', __( 'Being', 'dragon-glow' ) );
$hero_text      = get_theme_mod(
	'dg_shop_hero_text',
	__( 'Experience the definitive collection of clinical radiance. Where ancient dragon fruit enzymes meet contemporary molecular science for an unparalleled glow.', 'dragon-glow' )
);
$hero_btn1_text = get_theme_mod( 'dg_shop_hero_btn1_text', __( 'Shop The Series', 'dragon-glow' ) );
$hero_btn1_url  = get_theme_mod( 'dg_shop_hero_btn1_url', '#products' );
$hero_btn2_text = get_theme_mod( 'dg_shop_hero_btn2_text', __( 'Explore Philosophy', 'dragon-glow' ) );
$hero_btn2_url  = get_theme_mod( 'dg_shop_hero_btn2_url', home_url( '/our-story/' ) );
?>
<header class="dg-shop-intro__section" id="dg-shop-hero">
	<div class="dg-shop-intro__media">
		<?php if ( $hero_image ) : ?>
			<img alt="<?php esc_attr_e( 'Dragon Glow — Editorial Collection', 'dragon-glow' ); ?>"
				 class="dg-shop-intro__image"
				 id="dg-shop-hero-img"
				 src="<?php echo esc_url( $hero_image ); ?>" />
		<?php endif; ?>
		<div class="dg-shop-intro__shade"></div>
	</div>
	<div class="dg-shop-hero__content dg-shop-intro__content">
		<div class="dg-shop-hero__copy reveal-on-scroll active dg-shop-intro__copy">
			<span class="dg-shop-section__label dg-shop-intro__eyebrow">
				<?php echo esc_html( $hero_eyebrow ); ?>
			</span>
			<h1 class="dg-shop-intro__heading">
				<?php echo esc_html( $hero_title_a ); ?><br/>
				<i class="dg-shop-intro__accent"><?php echo esc_html( $hero_title_b ); ?></i> <?php echo esc_html( $hero_title_c ); ?>
			</h1>
			<p class="dg-shop-section__intro dg-shop-intro__text">
				<?php echo esc_html( $hero_text ); ?>
			</p>
			<div class="dg-shop-intro__actions">
				<a class="btn-luxury btn-luxury--filled dg-shop-intro__primary"
				   href="<?php echo esc_url( $hero_btn1_url ); ?>">
					<?php echo esc_html( $hero_btn1_text ); ?>
				</a>
				<a class="dg-shop-hero__story-cta btn-luxury dg-shop-intro__story"
				   href="<?php echo esc_url( $hero_btn2_url ); ?>"
				   data-dg-loading-link
				   data-dg-loading-label="<?php echo esc_attr__( 'Loading…', 'dragon-glow' ); ?>">
					<span class="material-symbols-outlined dg-loading-icon--pending dg-shop-intro__arrow" data-dg-loading-icon aria-hidden="true">progress_activity</span>
					<span data-dg-loading-text><?php echo esc_html( $hero_btn2_text ); ?></span>
				</a>
			</div>
		</div>
	</div>
</header>
