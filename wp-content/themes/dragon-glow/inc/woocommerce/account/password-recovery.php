<?php
/**
 * Password recovery using WordPress reset keys and password APIs.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/** Build a recovery URL on the existing login route. */
function dg_password_recovery_url( string $view = 'forgot-password' ): string {
	return add_query_arg( 'auth', $view, dg_login_url() );
}

/** Return the requested public recovery view. */
function dg_password_recovery_view(): string {
	$view = isset( $_GET['auth'] ) && is_string( $_GET['auth'] ) ? sanitize_key( wp_unslash( $_GET['auth'] ) ) : '';
	return in_array( $view, array( 'forgot-password', 'check-email', 'reset-password', 'reset-complete' ), true ) ? $view : '';
}

/** Cookie name is isolated per WordPress installation. */
function dg_password_recovery_cookie_name(): string {
	return 'dg_reset_' . COOKIEHASH;
}

/** Store the reset credential in an HTTP-only, host-only session cookie. */
function dg_password_recovery_cookie( string $value ): void {
	setcookie( dg_password_recovery_cookie_name(), $value, array(
		'expires'  => '' === $value ? time() - HOUR_IN_SECONDS : 0,
		'path'     => wp_parse_url( dg_login_url(), PHP_URL_PATH ) ?: '/',
		'secure'   => is_ssl(),
		'httponly' => true,
		'samesite' => 'Lax',
	) );
	if ( '' === $value ) {
		unset( $_COOKIE[ dg_password_recovery_cookie_name() ] );
	} else {
		$_COOKIE[ dg_password_recovery_cookie_name() ] = $value;
	}
}

/** Remember the submitted identifier in a signed, HTTP-only session cookie. */
function dg_password_recovery_remember( string $identifier ): void {
	$payload = base64_encode( $identifier );
	$value = $payload . '.' . hash_hmac( 'sha256', $payload, wp_salt( 'auth' ) );
	$name = 'dg_recovery_recipient_' . COOKIEHASH;
	setcookie( $name, $value, array(
		'expires' => 0,
		'path' => wp_parse_url( dg_login_url(), PHP_URL_PATH ) ?: '/',
		'secure' => is_ssl(),
		'httponly' => true,
		'samesite' => 'Lax',
	) );
	$_COOKIE[ $name ] = $value;
}

/** Read only an identifier whose cookie signature is valid. */
function dg_password_recovery_recipient(): string {
	$value = $_COOKIE[ 'dg_recovery_recipient_' . COOKIEHASH ] ?? '';
	if ( ! is_string( $value ) ) {
		return '';
	}
	$parts = explode( '.', $value, 2 );
	if ( count( $parts ) !== 2 || ! hash_equals( hash_hmac( 'sha256', $parts[0], wp_salt( 'auth' ) ), $parts[1] ) ) {
		return '';
	}
	$identifier = base64_decode( $parts[0], true );
	return is_string( $identifier ) && strlen( $identifier ) <= 254 ? $identifier : '';
}

/** Validate the cookie on every render and submission, including key expiry. */
function dg_password_recovery_user() {
	$name = dg_password_recovery_cookie_name();
	$cookie = isset( $_COOKIE[ $name ] ) && is_string( $_COOKIE[ $name ] ) ? wp_unslash( $_COOKIE[ $name ] ) : '';
	$parts = explode( ':', $cookie, 2 );
	if ( count( $parts ) !== 2 || '' === $parts[0] || '' === $parts[1] ) {
		return new WP_Error( 'invalid_key', __( 'This reset link is invalid or has expired. Please request a new one.', 'dragon-glow' ) );
	}
	return check_password_reset_key( $parts[1], $parts[0] );
}

