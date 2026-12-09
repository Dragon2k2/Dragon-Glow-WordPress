<?php
/**
 * Unit checks for dg_compose_gmail_url() + the four empty-state data functions
 * under a German locale. Uses the real curated catalog, not a fixture.
 *
 * Usage: php check-gmail-unit.php
 */

define( 'ABSPATH', __DIR__ );
$theme = 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow';

/* ── WordPress stubs ─────────────────────────────────────────────── */
$GLOBALS['dg_lang'] = 'en';

function __( $t, $d = null ) { return dg_test_t( $t ); }
function esc_html( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES, 'UTF-8' ); }
function esc_attr( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES, 'UTF-8' ); }
function esc_url( $t ) { return htmlspecialchars( (string) $t, ENT_QUOTES, 'UTF-8' ); }
function sanitize_email( $e ) { $e = trim( (string) $e ); return filter_var( $e, FILTER_VALIDATE_EMAIL ) ? $e : ''; }
function apply_filters( $tag, $value, ...$rest ) { return $value; }
function add_filter( ...$a ) {}
function add_action( ...$a ) {}
function wp_parse_args( $a, $d ) { return array_merge( $d, (array) $a ); }

function dg_test_t( $text ) {
	if ( 'de' !== $GLOBALS['dg_lang'] ) {
		return $text;
	}
	static $catalog = null;
	if ( null === $catalog ) {
		$catalog = array_replace(
			require 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow/languages/de-DE.php',
			require 'C:/du-an-html/Dragon-Glow-WordPress-main/wp-content/themes/dragon-glow/languages/de-DE-pages.php'
		);
	}
	return $catalog[ $text ] ?? $text;
}

require $theme . '/inc/helpers/utilities.php';
require $theme . '/inc/helpers/ui-components.php';
require $theme . '/template-parts/terms-of-service/data-terms-of-service.php';
require $theme . '/template-parts/cookie-policy/data-cookie-policy.php';
require $theme . '/template-parts/privacy-policy/data-privacy-policy.php';
require $theme . '/template-parts/accessibility-statement/data-accessibility-statement.php';

$failures = 0;
function check( $name, $ok, $detail = null ) {
	global $failures;
	if ( ! $ok ) {
		$failures++;
	}
	printf(
		"%s  %s%s\n",
		$ok ? 'PASS' : 'FAIL',
		$name,
		null === $detail ? '' : '  →  ' . json_encode( $detail )
	);
}

/* ── 1. Helper contract ──────────────────────────────────────────── */
$url = dg_compose_gmail_url( 'privacy@dragonglows.page.gd', 'Hello World' );
check( 'helper: gmail compose base', str_starts_with( $url, 'https://mail.google.com/mail/?view=cm&fs=1&to=' ) );
check( 'helper: to is percent-encoded', str_contains( $url, 'to=privacy%40dragonglows.page.gd' ) );
check( 'helper: subject percent-encoded', str_contains( $url, 'su=Hello%20World' ) );
check( 'helper: exactly three separators (view, fs, to → su)', 3 === substr_count( $url, '&' ), $url );

$no_subject = dg_compose_gmail_url( 'a@b.co' );
check( 'helper: no subject → no su param', ! str_contains( $no_subject, 'su=' ), $no_subject );
check( 'helper: no subject → two separators', 2 === substr_count( $no_subject, '&' ), $no_subject );

check( 'helper: empty email → empty url', '' === dg_compose_gmail_url( '' ) );
check( 'helper: invalid email → empty url', '' === dg_compose_gmail_url( 'not-an-email' ) );
check( 'helper: whitespace email trimmed', str_contains( dg_compose_gmail_url( '  a@b.co  ' ), 'to=a%40b.co' ) );

/* '&' inside a subject must survive as an encoded value, not a new param. */
$amp = dg_compose_gmail_url( 'a@b.co', 'Re: terms & cookie' );
check( 'helper: subject & encoded, not a param break', 3 === substr_count( $amp, '&' ), $amp );
$q = array();
parse_str( substr( $amp, strpos( $amp, 'su=' ) ), $q );
check( 'helper: subject & round-trips', 'Re: terms & cookie' === ( $q['su'] ?? null ), $q['su'] ?? null );

