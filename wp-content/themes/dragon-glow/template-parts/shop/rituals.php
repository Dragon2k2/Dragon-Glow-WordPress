<?php
/**
 * Dragon Glow — Brand Rituals Section
 * "A Daily Invocation" — AM / PM ritual cards
 * Matches Stitch design: shop-page1 / shop-page2
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$section_title = get_theme_mod( 'dg_shop_rituals_title', __( 'A Daily Invocation', 'dragon-glow' ) );
$section_text  = get_theme_mod(
	'dg_shop_rituals_text',
	__( 'Beauty is not a task, it is a ritual of self-reverence. Discover our curated sequences for dawn and dusk.', 'dragon-glow' )
);

$am_eyebrow   = get_theme_mod( 'dg_shop_rituals_am_eyebrow', __( 'AM Ritual', 'dragon-glow' ) );
$am_title     = get_theme_mod( 'dg_shop_rituals_am_title', __( 'The Dawn Awakening', 'dragon-glow' ) );
$am_image     = get_theme_mod( 'dg_shop_rituals_am_image', get_template_directory_uri() . '/assets/images/shop/rituals-am.webp' );
$am_url       = get_theme_mod( 'dg_shop_rituals_am_url', home_url( '/shop/?ritual=am' ) );

$pm_eyebrow   = get_theme_mod( 'dg_shop_rituals_pm_eyebrow', __( 'PM Ritual', 'dragon-glow' ) );
$pm_title     = get_theme_mod( 'dg_shop_rituals_pm_title', __( 'The Evening Rebirth', 'dragon-glow' ) );
$pm_image     = get_theme_mod( 'dg_shop_rituals_pm_image', get_template_directory_uri() . '/assets/images/shop/rituals-pm.webp' );
$pm_url       = get_theme_mod( 'dg_shop_rituals_pm_url', home_url( '/shop/?ritual=pm' ) );
?>
<section class="dg-rituals__section" id="dg-shop-rituals">
	<div class="reveal-on-scroll active dg-rituals__header">
		<h2 class="dg-shop-section__heading dg-rituals__title">
			<?php echo esc_html( $section_title ); ?>
		</h2>
		<p class="dg-shop-section__copy dg-rituals__copy">
			<?php echo esc_html( $section_text ); ?>
		</p>
	</div>
	<div class="dg-rituals__grid">

		<a class="product-card-hover reveal-on-scroll active dg-rituals__item" href="<?php echo esc_url( $am_url ); ?>">
			<div class="dg-shop-ritual dg-rituals__frame">
				<?php if ( $am_image ) : ?>
					<img alt="<?php echo esc_attr( $am_title ); ?>"
						 class="dg-rituals__image"
						 src="<?php echo esc_url( $am_image ); ?>" />
				<?php endif; ?>
				<div class="dg-rituals__shade"></div>
				<div class="dg-rituals__caption">
					<span class="dg-shop-section__label dg-rituals__label">
						<?php echo esc_html( $am_eyebrow ); ?>
					</span>
					<h3 class="dg-shop-ritual__title dg-rituals__name">
						<?php echo esc_html( $am_title ); ?>
					</h3>
				</div>
			</div>
		</a>

		<a class="product-card-hover reveal-on-scroll active dg-shop-section--delayed dg-rituals__item"
		   href="<?php echo esc_url( $pm_url ); ?>">
			<div class="dg-shop-ritual dg-rituals__frame">
				<?php if ( $pm_image ) : ?>
					<img alt="<?php echo esc_attr( $pm_title ); ?>"
						 class="dg-rituals__image"
						 src="<?php echo esc_url( $pm_image ); ?>" />
				<?php endif; ?>
				<div class="dg-rituals__shade"></div>
				<div class="dg-rituals__caption">
					<span class="dg-shop-section__label dg-rituals__label">
						<?php echo esc_html( $pm_eyebrow ); ?>
					</span>
					<h3 class="dg-shop-ritual__title dg-rituals__name">
						<?php echo esc_html( $pm_title ); ?>
					</h3>
				</div>
			</div>
		</a>

	</div>
</section>
