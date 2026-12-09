<?php
/**
 * Dragon Glow — German storefront translations.
 * Exact source strings only: no replacement inside HTML, URLs or user input.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/** Return the curated catalog, loaded once per request. */
function dg_german_catalog(): array {
	static $catalog = null;
	if ( null === $catalog ) {
		$catalog = array_replace(
			require DG_DIR . '/languages/de-DE.php',
			require DG_DIR . '/languages/de-DE-pages.php'
		);
	}
	return $catalog;
}

/** Translate a complete, known display string, preserving custom copy. */
function dg_translate_german( string $text ): string {
	if ( ! dg_language_is_frontend() || 'de' !== dg_language() ) {
		return $text;
	}
	return dg_german_catalog()[ $text ] ?? $text;
}

/** Translate exact display values in legacy page data without changing keys or URLs. */
function dg_language_display_data( array $data ): array {
	foreach ( $data as $key => $value ) {
		if ( is_array( $value ) ) {
			$data[ $key ] = dg_language_display_data( $value );
		} elseif ( is_string( $value ) ) {
			$data[ $key ] = dg_translate_german( $value );
		}
	}
	return $data;
}
foreach ( array( 'dg_sustainability_data', 'dg_our_ingredients_data', 'dg_shipping_returns_data' ) as $dg_language_data_filter ) {
	add_filter( $dg_language_data_filter, 'dg_language_display_data', 20 );
}
unset( $dg_language_data_filter );

/** Supply theme translations and known fallback strings for WooCommerce. */
function dg_language_gettext( string $translation, string $text, string $domain ): string {
	if ( ! in_array( $domain, array( 'dragon-glow', 'woocommerce', 'default' ), true ) ) {
		return $translation;
	}
	$translated = dg_translate_german( $text );
	return $translated !== $text ? $translated : $translation;
}
add_filter( 'gettext', 'dg_language_gettext', 20, 3 );

/** Keep context-aware strings on the same curated catalog. */
function dg_language_gettext_context( string $translation, string $text, string $context, string $domain ): string {
	return dg_language_gettext( $translation, $text, $domain );
}
add_filter( 'gettext_with_context', 'dg_language_gettext_context', 20, 4 );

/** German uses the singular only for one, including WooCommerce quantities. */
function dg_language_ngettext( string $translation, string $single, string $plural, $number, string $domain ): string {
	if ( ! dg_language_is_frontend() || 'de' !== dg_language()
		|| ! in_array( $domain, array( 'dragon-glow', 'woocommerce', 'default' ), true ) ) {
		return $translation;
	}
	$source = 1.0 === (float) $number ? $single : $plural;
	return dg_german_catalog()[ $source ] ?? $translation;
}
add_filter( 'ngettext', 'dg_language_ngettext', 20, 5 );

function dg_language_ngettext_context( string $translation, string $single, string $plural, $number, string $context, string $domain ): string {
	return dg_language_ngettext( $translation, $single, $plural, $number, $domain );
}
add_filter( 'ngettext_with_context', 'dg_language_ngettext_context', 20, 6 );

/** Translate navigation labels saved in the database. */
function dg_language_menu_title( string $title ): string {
	return dg_translate_german( $title );
}
add_filter( 'nav_menu_item_title', 'dg_language_menu_title', 20 );

/** Translate known Customizer defaults even when saved as English values. */
function dg_language_customizer_text( $value ) {
	return is_string( $value ) ? dg_translate_german( $value ) : $value;
}
foreach ( array(
	'dg_hero_badge_text', 'dg_hero_badge_sub', 'dg_hero_title', 'dg_hero_title_highlight',
	'dg_hero_subtitle', 'dg_cta1_text', 'dg_cta2_text', 'dg_hero_stat1_label',
	'dg_hero_stat2_value', 'dg_hero_stat2_label', 'dg_hero_product_title',
	'dg_hero_product_desc', 'dg_hero_product_restock', 'dg_hero_sticker1_text', 'dg_hero_sticker2_text',
	'dg_shop_hero_eyebrow', 'dg_shop_hero_title_a', 'dg_shop_hero_title_b', 'dg_shop_hero_title_c',
	'dg_shop_hero_text', 'dg_shop_hero_btn1_text', 'dg_shop_hero_btn2_text',
	'dg_shop_section_title', 'dg_shop_section_text', 'dg_shop_philosophy_eyebrow',
	'dg_shop_philosophy_title', 'dg_shop_philosophy_text', 'dg_shop_philosophy_bullet1',
	'dg_shop_philosophy_bullet2', 'dg_shop_philosophy_bullet3', 'dg_shop_philosophy_cta',
	'dg_shop_rituals_title', 'dg_shop_rituals_text', 'dg_shop_rituals_am_eyebrow',
	'dg_shop_rituals_am_title', 'dg_shop_rituals_pm_eyebrow', 'dg_shop_rituals_pm_title',
	'dg_footer_description',
) as $dg_language_setting ) {
	add_filter( 'theme_mod_' . $dg_language_setting, 'dg_language_customizer_text', 20 );
}
unset( $dg_language_setting );

/**
 * Read explicitly authored German content without modifying English records.
 * German values live in _dg_de_title, _dg_de_content and _dg_de_excerpt.
 */
function dg_language_post_field( string $text, int $post_id, string $field ): string {
	if ( ! dg_language_is_frontend() || 'de' !== dg_language() ) {
		return $text;
	}
	$translated = get_post_meta( $post_id, '_dg_de_' . $field, true );
	return is_string( $translated ) && '' !== trim( $translated ) ? $translated : dg_translate_german( $text );
}

function dg_language_post_title( string $title, int $post_id = 0 ): string {
	return dg_language_post_field( $title, $post_id, 'title' );
}
add_filter( 'the_title', 'dg_language_post_title', 20, 2 );

function dg_language_post_content( string $content ): string {
	return dg_language_post_field( $content, (int) get_the_ID(), 'content' );
}
add_filter( 'the_content', 'dg_language_post_content', 8 );

function dg_language_post_excerpt( string $excerpt ): string {
	return dg_language_post_field( $excerpt, (int) get_the_ID(), 'excerpt' );
}
add_filter( 'get_the_excerpt', 'dg_language_post_excerpt', 8 );

/** WooCommerce getters do not run the normal post display filters. */
function dg_language_product_name( string $name, $product ): string {
	return dg_language_post_field( $name, (int) $product->get_id(), 'title' );
}
add_filter( 'woocommerce_product_get_name', 'dg_language_product_name', 20, 2 );

function dg_language_product_description( string $description, $product ): string {
	return dg_language_post_field( $description, (int) $product->get_id(), 'content' );
}
add_filter( 'woocommerce_product_get_description', 'dg_language_product_description', 20, 2 );

function dg_language_product_excerpt( string $description, $product ): string {
	return dg_language_post_field( $description, (int) $product->get_id(), 'excerpt' );
}
add_filter( 'woocommerce_product_get_short_description', 'dg_language_product_excerpt', 20, 2 );