/** Use the branded reset screen in the core recovery notification. */
function dg_password_recovery_email( string $message, string $key, string $user_login, WP_User $user ): string {
	$url = add_query_arg( array( 'key' => $key, 'login' => $user_login ), dg_password_recovery_url( 'reset-password' ) );
	return sprintf(
		/* translators: 1: Site name, 2: Username, 3: Password reset URL. */
		__( "A password reset was requested for your %1\$s account.\n\nUsername: %2\$s\n\nTo choose a new password, open this link:\n%3\$s\n\nIf you did not request this, you can ignore this email. Your password will remain unchanged.\n", 'dragon-glow' ),
		wp_specialchars_decode( get_option( 'blogname' ), ENT_QUOTES ), $user_login, $url
	);
}

/** Render the recovery notification as HTML while preserving the core mail contract. */
function dg_password_recovery_email_html( array $email, string $key, string $user_login, WP_User $user ): array {
	$stylesheet = get_theme_file_path( '/assets/css/email-password-reset.css' );
	$email_css = is_readable( $stylesheet ) ? file_get_contents( $stylesheet ) : '';
	$context = array(
		'email_css'  => is_string( $email_css ) ? $email_css : '',
		'site_name'  => wp_specialchars_decode( get_option( 'blogname' ), ENT_QUOTES ),
		'user_login' => $user_login,
		'reset_url'  => add_query_arg( array( 'key' => $key, 'login' => $user_login ), dg_password_recovery_url( 'reset-password' ) ),
	);
	ob_start();
	get_template_part( 'template-parts/emails/password-reset', null, $context );
	$email['message'] = (string) ob_get_clean();
	$email['headers'] = 'Content-Type: text/html; charset=UTF-8';
	return $email;
}

/**
 * Route only this recovery message through the site's transactional transport.
 * Core still creates the key, applies its mail filters, and reports delivery errors.
 *
 * @param null|bool $sent Existing mail short-circuit result.
 * @param array     $mail Final WordPress mail arguments.
 * @return null|bool
 */
function dg_password_recovery_transport( $sent, array $mail ) {
	if ( null !== $sent ) {
		return $sent;
	}
	if ( ! function_exists( 'dg_send_brevo_email' ) ) {
		return false;
	}
	$to = $mail['to'] ?? '';
	if ( is_array( $to ) ) {
		if ( 1 !== count( $to ) ) {
			return false;
		}
		$to = reset( $to );
	}
	if ( ! is_string( $to ) || ! is_email( $to ) ) {
		return false;
	}
	return dg_send_brevo_email( array(
		'to_email'   => $to,
		'subject'    => $mail['subject'],
		'html_body'  => false !== stripos( implode( "\n", (array) ( $mail['headers'] ?? array() ) ), 'text/html' ) ? $mail['message'] : nl2br( esc_html( $mail['message'] ) ),
		'from_email' => (string) apply_filters( 'dg_password_recovery_from_email', apply_filters( 'dg_careers_from_email', 'anhthuymaiphuong698@gmail.com' ) ),
		'from_name'  => wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ),
	) );
}

/** Return request-local feedback without exposing credentials in URLs. */
function dg_password_recovery_feedback(): array {
	return $GLOBALS['dg_password_recovery_feedback'] ?? array( 'error' => '', 'sent' => false, 'identifier' => '' );
}

