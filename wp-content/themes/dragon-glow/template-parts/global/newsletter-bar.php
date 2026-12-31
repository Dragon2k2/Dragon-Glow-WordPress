<?php
/**
 * Dragon Glow — Newsletter Bar
 * Newsletter signup section
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;
?>
<section class="dg-signup__shell">
    <!-- Decorative blobs -->
    <div class="dg-signup__glow-start"></div>
    <div class="dg-signup__glow-end"></div>

    <div class="dg-signup__inner">
        <div class="reveal dg-signup__content">
            <span class="material-symbols-outlined dg-signup__icon">auto_awesome</span>
            <h2 class="dg-signup__title">
                <?php esc_html_e( 'Join the Ritual', 'dragon-glow' ); ?>
            </h2>
            <p class="dg-signup__description">
                <?php esc_html_e( 'Subscribe to receive exclusive offers, early access to new products, and luminous skincare secrets delivered to your inbox.', 'dragon-glow' ); ?>
            </p>

            <form id="dg-newsletter-form" class="dg-signup__form">
                <input type="email"
                       name="email"
                       placeholder="<?php esc_attr_e( 'Enter your email', 'dragon-glow' ); ?>"
                       required
                       class="dg-signup__field"
                       aria-label="<?php esc_attr_e( 'Email address', 'dragon-glow' ); ?>" />
                <button type="submit"
                        class="btn-primary dg-signup__submit">
                    <?php esc_html_e( 'Subscribe', 'dragon-glow' ); ?>
                </button>
            </form>

            <p id="dg-newsletter-msg" class="dg-signup__message is-concealed"></p>

            <p class="dg-signup__hint">
                <?php esc_html_e( 'By subscribing, you agree to our Privacy Policy. Unsubscribe anytime.', 'dragon-glow' ); ?>
            </p>
        </div>
    </div>
</section>
