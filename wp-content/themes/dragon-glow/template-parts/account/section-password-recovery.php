<?php
/**
 * Public password recovery panel in the login layout.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;
?>
<section class="dg-recovery<?php echo $args['sent'] ? ' dg-recovery--sent' : ''; ?>" aria-labelledby="dg-recovery-title">
	<header class="dg-login__head">
		<?php if ( ! in_array( $args['view'], array( 'forgot-password', 'reset-password' ), true ) && ! $args['invalid'] && ! $args['sent'] ) : ?>
			<span class="material-symbols-outlined dg-recovery__icon" aria-hidden="true"><?php echo esc_html( $args['icon'] ); ?></span>
		<?php endif; ?>
		<div class="dg-login__eyebrow-row">
			<span class="dg-login__eyebrow-line" aria-hidden="true"></span>
			<span class="dg-account-auth__eyebrow"><?php esc_html_e( 'Account Recovery', 'dragon-glow' ); ?></span>
			<span class="dg-login__eyebrow-line" aria-hidden="true"></span>
		</div>
		<h1 class="dg-login__title" id="dg-recovery-title"><?php echo esc_html( $args['title'] ); ?></h1>
		<span class="dg-account-auth__title-rule" aria-hidden="true"></span>
		<p class="dg-login__sub"<?php echo $args['sent'] || $args['complete'] ? ' role="status"' : ''; ?>><?php echo esc_html( $args['description'] ); ?></p>
	</header>

	<?php if ( '' !== $args['error'] ) : ?>
		<div class="dg-login__summary" role="alert" tabindex="-1" data-recovery-error>
			<span class="material-symbols-outlined" aria-hidden="true">error</span>
			<p><?php echo esc_html( $args['error'] ); ?></p>
		</div>
	<?php endif; ?>

	<?php if ( $args['invalid'] ) : ?>
		<a class="dg-login__submit" href="<?php echo esc_url( $args['new_link_url'] ); ?>" data-dg-loading-link>
			<span class="material-symbols-outlined" aria-hidden="true">mail</span>
			<span><?php esc_html_e( 'Request a New Link', 'dragon-glow' ); ?></span>
		</a>
	<?php elseif ( ! $args['sent'] && ! $args['complete'] ) : ?>
		<form method="post" action="<?php echo esc_url( $args['action'] ); ?>" class="dg-account-form dg-recovery__form" data-dg-loading-form>
			<?php wp_nonce_field( 'dg_password_recovery_' . $args['view'], 'dg_recovery_nonce' ); ?>
			<?php if ( 'forgot-password' === $args['view'] ) : ?>
				<div class="dg-account-field">
					<label for="dg-recovery-identity"><?php esc_html_e( 'Email Address', 'dragon-glow' ); ?></label>
					<div class="dg-account-field__wrap">
						<span class="material-symbols-outlined dg-account-field__icon" aria-hidden="true">mail</span>
						<input class="dg-account-field__input dg-account-field__input--icon" id="dg-recovery-identity" name="user_login" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254" value="<?php echo esc_attr( $args['identifier'] ); ?>" required>
					</div>
				</div>
			<?php else : ?>
				<div class="dg-account-field">
					<label for="dg-recovery-password"><?php esc_html_e( 'New Password', 'dragon-glow' ); ?></label>
					<div class="dg-account-field__wrap">
						<span class="material-symbols-outlined dg-account-field__icon" aria-hidden="true">key</span>
						<input class="dg-account-field__input dg-account-field__input--icon" id="dg-recovery-password" name="password_1" type="password" autocomplete="new-password" minlength="12" maxlength="4096" aria-describedby="dg-recovery-rules" required>
						<button type="button" class="dg-account-field__toggle" aria-label="<?php esc_attr_e( 'Show password', 'dragon-glow' ); ?>" data-label-hide="<?php esc_attr_e( 'Show password', 'dragon-glow' ); ?>" data-label-show="<?php esc_attr_e( 'Hide password', 'dragon-glow' ); ?>" data-dg-toggle-password="#dg-recovery-password"><span class="material-symbols-outlined" aria-hidden="true">visibility</span></button>
					</div>
					<p class="dg-recovery__hint" id="dg-recovery-rules"><?php esc_html_e( 'Use at least 12 characters, including uppercase and lowercase letters, a number, and a symbol.', 'dragon-glow' ); ?></p>
				</div>
				<div class="dg-account-field">
					<label for="dg-recovery-confirm"><?php esc_html_e( 'Confirm New Password', 'dragon-glow' ); ?></label>
					<div class="dg-account-field__wrap">
						<span class="material-symbols-outlined dg-account-field__icon" aria-hidden="true">lock</span>
						<input class="dg-account-field__input dg-account-field__input--icon" id="dg-recovery-confirm" name="password_2" type="password" autocomplete="new-password" minlength="12" maxlength="4096" required>
						<button type="button" class="dg-account-field__toggle" aria-label="<?php esc_attr_e( 'Show password', 'dragon-glow' ); ?>" data-label-hide="<?php esc_attr_e( 'Show password', 'dragon-glow' ); ?>" data-label-show="<?php esc_attr_e( 'Hide password', 'dragon-glow' ); ?>" data-dg-toggle-password="#dg-recovery-confirm"><span class="material-symbols-outlined" aria-hidden="true">visibility</span></button>
					</div>
				</div>
			<?php endif; ?>
			<button type="submit" class="dg-login__submit"<?php if ( 'forgot-password' === $args['view'] ) : ?> data-dg-loading-label="<?php esc_attr_e( 'Sending Reset Link…', 'dragon-glow' ); ?>"<?php endif; ?>>
				<span class="dg-login__submit-frame" aria-hidden="true"></span>
				<span class="material-symbols-outlined" aria-hidden="true" data-dg-loading-icon><?php echo 'forgot-password' === $args['view'] ? 'mail' : 'lock'; ?></span>
				<span data-dg-loading-text><?php echo 'forgot-password' === $args['view'] ? esc_html__( 'Send Reset Link', 'dragon-glow' ) : esc_html__( 'Save New Password', 'dragon-glow' ); ?></span>
			</button>
		</form>
	<?php endif; ?>

	<div class="dg-recovery__actions">
		<?php if ( $args['sent'] && $args['can_resend'] ) : ?>
			<form method="post" action="<?php echo esc_url( $args['action'] ); ?>" class="dg-recovery__resend-form" data-dg-loading-form>
				<?php wp_nonce_field( 'dg_password_recovery_check-email', 'dg_recovery_nonce' ); ?>
				<button type="submit" class="dg-login__submit dg-recovery__resend-button" data-dg-loading-label="<?php esc_attr_e( 'Resending Email…', 'dragon-glow' ); ?>">
					<span class="material-symbols-outlined dg-loading-icon--pending" aria-hidden="true" data-dg-loading-icon></span>
					<span data-dg-loading-text><?php esc_html_e( 'Resend Email', 'dragon-glow' ); ?></span>
				</button>
			</form>
		<?php endif; ?>
		<?php if ( $args['sent'] ) : ?>
			<p class="dg-recovery__back">
				<a class="dg-account-form__link dg-recovery__back-link dg-recovery__back-link--alternate" href="<?php echo esc_url( $args['new_link_url'] ); ?>" data-dg-loading-link data-dg-loading-label="<?php esc_attr_e( 'Opening Email Form…', 'dragon-glow' ); ?>">
					<span class="material-symbols-outlined dg-recovery__back-icon" aria-hidden="true" data-dg-loading-icon>alternate_email</span>
					<span data-dg-loading-text><?php esc_html_e( 'Try another email', 'dragon-glow' ); ?></span>
				</a>
			</p>
		<?php endif; ?>
		<p class="dg-recovery__back">
			<a class="dg-account-form__link dg-recovery__back-link dg-recovery__back-link--return<?php echo $args['sent'] ? ' dg-recovery__back-link--primary' : ''; ?>" href="<?php echo esc_url( $args['back_url'] ); ?>" data-dg-loading-link data-dg-loading-label="<?php esc_attr_e( 'Returning to Sign In…', 'dragon-glow' ); ?>">
				<span class="material-symbols-outlined dg-recovery__back-icon" aria-hidden="true" data-dg-loading-icon>arrow_back</span>
				<span data-dg-loading-text><?php esc_html_e( 'Back to Sign In', 'dragon-glow' ); ?></span>
			</a>
		</p>
	</div>
</section>
