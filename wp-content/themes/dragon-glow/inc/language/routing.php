<?php
/**
 * Dragon Glow — Frontend language selection and navigation.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

// Page-cache plugins loaded after the theme must not share language preferences.
if ( ( isset( $_GET['dg_lang'] ) || isset( $_COOKIE['dg_language'] ) ) && ! defined( 'DONOTCACHEPAGE' ) ) {
	define( 'DONOTCACHEPAGE', true );
}

/** Resolve an explicitly selected language before consulting the preference. */
function dg_language(): string {
	$value = $_GET['dg_lang'] ?? $_COOKIE['dg_language'] ?? 'en';
	return is_string( $value ) && 'de' === $value ? 'de' : 'en';
}

/** Keep dashboard, REST responses and scheduled jobs in their own locale. */
function dg_language_is_frontend(): bool {
	return ( ! is_admin() || wp_doing_ajax() ) && ! ( defined( 'REST_REQUEST' ) && REST_REQUEST )
		&& ! ( defined( 'DOING_CRON' ) && DOING_CRON )
		&& ! ( defined( 'WP_CLI' ) && WP_CLI );
}

/** Apply the selected locale to standard WordPress and WooCommerce catalogs. */
function dg_language_locale( string $locale ): string {
	if ( ! dg_language_is_frontend() ) {
		return $locale;
	}
	return 'de' === dg_language() ? 'de_DE' : 'en_US';
}
add_filter( 'locale', 'dg_language_locale', 20 );
add_filter( 'determine_locale', 'dg_language_locale', 20 );

/** Remember explicit choices without changing the WooCommerce session. */
function dg_language_remember(): void {
	if ( ! dg_language_is_frontend() ) {
		return;
	}
	// Cookie-dependent HTML must never be stored as a shared page response.
	if ( isset( $_COOKIE['dg_language'] ) || isset( $_GET['dg_lang'] ) ) {
		nocache_headers();
	}
	if ( ! isset( $_GET['dg_lang'] ) || ! is_string( $_GET['dg_lang'] )
		|| ! in_array( $_GET['dg_lang'], array( 'en', 'de' ), true ) || headers_sent() ) {
		return;
	}
	setcookie( 'dg_language', dg_language(), array(
		'expires' => time() + YEAR_IN_SECONDS,
		'path' => defined( 'COOKIEPATH' ) && COOKIEPATH ? COOKIEPATH : '/',
		'secure' => is_ssl(),
		'httponly' => true,
		'samesite' => 'Lax',
	) );
}
add_action( 'init', 'dg_language_remember', 1 );

/** Add an explicit locale only to ordinary same-site navigation URLs. */
function dg_language_url( string $url, string $language = '' ): string {
	if ( '' === $url || '#' === $url[0] || ! dg_language_is_frontend() ) {
		return $url;
	}
	$parts = wp_parse_url( $url );
	$host = wp_parse_url( home_url( '/' ), PHP_URL_HOST );
	if ( false === $parts || ( isset( $parts['scheme'] ) && ! in_array( $parts['scheme'], array( 'http', 'https' ), true ) )
		|| ( isset( $parts['host'] ) && strtolower( $parts['host'] ) !== strtolower( (string) $host ) ) ) {
		return $url;
	}
	$path = $parts['path'] ?? '';
	if ( preg_match( '~/(?:wp-admin|wp-json)(?:/|$)|\.(?:php|pdf|webp|png|jpg|jpeg|svg|css|js)$~i', $path ) ) {
		return $url;
	}
	return add_query_arg( 'dg_lang', 'de' === ( $language ?: dg_language() ) ? 'de' : 'en', $url );
}

/** Build the switch link without replaying cart actions or password tokens. */
function dg_language_switch_url( string $language = '' ): string {
	$uri = isset( $_SERVER['REQUEST_URI'] ) && is_string( $_SERVER['REQUEST_URI'] )
		? wp_unslash( $_SERVER['REQUEST_URI'] ) : '/';
	$path = wp_parse_url( $uri, PHP_URL_PATH );
	$origin = wp_parse_url( home_url( '/' ) );
	$url = $origin['scheme'] . '://' . $origin['host'];
	if ( isset( $origin['port'] ) ) {
		$url .= ':' . $origin['port'];
	}
	$url .= '/' . ltrim( is_string( $path ) ? $path : '/', '/' );
	// Keep listing state; omit one-time actions, nonces and authentication data.
	foreach ( array( 's', 'paged', 'product-page', 'orderby', 'min_price', 'max_price', 'product_cat' ) as $key ) {
		if ( isset( $_GET[ $key ] ) && is_string( $_GET[ $key ] ) ) {
			$url = add_query_arg( $key, sanitize_text_field( wp_unslash( $_GET[ $key ] ) ), $url );
		}
	}
	return dg_language_url( $url, $language ?: ( 'de' === dg_language() ? 'en' : 'de' ) );
}

/** Preserve the choice in WordPress-generated navigation links. */
function dg_language_link_attributes( array $attributes ): array {
	if ( isset( $attributes['href'] ) ) {
		$attributes['href'] = dg_language_url( $attributes['href'] );
	}
	return $attributes;
}
add_filter( 'nav_menu_link_attributes', 'dg_language_link_attributes' );
foreach ( array( 'page_link', 'post_link', 'post_type_link', 'term_link', 'woocommerce_get_cart_url', 'woocommerce_get_checkout_url', 'woocommerce_get_myaccount_page_permalink', 'woocommerce_get_endpoint_url' ) as $dg_language_hook ) {
	add_filter( $dg_language_hook, 'dg_language_url', 20, 1 );
}
unset( $dg_language_hook );
