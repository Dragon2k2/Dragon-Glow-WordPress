<?php
/**
 * Dragon Glow — Product Card (Loop)
 * Override: woocommerce/content-product.php
 * Glass card + hover image swap + Quick Add button + star rating
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

global $product;

if ( empty( $product ) || ! $product->is_visible() ) {
    return;
}

// Get images
$img1 = get_the_post_thumbnail_url( null, 'dg-product-card' ) ?: wc_placeholder_img_src();

// Second image: first gallery image
$gallery_ids = $product->get_gallery_image_ids();
$img2 = $gallery_ids ? wp_get_attachment_image_url( $gallery_ids[0], 'dg-product-card' ) : $img1;

// Badge logic
$badge = '';
if ( $product->is_featured() ) {
    $badge = 'new';
} elseif ( $product->get_attribute( 'badge' ) ) {
    $badge = $product->get_attribute( 'badge' );
}
?>
<div <?php wc_product_class( 'product-card-glass dg-listing__card', $product ); ?>>

    <!-- Image Area -->
    <div class="dg-listing__media">

        <!-- Primary image (hides on hover) -->
        <a href="<?php the_permalink(); ?>">
            <img src="<?php echo esc_url( $img1 ); ?>"
                 alt="<?php echo esc_attr( get_the_title() ); ?>"
                 class="dg-listing__image"
                 loading="lazy" />
        </a>

        <!-- Secondary image (shows on hover) -->
        <?php if ( $img2 !== $img1 ) : ?>
        <a href="<?php the_permalink(); ?>">
            <img src="<?php echo esc_url( $img2 ); ?>"
                 alt="<?php echo esc_attr( get_the_title() ) . ' ' . esc_attr__( 'texture', 'dragon-glow' ); ?>"
                 class="dg-listing__placeholder"
                 loading="lazy" />
        </a>
        <?php endif; ?>

        <!-- Badge -->
        <?php if ( $badge ) : ?>
        <div class="dg-listing__badge">
            <span class="badge-<?php echo esc_attr( $badge ); ?>">
                <?php echo esc_html( ucfirst( $badge ) ); ?>
            </span>
        </div>
        <?php endif; ?>

        <!-- Sale Badge -->
        <?php if ( $product->is_on_sale() ) : ?>
        <div class="<?php echo $badge ? 'dg-listing__tag--offset' : 'dg-listing__tag--start'; ?> dg-listing__tag">
            <span class="badge-new">
                <?php
                $percentage = round( ( ( $product->get_regular_price() - $product->get_sale_price() ) / $product->get_regular_price() ) * 100 );
                printf( esc_html__( 'Sale %d%%', 'dragon-glow' ), $percentage );
                ?>
            </span>
        </div>
        <?php endif; ?>

        <!-- Wishlist heart toggle (SSR-aware: is-active if already saved) -->
        <?php if ( is_user_logged_in() ) : ?>
        <button type="button"
                class="dg-wishlist-toggle <?php echo dg_is_product_in_wishlist( $product->get_id() ) ? 'is-active' : ''; ?> dg-listing__wishlist"
                data-product-id="<?php echo esc_attr( (string) $product->get_id() ); ?>"
                aria-label="<?php esc_attr_e( 'Add to wishlist', 'dragon-glow' ); ?>"
                aria-pressed="<?php echo dg_is_product_in_wishlist( $product->get_id() ) ? 'true' : 'false'; ?>">
            <span class="material-symbols-outlined dg-listing__heart">favorite</span>
        </button>
        <?php endif; ?>

        <!-- Quick Add button (hover reveal) -->
        <?php
        $product_type = $product->get_type();
        $button_text  = ( 'simple' === $product_type ) ? __( 'Quick Add', 'dragon-glow' ) : __( 'View Options', 'dragon-glow' );
        ?>
        <button class="wc-add-to-cart-btn dg-listing__add"
                data-product-id="<?php echo esc_attr( $product->get_id() ); ?>"
                data-product-slug="<?php echo esc_attr( $product->get_slug() ); ?>"
                data-product-type="<?php echo esc_attr( $product_type ); ?>">
            <?php echo esc_html( $button_text ); ?>
        </button>
    </div>

    <!-- Info Area -->
    <div class="dg-listing__content">
        <div class="dg-listing__meta">
            <h3 class="dg-listing__name">
                <a href="<?php the_permalink(); ?>" class="dg-listing__link">
                    <?php the_title(); ?>
                </a>
            </h3>
            <span class="dg-listing__price"><?php echo wp_kses_post( $product->get_price_html() ); ?></span>
        </div>

        <p class="dg-listing__copy">
            <?php echo esc_html( wp_trim_words( get_the_excerpt(), 12 ) ); ?>
        </p>

        <div class="dg-listing__footer">
            <?php
            $rating = $product->get_average_rating();
            $count  = $product->get_review_count();
            
            // Fallback: nếu chưa có review, dùng mock rating đa dạng (4.0-5.0)
            if ( $rating == 0 && $count == 0 ) {
                $rating = dg_get_mock_rating( $product->get_id() );
            }
            
            dg_star_rating( (float) $rating, $count );
            ?>
        </div>
    </div>

</div>
