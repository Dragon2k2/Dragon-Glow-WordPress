<?php
/**
 * Dragon Glow — Currency context and shared money formatting.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/** Resolve the store currency directly, before any WooCommerce currency filters. */
function dg_currency_base(): string {
	return (string) get_option( 'woocommerce_currency', 'USD' );
}

/** Keep saved orders in their own currency without changing catalog prices. */
function dg_currency_order() {
	if ( ! function_exists( 'wc_get_order' ) || ! isset( $GLOBALS['wp_query'] ) ) {
		return null;
	}
	$order_id = (int) ( get_query_var( 'order-pay' ) ?: get_query_var( 'order-received' ) );
	if ( ! $order_id && isset( $_GET['pay_for_order'], $_GET['key'] ) && is_string( $_GET['key'] )
		&& function_exists( 'wc_get_order_id_by_order_key' ) ) {
		$order_id = wc_get_order_id_by_order_key( sanitize_text_field( wp_unslash( $_GET['key'] ) ) );
	}
	return $order_id ? wc_get_order( $order_id ) : null;
}

/** Resolve one currency/rate pair for all amounts in this request. */
function dg_currency_context(): array {
	$base = dg_currency_base();
	$context = array( 'base' => $base, 'currency' => $base, 'rate' => 1.0, 'date' => '' );
	if ( ! dg_language_is_frontend() || 'de' !== dg_language() || 'EUR' === $base ) {
		return $context;
	}
	$data = dg_currency_rates();
	$rate = $data['rates'][ $base ] ?? 0;
	if ( is_numeric( $rate ) && (float) $rate > 0 && is_finite( (float) $rate ) ) {
		$context['currency'] = 'EUR';
		$context['rate'] = 1.0 / (float) $rate;
		$context['date'] = $data['date'] ?? '';
	}
	return $context;
}

/** Convert a base amount exactly once; callers pass raw stored values. */
function dg_currency_convert( float $amount ): float {
	return $amount * dg_currency_context()['rate'];
}

/** Translate a selected display-currency price range back to database prices. */
function dg_currency_to_base( float $amount ): float {
	return $amount / dg_currency_context()['rate'];
}

/** WooCommerce's currency follows the active language, except saved payments. */
function dg_currency_code( string $currency ): string {
	if ( ! dg_language_is_frontend() ) {
		return $currency;
	}
	$order = dg_currency_order();
	return $order ? $order->get_currency() : dg_currency_context()['currency'];
}
add_filter( 'woocommerce_currency', 'dg_currency_code', 20 );

/** Localize money independently of the currency; never convert wc_price inputs. */
function dg_currency_price_args( array $args ): array {
	// Bind implicit prices to the same context as converted amounts; preserve explicit order currencies.
	if ( dg_language_is_frontend() && empty( $args['currency'] ) ) {
		$args['currency'] = dg_currency_code( dg_currency_base() );
	}
	if ( dg_language_is_frontend() && 'de' === dg_language() ) {
		$args['decimal_separator'] = ',';
		$args['thousand_separator'] = '.';
		$args['price_format'] = '%2$s&nbsp;%1$s';
	}
	return $args;
}
add_filter( 'wc_price_args', 'dg_currency_price_args', 20 );

/** Strip only an all-zero fraction after rounding, using the active locale's separator. */
function dg_currency_trim_whole( string $formatted, float $price, int $decimals, string $separator ): string {
	if ( ! dg_language_is_frontend() || $decimals < 1 || '' === $separator ) {
		return $formatted;
	}
	$suffix = $separator . str_repeat( '0', $decimals );
	return str_ends_with( $formatted, $suffix ) ? substr( $formatted, 0, -strlen( $suffix ) ) : $formatted;
}
add_filter( 'formatted_woocommerce_price', 'dg_currency_trim_whole', 10, 4 );

/** Convert a known base-currency display string without touching markup or URLs. */
function dg_currency_display_text( string $text ): string {
	if ( ! dg_language_is_frontend() || ! str_contains( $text, '$' ) ) {
		return $text;
	}
	if ( 'de' !== dg_language() || 'USD' !== dg_currency_base() ) {
		return preg_replace( '/(\$\d[\d,]*)\.00(?!\d)/', '$1', $text );
	}
	return preg_replace_callback( '/\$(\d+(?:,\d{3})*(?:\.\d{1,2})?)/', static function ( array $match ): string {
		return dg_currency_format( (float) str_replace( ',', '', $match[1] ), true );
	}, $text );
}

/** Localize money in known translated copy, without rewriting response HTML. */
function dg_currency_gettext( string $translation, string $text, string $domain ): string {
	return 'dragon-glow' === $domain ? dg_currency_display_text( $translation ) : $translation;
}
add_filter( 'gettext', 'dg_currency_gettext', 30, 3 );
add_filter( 'theme_mod_dg_hero_product_price', 'dg_currency_display_text', 30 );

/** Plain-text money for JS, labels and non-WooCommerce preview pages. */
function dg_currency_format( float $amount, bool $convert = false ): string {
	$context = dg_currency_context();
	$value = $convert ? dg_currency_convert( $amount ) : $amount;
	if ( function_exists( 'wc_price' ) ) {
		return html_entity_decode( wp_strip_all_tags( wc_price( $value, array( 'currency' => $context['currency'] ) ) ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
	}
	$de = 'de' === dg_language();
	$symbol = 'EUR' === $context['currency'] ? '€' : ( 'USD' === $context['currency'] ? '$' : $context['currency'] );
	$separator = $de ? ',' : '.';
	$number = number_format( $value, 2, $separator, $de ? '.' : ',' );
	$number = dg_currency_trim_whole( $number, $value, 2, $separator );
	return $de ? $number . "\xc2\xa0" . $symbol : $symbol . $number;
}

/** Supply the same currency contract to every browser-side money label. */
function dg_currency_js_data(): array {
	$context = dg_currency_context();
	return array(
		'currency' => $context['currency'],
		'baseCurrency' => $context['base'],
		'rate' => $context['rate'],
		'locale' => 'de' === dg_language() ? 'de-DE' : 'en-US',
		'decimals' => function_exists( 'wc_get_price_decimals' ) ? wc_get_price_decimals() : 2,
	);
}
