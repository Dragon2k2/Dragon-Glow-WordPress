<?php
/**
 * Dragon Glow — Helpers: Utilities
 * Generic string + customizer helpers.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/**
 * Truncate text with ellipsis.
 *
 * @param string $text   Text to truncate.
 * @param int    $length Maximum length.
 * @return string
 */
function dg_truncate( string $text, int $length = 100 ): string {
    if ( strlen( $text ) <= $length ) {
        return $text;
    }

    return substr( $text, 0, $length ) . '&hellip;';
}

/**
 * Get theme customizer settings.
 *
 * @param string $key     Setting key.
 * @param mixed  $default Default value.
 * @return mixed
 */
function dg_get_mod( string $key, $default = null ) {
    return get_theme_mod( 'dg_' . $key, $default );
}

/**
 * Ensure a WordPress page exists with the given slug + title + template.
 *
 * Idempotent: if a published page with the given slug (or the given template)
 * already exists, its `_wp_page_template` meta is refreshed and the existing ID
 * is returned. Otherwise a new page is inserted and returned.
 *
 * @param string $slug     Page slug.
 * @param string $title    Page title (used when creating).
 * @param string $template Page template file (relative to theme root, e.g.
 *                         `template-our-story.php`). Pass '' for default.
 * @return int Page ID (0 on failure).
 */
function dg_ensure_page( string $slug, string $title, string $template = '' ): int {
	$existing = get_page_by_path( $slug );
	if ( $existing ) {
		if ( '' !== $template ) {
			update_post_meta( $existing->ID, '_wp_page_template', $template );
		}
		return (int) $existing->ID;
	}

	$postarr = array(
		'post_type'    => 'page',
		'post_status'  => 'publish',
		'post_title'   => $title,
		'post_name'    => $slug,
		'post_content' => '',
	);
	if ( '' !== $template ) {
		$postarr['meta_input'] = array( '_wp_page_template' => $template );
	}

	$id = wp_insert_post( $postarr, true );
	if ( is_wp_error( $id ) ) {
		error_log( // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log
			sprintf( '[Dragon Glow] dg_ensure_page("%s") failed: %s', $slug, $id->get_error_message() )
		);
		return 0;
	}
	return (int) $id;
}

/**
 * Get mock rating for products that have no reviews yet.
 *
 * Generates deterministic rating (4.0-5.0) based on product ID.
 * Same product always gets same rating.
 *
 * @param int $product_id Product ID.
 * @return float Rating between 4.0 and 5.0.
 */
function dg_get_mock_rating( int $product_id ): float {
	// Use a hash to distribute ratings more evenly across any ID range
	// This ensures we get all three rating types (4.0, 4.5, 5.0)
	$hash = ( $product_id * 17 + 7 ) % 10;
	
	if ( $hash < 3 ) {
		return 4.0;  // 30%
	} elseif ( $hash < 6 ) {
		return 4.5;  // 30%
	} else {
		return 5.0;  // 40%
	}
}

/**
 * Get mock review count for products that have no reviews yet.
 *
 * Generates a deterministic count in the millions (1,200,000-9,799,999) based
 * on product ID, so the same product always shows the same mock count. Pairs
 * with dg_get_mock_rating().
 *
 * The range is deliberately seven digits: the storefront presents itself as a
 * brand with a large existing customer base, and the figures stay inside the
 * 1M-9.99M band so the abbreviated label (see dg_render_review_count()) is
 * always a single leading digit plus one decimal.
 *
 * @param int $product_id Product ID.
 * @return int Mock review count between 1,200,000 and 9,799,999.
 */
function dg_get_mock_review_count( int $product_id ): int {
	// 860 slice values -> 1,200,000 + 0..8,599,000 in 10,000 steps, plus a
	// 0..999 remainder so the thousands digit is not always zero.
	$slices    = ( $product_id * 7919 ) % 860;
	$remainder = ( $product_id * 37 ) % 1000;

	return 1200000 + ( $slices * 10000 ) + $remainder;
}

/**
 * Get localized short month labels (Jan..Dec) for the site's current locale.
 *
 * Used to label the "Month" wheel column in the account "Date of birth"
 * scroll-wheel date picker (see account-datepicker.js), passed to JS via
 * wp_add_inline_script() in inc/enqueue/scripts.php.
 *
 * @return string[] 12 month labels, January first.
 */
function dg_get_month_labels(): array {
	$labels = array();
	for ( $month = 1; $month <= 12; $month++ ) {
		$labels[] = date_i18n( 'M', mktime( 0, 0, 0, $month, 1 ) );
	}
	return $labels;
}

/**
 * Build a Gmail compose link from email + optional subject.
 *
 * Returns a RAW Gmail compose URL (https://mail.google.com/mail/?view=cm&...).
 * Not HTML-escaped on purpose: callers pass it through esc_url() exactly once
 * when it lands in an attribute, matching every other value in the data layer.
 * Escaping here as well would double-encode the query separators.
 *
 * Requires the user to be logged into Google; without a session Gmail redirects
 * to its login page. Callers that open a new tab add rel="noopener noreferrer"
 * so the recipient address does not leak back through the referrer.
 *
 * @param string $email   Recipient email. Required; empty string returns empty.
 * @param string $subject Optional subject line; empty leaves the draft subject blank.
 * @return string Raw Gmail URL. Empty when the email is empty.
 */
function dg_compose_gmail_url( string $email, string $subject = '' ): string {
	$email = sanitize_email( trim( (string) $email ) );
	if ( '' === $email ) {
		return '';
	}

	$url = 'https://mail.google.com/mail/?view=cm&fs=1&to=' . rawurlencode( $email );

	if ( '' !== trim( $subject ) ) {
		$url .= '&su=' . rawurlencode( trim( (string) $subject ) );
	}

	/**
	 * Filter the Gmail compose URL.
	 *
	 * @param string $url     Raw Gmail compose URL.
	 * @param string $email   Recipient email.
	 * @param string $subject Subject line, may be empty.
	 */
	return (string) apply_filters( 'dg_compose_gmail_url', $url, $email, $subject );
}