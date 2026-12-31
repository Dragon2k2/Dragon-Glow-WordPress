<?php
/**
 * Dragon Glow — Global Footer
 * Gradient background, columns matching original HTML structure
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$shop_url = dg_is_woocommerce_active() ? get_permalink( wc_get_page_id( 'shop' ) ) : '#';
$about_url    = get_permalink( get_page_by_path( 'our-story' ) ) ?: '#';
$ingredients_url = get_permalink( get_page_by_path( 'our-ingredients' ) ) ?: '#';
$contact_url      = get_permalink( get_page_by_path( 'contact' ) ) ?: '#';
$help_center_url  = get_permalink( get_page_by_path( 'help-center' ) ) ?: '#';
$faq_url     = get_permalink( get_page_by_path( 'faq' ) ) ?: '#';
$shipping_url = get_permalink( get_page_by_path( 'shipping-returns' ) ) ?: '#';
$gift_cards_url = get_permalink( get_page_by_path( 'gift-cards' ) ) ?: '#';
$sustainability_url = get_permalink( get_page_by_path( 'sustainability' ) ) ?: '#';
$careers_url     = get_permalink( get_page_by_path( 'careers' ) ) ?: '#';

// Legal pages — always render with fallback so the column is never empty
$privacy_url = get_privacy_policy_url()
	?: ( get_permalink( get_page_by_path( 'privacy-policy' ) ) ?: '#' );
$tos_url     = get_permalink( get_page_by_path( 'terms-of-service' ) ) ?: '#';
$cookie_url = get_permalink( get_page_by_path( 'cookie-policy' ) ) ?: '#';
$access_url = get_permalink( get_page_by_path( 'accessibility' ) ) ?: '#';
?>
<footer class="footer-main flat no-shadows dg-footer__shell">
    <div class="dg-footer__grid">

        <!-- Brand Column -->
        <div class="dg-footer-brand dg-footer__brand">
            <a href="<?php echo esc_url( home_url( '/' ) ); ?>"
               class="dg-footer__logo">
                <?php bloginfo( 'name' ); ?>
            </a>
            <p class="dg-footer-description dg-footer__copy">
                <?php echo esc_html( dg_get_footer_description() ); ?>
            </p>
            <!-- Social Icons -->
            <div class="dg-footer-socials dg-footer__socials">
                <?php
                $socials = dg_get_social_links();
                foreach ( $socials as $social ) :
                    if ( '' !== $social['url'] ) :
                    ?>
                    <a href="<?php echo esc_url( $social['url'] ); ?>"
                       class="dg-footer-social-link"
                       rel="noopener noreferrer"
                       target="_blank"
                       aria-label="<?php echo esc_attr( $social['label'] ); ?>">
                        <svg class="dg-footer-social-icon" viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false">
                            <path d="<?php echo esc_attr( $social['path'] ); ?>"/>
                        </svg>
                    </a>
                    <?php
                    endif;
                endforeach;
                ?>
            </div>
        </div>

        <!-- Customer Care Column -->
        <div class="dg-footer-column dg-footer__links">
            <h5 class="dg-footer__heading"><?php esc_html_e( 'Customer Care', 'dragon-glow' ); ?></h5>
            <ul class="dg-footer__list">
                <li><a href="<?php echo esc_url( $shipping_url ); ?>" class="dg-footer-link" <?php echo is_page_template( 'page-templates/template-shipping-returns.php' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Shipping & Returns', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $faq_url ); ?>" class="dg-footer-link" <?php echo is_page( 'faq' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'FAQ', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $gift_cards_url ); ?>" class="dg-footer-link" <?php echo is_page( 'gift-cards' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Gift Cards', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $help_center_url ); ?>" class="dg-footer-link" <?php echo is_page( 'help-center' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Help Center', 'dragon-glow' ); ?></a></li>
            </ul>
        </div>

        <!-- Company Column -->
        <div class="dg-footer-column dg-footer__links">
            <h5 class="dg-footer__heading"><?php esc_html_e( 'Company', 'dragon-glow' ); ?></h5>
            <ul class="dg-footer__list">
                <li><a href="<?php echo esc_url( $about_url ); ?>" class="dg-footer-link" <?php echo is_page( 'our-story' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'About Us', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $ingredients_url ); ?>" class="dg-footer-link" <?php echo is_page( 'our-ingredients' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Our Ingredients', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $sustainability_url ); ?>" class="dg-footer-link" <?php echo is_page( 'sustainability' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Sustainability', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $careers_url ); ?>" class="dg-footer-link" <?php echo is_page( 'careers' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Careers', 'dragon-glow' ); ?></a></li>
            </ul>
        </div>

        <!-- Legal Column -->
        <div class="dg-footer-column dg-footer__links">
            <h5 class="dg-footer__heading"><?php esc_html_e( 'Legal', 'dragon-glow' ); ?></h5>
            <ul class="dg-footer__list">
                <li><a href="<?php echo esc_url( $privacy_url ); ?>" class="dg-footer-link" <?php echo is_page( 'privacy-policy' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Privacy Policy', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $tos_url ); ?>" class="dg-footer-link" <?php echo is_page( 'terms-of-service' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Terms of Service', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $cookie_url ); ?>" class="dg-footer-link" <?php echo is_page( 'cookie-policy' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Cookie Policy', 'dragon-glow' ); ?></a></li>
                <li><a href="<?php echo esc_url( $access_url ); ?>" class="dg-footer-link" <?php echo is_page( 'accessibility' ) ? 'aria-current="page"' : ''; ?>><?php esc_html_e( 'Accessibility', 'dragon-glow' ); ?></a></li>
            </ul>
        </div>
    </div>

    <!-- Bottom bar -->
    <div class="dg-footer-bottom dg-footer__bottom">
        <p>&copy; <?php dg_copyright_year(); ?> <?php bloginfo( 'name' ); ?>. <?php esc_html_e( 'All rights reserved.', 'dragon-glow' ); ?></p>
        <div class="dg-footer-meta dg-footer__meta">
            <span class="dg-footer-meta__lang">
                <?php
                /* translators: %s: currency code. Use the native name of the current language. */
                echo esc_html( sprintf( __( 'English (%s)', 'dragon-glow' ), dg_currency_context()['currency'] ) );
                ?>
            </span>
            <span class="dg-footer-meta__payment dg-footer__payment">
                <?php esc_html_e( 'Payment:', 'dragon-glow' ); ?>
                <span class="material-symbols-outlined" aria-hidden="true">account_balance_wallet</span>
                <span class="material-symbols-outlined" aria-hidden="true">credit_card</span>
            </span>
        </div>
    </div>
</footer>