/** Dispatch recovery requests before the login route redirects or output. */
function dg_password_recovery_dispatch(): void {
	if ( ! dg_is_woocommerce_active() || ! is_account_page() ) {
		return;
	}

	// Existing WooCommerce reset links remain valid after this feature is deployed.
	if ( 'lost-password' === dg_current_account_endpoint() ) {
		$args = array();
		if ( isset( $_GET['key'], $_GET['id'] ) && is_string( $_GET['key'] ) && is_string( $_GET['id'] ) ) {
			$user = get_user_by( 'id', absint( $_GET['id'] ) );
			if ( $user ) {
				$args = array( 'key' => sanitize_text_field( wp_unslash( $_GET['key'] ) ), 'login' => $user->user_login );
			}
		}
		wp_safe_redirect( add_query_arg( $args, dg_password_recovery_url( $args ? 'reset-password' : 'forgot-password' ) ) );
		exit;
	}

	$view = dg_password_recovery_view();
	if ( '' === $view || ! get_query_var( 'dg_login' ) ) {
		return;
	}
	nocache_headers();
	header( 'Referrer-Policy: no-referrer' );
	header( 'X-Robots-Tag: noindex, nofollow', true );

	if ( 'reset-password' === $view && isset( $_GET['key'], $_GET['login'] ) ) {
		$key = is_string( $_GET['key'] ) ? sanitize_text_field( wp_unslash( $_GET['key'] ) ) : '';
		$login = is_string( $_GET['login'] ) ? wp_unslash( $_GET['login'] ) : '';
		$user = check_password_reset_key( $key, $login );
		dg_password_recovery_cookie( is_wp_error( $user ) ? '' : $user->user_login . ':' . $key );
		// Remove the key before rendering resources or accepting password input.
		wp_safe_redirect( dg_password_recovery_url( 'reset-password' ) );
		exit;
	}

	if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
		return;
	}
	$feedback = array( 'error' => '', 'sent' => false, 'identifier' => '' );
	$nonce = isset( $_POST['dg_recovery_nonce'] ) && is_string( $_POST['dg_recovery_nonce'] ) ? sanitize_text_field( wp_unslash( $_POST['dg_recovery_nonce'] ) ) : '';
	if ( ! wp_verify_nonce( $nonce, 'dg_password_recovery_' . $view ) ) {
		$feedback['error'] = __( 'Your session has expired. Please reload this page and try again.', 'dragon-glow' );
	} elseif ( in_array( $view, array( 'forgot-password', 'check-email' ), true ) ) {
		$identifier = 'check-email' === $view ? dg_password_recovery_recipient() : ( isset( $_POST['user_login'] ) && is_string( $_POST['user_login'] ) ? trim( wp_unslash( $_POST['user_login'] ) ) : '' );
		$feedback['identifier'] = $identifier;
		if ( '' === $identifier || strlen( $identifier ) > 254 ) {
			$feedback['error'] = __( 'Please enter your email address or username.', 'dragon-glow' );
		} else {
			add_filter( 'retrieve_password_message', 'dg_password_recovery_email', 10, 4 );
			add_filter( 'retrieve_password_notification_email', 'dg_password_recovery_email_html', 20, 4 );
			add_filter( 'pre_wp_mail', 'dg_password_recovery_transport', 20, 2 );
			try {
				$result = retrieve_password( $identifier );
			} finally {
				remove_filter( 'pre_wp_mail', 'dg_password_recovery_transport', 20 );
				remove_filter( 'retrieve_password_notification_email', 'dg_password_recovery_email_html', 20 );
				remove_filter( 'retrieve_password_message', 'dg_password_recovery_email', 10 );
			}
			// Unknown accounts get the same confirmation as known accounts.
			$unknown = is_wp_error( $result ) && ! array_diff( $result->get_error_codes(), array( 'invalid_email', 'invalidcombo' ) );
			if ( ! is_wp_error( $result ) || $unknown ) {
				dg_password_recovery_remember( $identifier );
				$url = dg_password_recovery_url( 'check-email' );
				wp_safe_redirect( 'check-email' === $view ? add_query_arg( 'resent', '1', $url ) : $url );
				exit;
			} else {
				// Log codes only: never log email addresses, reset keys, or mail bodies.
				error_log( '[Dragon Glow] Password recovery failed: ' . implode( ', ', array_map( 'sanitize_key', $result->get_error_codes() ) ) );
				$feedback['error'] = __( 'We could not send the reset email right now. Please try again later or contact our concierge.', 'dragon-glow' );
			}
		}
	} elseif ( 'reset-password' === $view ) {
		$user = dg_password_recovery_user();
		$password = isset( $_POST['password_1'] ) && is_string( $_POST['password_1'] ) ? wp_unslash( $_POST['password_1'] ) : '';
		$confirmation = isset( $_POST['password_2'] ) && is_string( $_POST['password_2'] ) ? wp_unslash( $_POST['password_2'] ) : '';
		$errors = new WP_Error();
		if ( is_wp_error( $user ) ) {
			$feedback['error'] = __( 'This reset link is invalid or has expired. Please request a new one.', 'dragon-glow' );
		} elseif ( strlen( $password ) > 4096 || '' === trim( $password ) ) {
			$feedback['error'] = __( 'Please enter a new password of no more than 4096 bytes.', 'dragon-glow' );
		} elseif ( $password !== $confirmation ) {
			$feedback['error'] = __( 'The passwords do not match.', 'dragon-glow' );
		} else {
			foreach ( dg_register_password_problems( $password ) as $problem ) {
				$errors->add( $problem['code'], $problem['message'] );
			}
			do_action( 'validate_password_reset', $errors, $user );
			if ( $errors->has_errors() ) {
				$feedback['error'] = implode( ' ', $errors->get_error_messages() );
			} else {
				reset_password( $user, $password );
				dg_password_recovery_cookie( '' );
				wp_safe_redirect( dg_password_recovery_url( 'reset-complete' ) );
				exit;
			}
		}
	}
	$GLOBALS['dg_password_recovery_feedback'] = $feedback;
}
add_action( 'template_redirect', 'dg_password_recovery_dispatch', 0 );

