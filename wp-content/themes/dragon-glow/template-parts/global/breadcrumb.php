<?php
/**
 * Dragon Glow — Breadcrumb
 * Simple breadcrumb navigation
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$wc = dg_is_woocommerce_active();
?>
<nav class="dg-trail" aria-label="Breadcrumb">
    <a href="<?php echo esc_url( home_url( '/' ) ); ?>"
       class="dg-trail__home-link"
       aria-label="<?php esc_attr_e( 'Home', 'dragon-glow' ); ?>">
        <span class="material-symbols-outlined dg-trail__home">home</span>
    </a>

    <?php if ( is_home() && ! is_front_page() ) : ?>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php single_post_title(); ?></span>

    <?php elseif ( is_front_page() ) : ?>
        <!-- Don't show breadcrumb on front page -->

    <?php elseif ( $wc && is_shop() ) : ?>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php esc_html_e( 'Shop', 'dragon-glow' ); ?></span>

    <?php elseif ( $wc && is_product_category() ) : ?>
        <span class="dg-trail__divider">/</span>
        <a href="<?php echo esc_url( get_permalink( wc_get_page_id( 'shop' ) ) ); ?>" class="dg-trail__link">
            <?php esc_html_e( 'Shop', 'dragon-glow' ); ?>
        </a>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php single_cat_title(); ?></span>

    <?php elseif ( $wc && is_product() ) : ?>
        <span class="dg-trail__divider">/</span>
        <a href="<?php echo esc_url( get_permalink( wc_get_page_id( 'shop' ) ) ); ?>" class="dg-trail__link">
            <?php esc_html_e( 'Shop', 'dragon-glow' ); ?>
        </a>
        <span class="dg-trail__divider">/</span>
        <?php
        $primary_category = dg_get_product_primary_category( get_the_ID() );
        if ( $primary_category ) :
        ?>
            <a href="<?php echo esc_url( get_term_link( $primary_category ) ); ?>" class="dg-trail__link">
                <?php echo esc_html( $primary_category->name ); ?>
            </a>
            <span class="dg-trail__divider">/</span>
        <?php endif; ?>
        <span class="dg-trail__current"><?php the_title(); ?></span>

    <?php elseif ( is_page() ) : ?>
        <?php
        global $post;
        if ( $post->post_parent ) :
            $ancestors = get_post_ancestors( $post->ID );
            $ancestors = array_reverse( $ancestors );
            foreach ( $ancestors as $ancestor ) :
        ?>
                <span class="dg-trail__divider">/</span>
                <a href="<?php echo esc_url( get_permalink( $ancestor ) ); ?>" class="dg-trail__link">
                    <?php echo esc_html( get_the_title( $ancestor ) ); ?>
                </a>
        <?php
            endforeach;
        endif;
        ?>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php the_title(); ?></span>

    <?php elseif ( $wc && is_cart() ) : ?>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php esc_html_e( 'Your Bag', 'dragon-glow' ); ?></span>

    <?php elseif ( $wc && is_checkout() ) : ?>
        <span class="dg-trail__divider">/</span>
        <a href="<?php echo esc_url( wc_get_cart_url() ); ?>" class="dg-trail__link">
            <?php esc_html_e( 'Your Bag', 'dragon-glow' ); ?>
        </a>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php esc_html_e( 'Checkout', 'dragon-glow' ); ?></span>

    <?php elseif ( $wc && is_account_page() ) : ?>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php esc_html_e( 'My Account', 'dragon-glow' ); ?></span>

    <?php elseif ( is_single() ) : ?>
        <span class="dg-trail__divider">/</span>
        <a href="<?php echo esc_url( get_permalink( get_option( 'page_for_posts' ) ) ); ?>" class="dg-trail__link">
            <?php esc_html_e( 'Journal', 'dragon-glow' ); ?>
        </a>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php the_title(); ?></span>

    <?php elseif ( is_category() || is_tag() || is_date() || is_author() ) : ?>
        <span class="dg-trail__divider">/</span>
        <?php the_archive_title( '<span class="dg-trail__current">', '</span>' ); ?>

    <?php elseif ( is_search() ) : ?>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current">
            <?php
            printf(
                esc_html__( 'Search: %s', 'dragon-glow' ),
                '<span class="dg-trail__note">' . get_search_query() . '</span>'
            );
            ?>
        </span>

    <?php elseif ( is_404() ) : ?>
        <span class="dg-trail__divider">/</span>
        <span class="dg-trail__current"><?php esc_html_e( 'Page Not Found', 'dragon-glow' ); ?></span>

    <?php endif; ?>
</nav>
