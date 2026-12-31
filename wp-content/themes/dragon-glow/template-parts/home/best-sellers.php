<?php
/**
 * Dragon Glow — Best Sellers Carousel
 * WooCommerce query: featured products, horizontal scroll + prev/next arrows
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

// Only run if WooCommerce is active
if ( ! dg_is_woocommerce_active() ) {
    return;
}

$args = array(
    'post_type'      => 'product',
    'posts_per_page' => 8,
    'meta_query'     => array(
        array(
            'key'   => '_featured',
            'value' => 'yes',
        ),
    ),
    'orderby'        => 'date',
    'order'          => 'DESC',
);

$products = new WP_Query( $args );

if ( ! $products->have_posts() ) {
    // Fallback: get latest products
    $args = array(
        'post_type'      => 'product',
        'posts_per_page' => 8,
        'orderby'        => 'date',
        'order'          => 'DESC',
    );
    $products = new WP_Query( $args );
}

if ( ! $products->have_posts() ) {
    return;
}

// Product data from original HTML (for fallback display)
$fallback_products = array(
    array(
        'name'        => 'Nectarine Glow Serum',
        'desc'        => 'Illuminating Vitamin C + Peptides',
        'price'       => '$64',
        'rating'      => 5,
        'reviews'     => 124,
        'badge'       => 'Best Seller',
        'badge_class' => 'dg-sellers__badge--new',
        'image'       => get_theme_file_uri( 'assets/images/nectarine-glow-serum.jpg' ),
    ),
    array(
        'name'        => 'Cloud Whipped Cream',
        'desc'        => 'Ceramide Barrier Repair Ritual',
        'price'       => '$58',
        'rating'      => 4.5,
        'reviews'     => 98,
        'badge'       => '',
        'badge_class' => '',
        'image'       => get_theme_file_uri( 'assets/images/cloud-whipped-cream.jpg' ),
    ),
    array(
        'name'        => 'Midnight Dew Mask',
        'desc'        => 'Lavender & Squalane Infusion',
        'price'       => '$48',
        'rating'      => 5,
        'reviews'     => 215,
        'badge'       => 'New Ritual',
        'badge_class' => 'dg-sellers__badge--sale',
        'image'       => get_theme_file_uri( 'assets/images/new-ritual-product.jpg' ),
    ),
    array(
        'name'        => 'Petal Silk Cleanser',
        'desc'        => 'Rose & Camellia Oil Melter',
        'price'       => '$38',
        'rating'      => 4,
        'reviews'     => 86,
        'badge'       => '',
        'badge_class' => '',
        'image'       => get_theme_file_uri( 'assets/images/product-04.jpg' ),
    ),
);
?>
<section class="dg-sellers__section">
    <!-- Floating organic shape background -->
    <div class="dg-sellers__glow"></div>

    <div class="dg-sellers__content">
        <div class="reveal dg-sellers__header">
            <div class="dg-sellers__intro">
                <h2 class="dg-sellers__title">
                    <?php esc_html_e( 'Glow Favorites', 'dragon-glow' ); ?>
                </h2>
                <p class="dg-sellers__lead">
                    <?php esc_html_e( "Our community's most-loved essentials for a radiant daily ritual.", 'dragon-glow' ); ?>
                </p>
            </div>
            <div class="dg-sellers__controls">
                <button type="button" class="dg-carousel-nav-btn" id="dg-prev-btn" data-dg-carousel-nav="prev" aria-label="<?php esc_attr_e( 'Previous', 'dragon-glow' ); ?>">
                    <span class="material-symbols-outlined">chevron_left</span>
                </button>
                <button type="button" class="dg-carousel-nav-btn" id="dg-next-btn" data-dg-carousel-nav="next" aria-label="<?php esc_attr_e( 'Next', 'dragon-glow' ); ?>">
                    <span class="material-symbols-outlined">chevron_right</span>
                </button>
            </div>
        </div>

        <div class="custom-scrollbar dg-sellers__slider" id="dg-carousel">
            <?php
            $delay = 0;
            $has_products = $products->have_posts();

            if ( $has_products ) :
                while ( $products->have_posts() ) :
                    $products->the_post();
                    global $product;

                    $img      = get_the_post_thumbnail_url( null, 'dg-product-card' ) ?: wc_placeholder_img_src();
                    $price    = $product->get_price_html();
                    $stars    = $product->get_average_rating();
                    $count    = $product->get_review_count();
                    
                    // Fallback: nếu chưa có review, dùng mock rating đa dạng (4.0-5.0)
                    if ( $stars == 0 && $count == 0 ) {
                        $stars = dg_get_mock_rating( $product->get_id() );
                    }
                    
                    $is_sale  = $product->is_on_sale();
                    $is_new   = $product->is_featured();

                    // Full short description: no word limit, no CSS clamp, so no ellipsis on any viewport.
                    $desc = trim( wp_strip_all_tags( (string) $product->get_short_description() ) );
            ?>
            <article <?php wc_product_class( 'glass-card reveal dg-home-reveal--staggered dg-sellers__card', $product ); ?>
                     style="--dg-reveal-delay: <?php echo esc_attr( $delay ); ?>ms">

                <div class="dg-sellers__frame">
                    <a href="<?php the_permalink(); ?>">
                        <img src="<?php echo esc_url( $img ); ?>"
                             alt="<?php echo esc_attr( get_the_title() ); ?>"
                             class="dg-sellers__image"
                             loading="lazy" />
                    </a>

                    <?php if ( $is_new ) : ?>
                        <span class="dg-sellers__sale">
                            <?php esc_html_e( 'New Ritual', 'dragon-glow' ); ?>
                        </span>
                    <?php elseif ( $is_sale ) : ?>
                        <span class="dg-sellers__new">
                            <?php esc_html_e( 'Sale', 'dragon-glow' ); ?>
                        </span>
                    <?php endif; ?>

                    <?php
                    // SSR-aware "already in cart" state — see the note in
                    // template-parts/shop/product-card.php. Rendering it here
                    // removes one full AJAX round-trip (~2s on this host)
                    // from the page-load path.
                    $dg_bs_ids  = dg_get_cart_identifiers();
                    $dg_bs_cart = array_map( 'intval', (array) ( $dg_bs_ids['product_ids'] ?? array() ) );
                    ?>
                    <button class="dg-quick-add dg-sellers__add"
                            data-product-id="<?php echo esc_attr( $product->get_id() ); ?>"
                            data-original-label="<?php esc_attr_e( 'Add to cart', 'dragon-glow' ); ?>"
                            data-in-cart="<?php echo in_array( (int) $product->get_id(), $dg_bs_cart, true ) ? '1' : '0'; ?>"
                            aria-label="<?php esc_attr_e( 'Add to cart', 'dragon-glow' ); ?>">
                        <span class="material-symbols-outlined">shopping_bag</span>
                        <span class="dg-quick-add__label dg-visually-hidden dg-sellers__accessible"><?php esc_html_e( 'Add to cart', 'dragon-glow' ); ?></span>
                    </button>
                </div>

                <div class="dg-sellers__body">
                    <div class="dg-sellers__meta">
                        <h4 class="dg-sellers__name">
                            <a href="<?php the_permalink(); ?>" class="dg-sellers__link">
                                <?php the_title(); ?>
                            </a>
                        </h4>
                        <span class="dg-sellers__price"><?php echo wp_kses_post( $price ); ?></span>
                    </div>

                    <?php if ( '' !== $desc ) : ?>
                    <p class="dg-sellers__description">
                        <?php echo esc_html( $desc ); ?>
                    </p>
                    <?php endif; ?>

                    <?php dg_star_rating( (float) $stars, $count ); ?>
                </div>
            </article>
            <?php
                    $delay += 100;
                endwhile;
                wp_reset_postdata();
            else :
                // Use fallback products if no WooCommerce products
                foreach ( $fallback_products as $index => $fp ) :
            ?>
            <article class="glass-card reveal dg-home-reveal--staggered dg-sellers__card" style="--dg-reveal-delay: <?php echo esc_attr( $index * 100 ); ?>ms;">
                <div class="dg-sellers__frame">
                    <img src="<?php echo esc_url( $fp['image'] ); ?>"
                         alt="<?php echo esc_attr( $fp['name'] ); ?>"
                         class="dg-sellers__image"
                         loading="lazy" />

                    <?php if ( ! empty( $fp['badge'] ) ) : ?>
                    <span class="<?php echo esc_attr( $fp['badge_class'] ); ?> dg-sellers__badge">
                        <?php echo esc_html( $fp['badge'] ); ?>
                    </span>
                    <?php endif; ?>

                    <button class="dg-quick-add dg-sellers__add"
                            data-original-label="<?php esc_attr_e( 'Add to cart', 'dragon-glow' ); ?>"
                            aria-label="<?php esc_attr_e( 'Add to cart', 'dragon-glow' ); ?>">
                        <span class="material-symbols-outlined">shopping_bag</span>
                        <span class="dg-quick-add__label dg-visually-hidden dg-sellers__accessible"><?php esc_attr_e( 'Add to cart', 'dragon-glow' ); ?></span>
                    </button>
                </div>

                <div class="dg-sellers__body">
                    <div class="dg-sellers__meta">
                        <h4 class="dg-sellers__name"><?php echo esc_html( $fp['name'] ); ?></h4>
                        <span class="dg-sellers__sample-price"><?php echo esc_html( dg_currency_display_text( $fp['price'] ) ); ?></span>
                    </div>

                    <p class="dg-sellers__description"><?php echo esc_html( $fp['desc'] ); ?></p>

                    <?php dg_star_rating( (float) $fp['rating'], (int) $fp['reviews'] ); ?>
                </div>
            </article>
            <?php
                endforeach;
            endif;
            ?>
        </div>

        <div class="reveal dg-sellers__pager">
            <button type="button" class="dg-carousel-nav-btn" data-dg-carousel-nav="prev" aria-label="<?php esc_attr_e( 'Previous', 'dragon-glow' ); ?>">
                <span class="material-symbols-outlined">chevron_left</span>
            </button>
            <button type="button" class="dg-carousel-nav-btn" data-dg-carousel-nav="next" aria-label="<?php esc_attr_e( 'Next', 'dragon-glow' ); ?>">
                <span class="material-symbols-outlined">chevron_right</span>
            </button>
        </div>

        <!-- View All Link -->
        <?php $shop_url = dg_is_woocommerce_active() ? (string) get_permalink( wc_get_page_id( 'shop' ) ) : '#'; ?>
        <div class="reveal dg-sellers__actions">
            <a href="<?php echo esc_url( $shop_url ); ?>" class="btn-ghost dg-home-favorites__view-all">
                <?php esc_html_e( 'View All Products', 'dragon-glow' ); ?>
                <span class="material-symbols-outlined dg-sellers__arrow">arrow_forward</span>
            </a>
        </div>
    </div>
</section>
