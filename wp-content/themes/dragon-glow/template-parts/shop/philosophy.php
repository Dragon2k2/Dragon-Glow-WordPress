<?php
/**
 * Dragon Glow — Ingredient Philosophy Section
 * "Harnessing the Dragon Fruit" / "The Alchemy of Eternal Glow"
 * Matches Stitch design: shop-page1 / shop-page2
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$eyebrow   = get_theme_mod( 'dg_shop_philosophy_eyebrow', __( 'The Essence', 'dragon-glow' ) );
$title     = get_theme_mod( 'dg_shop_philosophy_title', __( 'Harnessing the Dragon Fruit', 'dragon-glow' ) );
$paragraph = get_theme_mod(
	'dg_shop_philosophy_text',
	__( 'Our signature Hylocereus enzyme complex is cold-pressed to preserve its vital nutrients. This "Luminous Bio-C" promotes cellular turnover without irritation, providing the foundation for a clinical-grade glow.', 'dragon-glow' )
);
$bullets   = array(
	get_theme_mod( 'dg_shop_philosophy_bullet1', __( 'Responsibly Sourced Micro-Farms', 'dragon-glow' ) ),
	get_theme_mod( 'dg_shop_philosophy_bullet2', __( 'Cold-Distilled Molecular Integrity', 'dragon-glow' ) ),
	get_theme_mod( 'dg_shop_philosophy_bullet3', __( 'Dermatologist-Approved Efficacy', 'dragon-glow' ) ),
);
$cta_text  = get_theme_mod( 'dg_shop_philosophy_cta', __( 'The Dragon Glow Story', 'dragon-glow' ) );
$cta_url   = get_theme_mod( 'dg_shop_philosophy_cta_url', home_url( '/our-story/' ) );

$image_main = get_theme_mod( 'dg_shop_philosophy_image_main', get_template_directory_uri() . '/assets/images/shop/philosophy-main.jpg' );
$image_card = get_theme_mod( 'dg_shop_philosophy_image_card', get_template_directory_uri() . '/assets/images/shop/philosophy-card.webp' );
?>
<section class="dg-philosophy__section" id="dg-shop-philosophy">
	<div class="dg-philosophy__inner">
		<div class="dg-shop-philosophy__grid dg-philosophy__grid">

			<div class="reveal-on-scroll active">
				<span class="dg-shop-section__label dg-philosophy__label">
					<?php echo esc_html( $eyebrow ); ?>
				</span>
				<h2 class="dg-shop-section__heading dg-philosophy__title">
					<?php echo esc_html( $title ); ?>
				</h2>
				<p class="dg-shop-section__copy dg-philosophy__copy">
					<?php echo esc_html( $paragraph ); ?>
				</p>
				<ul class="dg-philosophy__list">
					<?php foreach ( $bullets as $bullet ) : ?>
						<?php if ( $bullet ) : ?>
						<li class="dg-philosophy__item">
							<span class="dg-philosophy__marker"></span>
							<span class="dg-shop-section__feature dg-philosophy__text">
								<?php echo esc_html( $bullet ); ?>
							</span>
						</li>
						<?php endif; ?>
					<?php endforeach; ?>
				</ul>
				<a class="dg-shop-philosophy__cta" href="<?php echo esc_url( $cta_url ); ?>">
					<?php echo esc_html( $cta_text ); ?>
					<svg class="dg-shop-philosophy__arrow" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
						<path d="M2 12h19m-7-7 7 7-7 7" />
					</svg>
				</a>
			</div>

			<div class="reveal-on-scroll active dg-shop-section--delayed dg-philosophy__media">
				<div class="dg-shop-philosophy__frame luxury-shadow dg-philosophy__frame">
					<?php if ( $image_main ) : ?>
						<img alt="<?php esc_attr_e( 'Dragon Fruit — The Essence of Glow', 'dragon-glow' ); ?>"
							 class="dg-philosophy__image"
							 src="<?php echo esc_url( $image_main ); ?>" />
					<?php endif; ?>
				</div>
				<?php if ( $image_card ) : ?>
					<div class="dg-shop-philosophy__card luxury-shadow dg-philosophy__card">
						<img alt="<?php esc_attr_e( 'Clinical Laboratory — Dragon Glow', 'dragon-glow' ); ?>"
							 class="dg-philosophy__inset"
							 src="<?php echo esc_url( $image_card ); ?>" />
					</div>
				<?php endif; ?>
			</div>

		</div>
	</div>
</section>
