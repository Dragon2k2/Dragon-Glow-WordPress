<?php
/**
 * Branded password reset notification with a dedicated email stylesheet.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;
?>
<!DOCTYPE html>
<html lang="<?php echo esc_attr( get_locale() ); ?>">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title><?php esc_html_e( 'Reset Your Password', 'dragon-glow' ); ?></title>
	<style type="text/css"><?php echo $args['email_css']; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Trusted local stylesheet, loaded by the recovery renderer. ?></style>
</head>
<body class="dg-reset-email">
	<div class="dg-reset-email__preheader"><?php esc_html_e( 'A secure link to reset your Dragon Glow password.', 'dragon-glow' ); ?></div>
	<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f0e7">
		<tr><td align="center" class="dg-reset-email__outer">
			<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="dg-reset-email__container">
				<tr><td align="center" class="dg-reset-email__header">
					<p class="dg-reset-email__brand"><?php echo esc_html( $args['site_name'] ); ?></p>
					<p class="dg-reset-email__tagline"><?php esc_html_e( 'LUXURY SKINCARE · MEMBER CARE', 'dragon-glow' ); ?></p>
				</td></tr>
				<tr><td bgcolor="#fffdf8" class="dg-reset-email__card">
					<p class="dg-reset-email__eyebrow"><?php esc_html_e( 'ACCOUNT RECOVERY', 'dragon-glow' ); ?></p>
					<h1 class="dg-reset-email__title"><?php esc_html_e( 'A fresh start, securely.', 'dragon-glow' ); ?></h1>
					<p class="dg-reset-email__greeting">
						<?php /* translators: %s: Account username. */ printf( esc_html__( 'Hello %s,', 'dragon-glow' ), esc_html( $args['user_login'] ) ); ?>
					</p>
					<p class="dg-reset-email__intro">
						<?php /* translators: %s: Site name. */ printf( esc_html__( 'We received a request to reset the password for your %s account. Use the button below to choose a new password.', 'dragon-glow' ), esc_html( $args['site_name'] ) ); ?>
					</p>
					<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
						<tr><td align="center" bgcolor="#916b13" class="dg-reset-email__button-cell">
							<a href="<?php echo esc_url( $args['reset_url'] ); ?>" class="dg-reset-email__button"><?php esc_html_e( 'Reset Password', 'dragon-glow' ); ?></a>
						</td></tr>
					</table>
					<p class="dg-reset-email__notice"><?php esc_html_e( 'Did not request this? You can safely ignore this email. Your password will remain unchanged until you choose a new one.', 'dragon-glow' ); ?></p>
					<p class="dg-reset-email__fallback-label"><?php esc_html_e( 'If the button does not work, copy and paste this link into your browser:', 'dragon-glow' ); ?></p>
					<p class="dg-reset-email__fallback">
						<a href="<?php echo esc_url( $args['reset_url'] ); ?>" class="dg-reset-email__link"><?php echo esc_html( $args['reset_url'] ); ?></a>
					</p>
				</td></tr>
				<tr><td align="center" class="dg-reset-email__footer">
					<p class="dg-reset-email__sender">
						<?php /* translators: %s: Site name. */ printf( esc_html__( 'Sent by %s to help you access your account.', 'dragon-glow' ), esc_html( $args['site_name'] ) ); ?>
					</p>
					<p class="dg-reset-email__security"><?php esc_html_e( 'For your security, do not forward this email or share this link.', 'dragon-glow' ); ?></p>
				</td></tr>
			</table>
		</td></tr>
	</table>
</body>
</html>
