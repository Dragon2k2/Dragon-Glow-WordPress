<?php
/**
 * Dragon Glow — 404 Page
 * Custom 404 error page
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>

<main class="dg-not-found" id="main-content">
    <div class="dg-not-found__content">
        <!-- Decorative blob -->
        <div class="dg-not-found__glow"></div>

        <!-- Icon -->
        <div class="dg-not-found__emblem">
            <div class="dg-not-found__pulse"></div>
            <div class="dg-not-found__frame">
                <span class="material-symbols-outlined dg-not-found__icon">search_off</span>
            </div>
        </div>

        <!-- Content -->
        <span class="dg-not-found__badge">
            <?php esc_html_e( '404 Error', 'dragon-glow' ); ?>
        </span>

        <h1 class="dg-not-found__title">
            <?php esc_html_e( 'Page Not Found', 'dragon-glow' ); ?>
        </h1>

        <p class="dg-not-found__message">
            <?php esc_html_e( "Oops! The page you're looking for seems to have wandered off. Let's get you back on track.", 'dragon-glow' ); ?>
        </p>

        <!-- Actions -->
        <div class="dg-not-found__actions">
            <a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="btn-primary">
                <span class="material-symbols-outlined dg-not-found__home-icon">home</span>
                <?php esc_html_e( 'Back to Home', 'dragon-glow' ); ?>
            </a>
            <?php $shop_url = dg_is_woocommerce_active() ? get_permalink( wc_get_page_id( 'shop' ) ) : '#'; ?>
            <a href="<?php echo esc_url( $shop_url ); ?>" class="btn-ghost">
                <?php esc_html_e( 'Browse Products', 'dragon-glow' ); ?>
            </a>
        </div>
    </div>
</main>

<?php get_footer(); ?>
