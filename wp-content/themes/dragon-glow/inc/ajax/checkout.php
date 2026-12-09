<?php
/**
 * Save checkout billing details without placing an order.
 *
 * @package Dragon_Glow
 */
defined( 'ABSPATH' ) || exit;

/** Save only the current customer's validated billing fields. */
function dg_ajax_save_checkout_billing(): void {
    check_ajax_referer( 'dg_save_checkout_billing', 'nonce' );
    if ( ! dg_is_woocommerce_active() ) {
        wp_send_json_error( array( 'message' => __( 'Checkout is unavailable.', 'dragon-glow' ) ), 400 );
    }
    if ( ! WC()->cart ) {
        wc_load_cart();
    }
    $country = isset( $_POST['billing_country'] ) && is_string( $_POST['billing_country'] ) ? wc_clean( wp_unslash( $_POST['billing_country'] ) ) : '';
    if ( ! isset( WC()->countries->get_allowed_countries()[ $country ] ) ) {
        wp_send_json_error( array( 'message' => __( 'Please select a valid country.', 'dragon-glow' ) ), 400 );
    }
    $checkout_fields = apply_filters( 'woocommerce_checkout_fields', array( 'billing' => WC()->countries->get_address_fields( $country, 'billing_' ) ) );
    $fields = $checkout_fields['billing'];
    $values = array();
    foreach ( $fields as $key => $field ) {
        if ( 0 !== strpos( $key, 'billing_' ) || ! is_callable( array( WC()->customer, 'set_' . $key ) ) ) {
            continue;
        }
        $value = isset( $_POST[ $key ] ) && is_string( $_POST[ $key ] ) ? wc_clean( wp_unslash( $_POST[ $key ] ) ) : '';
        if ( ! empty( $field['required'] ) && '' === $value ) {
            wp_send_json_error( array( 'message' => __( 'Please complete all required billing fields.', 'dragon-glow' ) ), 400 );
        }
        $values[ $key ] = $value;
    }
    $states = WC()->countries->get_states( $country );
    if ( ( ! empty( $values['billing_email'] ) && ! is_email( $values['billing_email'] ) ) ||
        ( is_array( $states ) && $states && ! isset( $states[ $values['billing_state'] ?? '' ] ) ) ||
        ( ! empty( $values['billing_postcode'] ) && ! WC_Validation::is_postcode( $values['billing_postcode'], $country ) ) ||
        ( ! empty( $values['billing_phone'] ) && ! WC_Validation::is_phone( $values['billing_phone'] ) ) ) {
        wp_send_json_error( array( 'message' => __( 'Please check your email, state, postal code and phone number.', 'dragon-glow' ) ), 400 );
    }
    try {
        foreach ( $values as $key => $value ) {
            WC()->customer->{ 'set_' . $key }( $value );
        }
        WC()->customer->save();
        wp_send_json_success( array( 'message' => is_user_logged_in()
            ? __( 'Billing details saved to your account.', 'dragon-glow' )
            : __( 'Billing details saved for this shopping session.', 'dragon-glow' ) ) );
    } catch ( Exception $exception ) {
        wp_send_json_error( array( 'message' => __( 'Unable to save billing details. Please try again.', 'dragon-glow' ) ), 400 );
    }
}
add_action( 'wp_ajax_dg_save_checkout_billing', 'dg_ajax_save_checkout_billing' );
add_action( 'wp_ajax_nopriv_dg_save_checkout_billing', 'dg_ajax_save_checkout_billing' );
