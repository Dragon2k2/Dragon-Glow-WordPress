<?php
/**
 * Dragon Glow — Brand Story Section
 * Philosophy + features + brand image
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$brand_image = get_theme_file_uri( 'assets/images/home/brand-image.webp' );
?>
<section class="dg-brand-story__section">
    <div class="dg-brand-story__inner">

        <!-- Brand Image -->
        <div class="reveal dg-brand-story__media">
            <div class="animate-float dg-brand-story__halo"></div>
            <div class="dg-brand-story__frame">
                <img class="dg-brand-story__image"
                     src="<?php echo esc_url( $brand_image ); ?>"
                     alt="<?php esc_attr_e( 'Dragon Glow Philosophy', 'dragon-glow' ); ?>"
                     loading="lazy" />
            </div>
            <div class="animate-float dg-home-story__orb--delayed dg-brand-story__glow"></div>
        </div>

        <!-- Content -->
        <div class="reveal">
            <span class="dg-home-story__eyebrow dg-brand-story__eyebrow"><?php esc_html_e( 'Our Philosophy', 'dragon-glow' ); ?></span>
            <h2 class="dg-brand-story__title"><?php esc_html_e( 'Why Dragon Glow', 'dragon-glow' ); ?></h2>

            <div class="dg-brand-story__features">
                <!-- Feature 1 -->
                <div class="dg-brand-story__feature">
                    <div class="dg-home-story__icon dg-brand-story__badge">
                        <span class="dg-home-story__icon-glyph material-symbols-outlined dg-brand-story__icon">science</span>
                    </div>
                    <div>
                        <h4 class="dg-brand-story__heading"><?php esc_html_e( 'Scientific Efficacy', 'dragon-glow' ); ?></h4>
                        <p class="dg-brand-story__description"><?php esc_html_e( 'We merge rare botanicals with clinically-proven actives to ensure your results are as powerful as they are beautiful.', 'dragon-glow' ); ?></p>
                    </div>
                </div>

                <!-- Feature 2 -->
                <div class="dg-brand-story__feature">
                    <div class="dg-home-story__icon dg-brand-story__badge">
                        <span class="dg-home-story__icon-glyph material-symbols-outlined dg-brand-story__icon">psychology_alt</span>
                    </div>
                    <div>
                        <h4 class="dg-brand-story__heading"><?php esc_html_e( 'Ritualistic Care', 'dragon-glow' ); ?></h4>
                        <p class="dg-brand-story__description"><?php esc_html_e( "Skincare isn't a chore; it's a sacred ritual of self-love and presence in an ever-accelerating world.", 'dragon-glow' ); ?></p>
                    </div>
                </div>

                <!-- Feature 3 -->
                <div class="dg-brand-story__feature">
                    <div class="dg-home-story__icon dg-brand-story__badge">
                        <span class="dg-home-story__icon-glyph material-symbols-outlined dg-brand-story__icon">self_improvement</span>
                    </div>
                    <div>
                        <h4 class="dg-brand-story__heading"><?php esc_html_e( 'Clean Conscience', 'dragon-glow' ); ?></h4>
                        <p class="dg-brand-story__description"><?php esc_html_e( 'Sustainability and ethics are at our core 100% vegan, cruelty-free, and packaged in recycled glass.', 'dragon-glow' ); ?></p>
                    </div>
                </div>
            </div>
        </div>
    </div>
</section>
