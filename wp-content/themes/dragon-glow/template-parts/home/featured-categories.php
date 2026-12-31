<?php
/**
 * Dragon Glow — Featured Categories
 * 6 category cards with hover effects
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

// Define categories with images from original HTML
// Note: category links are wrapped in is_wp_error() — safe even if terms don't exist yet
$categories = array(
    array(
        'name'        => __( 'Cleansers', 'dragon-glow' ),
        'tag'         => __( 'Gentle', 'dragon-glow' ),
        'image'       => get_theme_file_uri( 'assets/images/home/category-cleansers.jpg' ),
        'link'        => dg_is_woocommerce_active() ? dg_get_category_link( 'cleansers' ) : '#',
    ),
    array(
        'name'        => __( 'Serums', 'dragon-glow' ),
        'tag'         => __( 'Potent', 'dragon-glow' ),
        'image'       => get_theme_file_uri( 'assets/images/home/category-serums.webp' ),
        'link'        => dg_is_woocommerce_active() ? dg_get_category_link( 'serums' ) : '#',
    ),
    array(
        'name'        => __( 'Moisturizers', 'dragon-glow' ),
        'tag'         => __( 'Hydrate', 'dragon-glow' ),
        'image'       => get_theme_file_uri( 'assets/images/home/category-moisturizers.webp' ),
        'link'        => dg_is_woocommerce_active() ? dg_get_category_link( 'moisturizers' ) : '#',
    ),
    array(
        'name'        => __( 'Blush', 'dragon-glow' ),
        'tag'         => __( 'Glow', 'dragon-glow' ),
        'image'       => get_theme_file_uri( 'assets/images/home/category-blush.webp' ),
        'link'        => dg_is_woocommerce_active() ? dg_get_category_link( 'blush' ) : '#',
    ),
    array(
        'name'        => __( 'Sun Care', 'dragon-glow' ),
        'tag'         => __( 'Protect', 'dragon-glow' ),
        'image'       => get_theme_file_uri( 'assets/images/home/category-sun-care.webp' ),
        'link'        => dg_is_woocommerce_active() ? dg_get_category_link( 'sun-care' ) : '#',
    ),
    array(
        'name'        => __( 'Lip Color', 'dragon-glow' ),
        'tag'         => __( 'Nourish', 'dragon-glow' ),
        'image'       => get_theme_file_uri( 'assets/images/home/category-lip-color.webp' ),
        'link'        => dg_is_woocommerce_active() ? dg_get_category_link( 'lip-color' ) : '#',
    ),
);
?>
<section class="dg-categories__section">
    <div class="reveal dg-categories__intro">
        <h2 class="dg-categories__title"><?php esc_html_e( 'Curated Rituals', 'dragon-glow' ); ?></h2>
        <p class="dg-categories__description"><?php esc_html_e( "Explore our collection of targeted treatments designed to bring out your skin's natural luminescence.", 'dragon-glow' ); ?></p>
    </div>

    <div class="dg-categories__grid">
        <?php foreach ( $categories as $index => $cat ) : ?>
        <div class="reveal dg-home-reveal--staggered dg-categories__item" style="--dg-reveal-delay: <?php echo esc_attr( ( $index % 3 ) * 100 ); ?>ms;">
            <a href="<?php echo esc_url( $cat['link'] ); ?>">
                <img class="dg-categories__image"
                     src="<?php echo esc_url( $cat['image'] ); ?>"
                     alt="<?php echo esc_attr( $cat['name'] ); ?>"
                     loading="lazy" />
                <div class="dg-categories__caption">
                    <span class="dg-categories__label"><?php echo esc_html( $cat['tag'] ); ?></span>
                    <h3 class="dg-categories__name"><?php echo esc_html( $cat['name'] ); ?></h3>
                </div>
            </a>
        </div>
        <?php endforeach; ?>
    </div>
</section>
