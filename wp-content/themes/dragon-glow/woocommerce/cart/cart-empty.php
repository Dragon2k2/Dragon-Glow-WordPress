<?php
/**
 * Dragon Glow — Empty Cart
 * WooCommerce override: woocommerce/cart/cart-empty.php
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/**
 * Empty cart message — no WooCommerce action dependency.
 */
?>

<!-- Atmospheric background -->
<div class="dg-cart-bg" aria-hidden="true">
    <div class="dg-cart-blob-1"></div>
    <div class="dg-cart-blob-2"></div>
</div>

<div class="dg-empty-cart__page">
<div class="dg-empty-cart__content">

    <!-- Illustration -->
    <div class="dg-empty-cart__circle">
        <span class="material-symbols-outlined dg-cart-empty__basket dg-empty-cart__icon">shopping_basket</span>
    </div>

    <h1 class="dg-empty-cart__title">
        <?php esc_html_e( 'Your cart is empty', 'dragon-glow' ); ?>
    </h1>

    <p class="dg-empty-cart__text">
        <?php esc_html_e( 'Looks like you haven\'t added any products to your ritual cart yet. Let\'s change that!', 'dragon-glow' ); ?>
    </p>

    <!-- CTAs -->
    <div class="dg-empty-cart__actions">
        <a href="<?php echo esc_url( apply_filters( 'woocommerce_return_to_shop_redirect', wc_get_page_permalink( 'shop' ) ) ); ?>"
           class="dg-shimmer-btn dg-cart-empty__shop dg-empty-cart__shop" data-dg-loading-link data-dg-loading-label="<?php echo esc_attr__( 'Loading…', 'dragon-glow' ); ?>">
            <span data-dg-loading-text><?php esc_html_e( 'Shop New Arrivals', 'dragon-glow' ); ?></span>
            <span class="material-symbols-outlined" aria-hidden="true" data-dg-loading-icon>arrow_forward</span>
        </a>

        <?php if ( is_user_logged_in() ) : ?>
        <a href="<?php echo esc_url( get_permalink( get_option( 'woocommerce_myaccount_page_id' ) ) ); ?>"
           class="btn-ghost dg-empty-cart__back">
            <?php esc_html_e( 'View Your Account', 'dragon-glow' ); ?>
        </a>
        <?php else : ?>
        <a href="<?php echo esc_url( wp_login_url() ); ?>"
           class="btn-ghost dg-empty-cart__account">
            <?php esc_html_e( 'Login / Register', 'dragon-glow' ); ?>
        </a>
        <?php endif; ?>
    </div>

</div>
</div>