/** Data for the recovery panel; templates only bind and render. */
function dg_password_recovery_data(): array {
	$view = dg_password_recovery_view();
	$feedback = dg_password_recovery_feedback();
	$invalid = 'reset-password' === $view && is_wp_error( dg_password_recovery_user() );
	$data = array(
		'view' => $view,
		'error' => $feedback['error'],
		'identifier' => $feedback['identifier'],
		'sent' => 'check-email' === $view,
		'can_resend' => '' !== dg_password_recovery_recipient(),
		'resent' => 'check-email' === $view && isset( $_GET['resent'] ) && '1' === $_GET['resent'],
		'invalid' => $invalid,
		'complete' => 'reset-complete' === $view,
		'action' => dg_password_recovery_url( $view ),
		'back_url' => dg_login_url(),
		'new_link_url' => dg_password_recovery_url(),
		'title' => __( 'Forgot Your Password?', 'dragon-glow' ),
		'description' => __( 'Enter the email address associated with your account. We will send you a secure link to choose a new password.', 'dragon-glow' ),
		'icon' => 'lock',
	);
	if ( $invalid ) {
		$data['title'] = __( 'Request a New Link', 'dragon-glow' );
		$data['description'] = __( 'This reset link is invalid, has expired, or has already been used. Request a new link to securely reset your password.', 'dragon-glow' );
		$data['icon'] = 'link_off';
	} elseif ( $data['complete'] ) {
		$data['title'] = __( 'Password Updated', 'dragon-glow' );
		$data['description'] = __( 'Your password has been changed successfully. You can now sign in with your new password.', 'dragon-glow' );
		$data['icon'] = 'verified_user';
	} elseif ( $data['sent'] ) {
		$data['title'] = __( 'Check Your Email', 'dragon-glow' );
		$data['description'] = $data['resent'] && '' === $data['error']
			? __( 'Your request has been submitted again. If an account matches your details, you will receive a new password reset email. Use the link in the most recent email.', 'dragon-glow' )
			: __( 'If an account matches the details you entered, you will receive a password reset email. Check your spam folder too. You can request another email below.', 'dragon-glow' );
		$data['icon'] = 'mark_email_read';
	} elseif ( 'reset-password' === $view ) {
		$data['title'] = __( 'Choose a New Password', 'dragon-glow' );
		$data['description'] = __( 'Create a strong, unique password to protect your Dragon Glow account.', 'dragon-glow' );
	}
	return apply_filters( 'dg_password_recovery_data', $data );
}
