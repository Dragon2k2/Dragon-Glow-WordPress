<?php
/**
 * Dragon Glow — ECB reference rates, shared cache and scheduled refresh.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/** Fetch and validate the official EUR-based reference feed. Never invent rates. */
function dg_currency_refresh_rates() {
	if ( ! function_exists( 'simplexml_load_string' ) ) {
		return false;
	}
	$response = wp_remote_get( 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', array(
		'timeout' => 5,
		'redirection' => 2,
		'limit_response_size' => 65536,
	) );
	if ( is_wp_error( $response ) || 200 !== wp_remote_retrieve_response_code( $response ) ) {
		return false;
	}
	$previous = libxml_use_internal_errors( true );
	$xml = simplexml_load_string( wp_remote_retrieve_body( $response ), 'SimpleXMLElement', LIBXML_NONET );
	libxml_clear_errors();
	libxml_use_internal_errors( $previous );
	if ( false === $xml ) {
		return false;
	}
	$days = $xml->xpath( '//*[local-name()="Cube"][@time]' );
	$date = isset( $days[0]['time'] ) ? (string) $days[0]['time'] : '';
	if ( ! preg_match( '/^\d{4}-\d{2}-\d{2}$/', $date ) || strtotime( $date ) > time() + DAY_IN_SECONDS ) {
		return false;
	}
	$rates = array( 'EUR' => 1.0 );
	foreach ( $xml->xpath( '//*[local-name()="Cube"][@currency][@rate]' ) as $node ) {
		$code = (string) $node['currency'];
		$rate = (float) $node['rate'];
		if ( preg_match( '/^[A-Z]{3}$/', $code ) && is_finite( $rate ) && $rate > 0 ) {
			$rates[ $code ] = $rate;
		}
	}
	if ( count( $rates ) < 2 ) {
		return false;
	}
	$data = array( 'date' => $date, 'fetched_at' => time(), 'rates' => $rates );
	update_option( 'dg_currency_ecb_rates', $data, false );
	set_transient( 'dg_currency_ecb_rates', $data, 6 * HOUR_IN_SECONDS );
	return $data;
}

/** Use a recent cached feed or the last validated feed during provider outages. */
function dg_currency_rates(): array {
	$data = get_transient( 'dg_currency_ecb_rates' );
	if ( is_array( $data ) && ! empty( $data['rates'] ) ) {
		return $data;
	}
	$last = get_option( 'dg_currency_ecb_rates', array() );
	// Avoid concurrent provider calls and repeated requests during an outage.
	if ( ! get_transient( 'dg_currency_ecb_refreshing' ) ) {
		set_transient( 'dg_currency_ecb_refreshing', 1, HOUR_IN_SECONDS );
		$fresh = dg_currency_refresh_rates();
		if ( false !== $fresh ) {
			delete_transient( 'dg_currency_ecb_refreshing' );
			return $fresh;
		}
	}
	return is_array( $last ) ? $last : array();
}

/** Refresh outside customer requests whenever WP-Cron is available. */
function dg_currency_schedule(): void {
	if ( ! wp_next_scheduled( 'dg_currency_refresh_rates' ) ) {
		wp_schedule_event( time() + 60, 'twicedaily', 'dg_currency_refresh_rates' );
	}
}
add_action( 'init', 'dg_currency_schedule' );
add_action( 'dg_currency_refresh_rates', 'dg_currency_refresh_rates' );

/** Remove this theme's scheduled job when the theme is switched. */
function dg_currency_unschedule(): void {
	wp_clear_scheduled_hook( 'dg_currency_refresh_rates' );
}
add_action( 'switch_theme', 'dg_currency_unschedule' );