/* ── 2. Empty-state data: English ───────────────────────────────── */
$pages = array(
	'terms'   => array( 'dg_terms_of_service_search_empty_data', 'concierge@dragonglows.page.gd', 'Question about the Terms of Service' ),
	'cookie'  => array( 'dg_cookie_policy_search_empty_data', 'privacy@dragonglows.page.gd', 'Question about the Cookie Policy' ),
	'privacy' => array( 'dg_privacy_policy_search_empty_data', 'privacy@dragonglows.page.gd', 'Question about the Privacy Policy' ),
	'a11y'    => array( 'dg_accessibility_search_empty_data', 'accessibility@dragonglows.page.gd', 'Accessibility feedback' ),
);

foreach ( $pages as $key => list( $fn, $mail, $subject ) ) {
	$data = $fn();
	check( "$key: action_url is gmail", str_starts_with( $data['action_url'], 'https://mail.google.com/mail/?view=cm&' ) );
	check( "$key: action_url carries inbox", str_contains( $data['action_url'], rawurlencode( $mail ) ) );
	check( "$key: action_subject exposed", $subject === $data['action_subject'], $data['action_subject'] ?? null );
	check( "$key: no mailto left", ! str_contains( $data['action_url'], 'mailto' ) );
}

/* ── 3. German locale ───────────────────────────────────────────── */
$GLOBALS['dg_lang'] = 'de';
$de_expect = array(
	'terms'   => array( 'Question about the Terms of Service', 'Frage zu den Nutzungsbedingungen' ),
	'cookie'  => array( 'Question about the Cookie Policy', 'Frage zur Cookie-Richtlinie' ),
	'privacy' => array( 'Question about the Privacy Policy', 'Frage zur Datenschutzerklärung' ),
	'a11y'    => array( 'Accessibility feedback', 'Rückmeldung zur Barrierefreiheit' ),
);

foreach ( $pages as $key => list( $fn ) ) {
	$data = $fn();
	list( , $de_subject ) = $de_expect[ $key ];
	check( "de $key: subject translated", $de_subject === $data['action_subject'], $data['action_subject'] );
	check( "de $key: url carries German subject", str_contains( $data['action_url'], rawurlencode( $de_subject ) ) );
	// Inbox must stay an address, never be translated.
	check( "de $key: inbox untouched", str_contains( $data['action_url'], 'dragonglows.page.gd' ) );
}

$GLOBALS['dg_lang'] = 'de';
$hint = __( 'opens in a new tab', 'dragon-glow' );
check( 'de: new-tab hint translated', 'öffnet in einem neuen Tab' === $hint, $hint );

/* ── 4. Render: new-tab markup only when asked ──────────────────── */
$GLOBALS['dg_lang'] = 'en';
$plain = dg_render_search_empty( array(
	'id'           => 'x',
	'action_label' => 'Go',
	'action_url'   => 'https://example.test/',
) );
check( 'render: no target when action_new_tab omitted', ! str_contains( $plain, 'target=' ) );
check( 'render: no rel when action_new_tab omitted', ! str_contains( $plain, 'rel=' ) );

$blank = dg_render_search_empty( array(
	'id'             => 'x',
	'action_label'   => 'Go',
	'action_url'     => 'https://example.test/',
	'action_new_tab' => true,
) );
check( 'render: target=_blank', str_contains( $blank, 'target="_blank"' ) );
check( 'render: rel noopener noreferrer', str_contains( $blank, 'rel="noopener noreferrer"' ) );
check( 'render: aria-label appended', str_contains( $blank, 'aria-label="Go, opens in a new tab"' ) );

$de_blank = dg_render_search_empty( array(
	'id'             => 'x',
	'action_label'   => 'Go',
	'action_url'     => 'https://example.test/',
	'action_new_tab' => true,
) );
check( 'render en: hint is English', str_contains( $blank, 'opens in a new tab' ) && ! str_contains( $de_blank, 'öffnet' ) );

/* Missing pieces still degrade cleanly. */
check( 'render: empty id → empty string', '' === dg_render_search_empty( array( 'id' => '' ) ) );
check( 'render: label without url → no link', ! str_contains( dg_render_search_empty( array( 'id' => 'x', 'action_label' => 'Go' ) ), 'dg-search-empty__action' ) );

printf( "\n%s\n", 0 === $failures ? 'ALL PASS' : "$failures FAILED" );
exit( 0 === $failures ? 0 : 1 );
