<?php
/**
 * Template part — Careers / Approval Page
 *
 * Được route từ inc/approval-handler.php khi URL chứa ?dg_action=approve|reject&token=…
 * HR mở trang này → điền form → POST lại → hệ thống gửi email cho khách.
 *
 * Style khớp với brand Dragon Glow (Geist, neutral + gold accent).
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;
?>
<main class="dg-approval" id="main-content">

<?php if ( ! $dg_payload ) : ?>
	<p class="dg-approval-eyebrow">Decision</p>
	<h1 class="dg-approval-title dg-approval-title--expired">This link has expired.</h1>
	<div class="dg-approval-banner dg-approval-banner--err">
		<?php esc_html_e( 'This approval link is invalid or has already been used. If you still need to follow up on this application, please reply directly to the original email.', 'dragon-glow' ); ?>
	</div>

<?php else : ?>
	<p class="dg-approval-eyebrow">
		<?php echo 'approve' === $dg_action ? esc_html__( 'Approve candidate', 'dragon-glow' ) : esc_html__( 'Reject candidate', 'dragon-glow' ); ?>
	</p>
	<h1 class="dg-approval-title dg-approval-title--action">
		<?php echo 'approve' === $dg_action ? esc_html__( 'Approve & schedule interview', 'dragon-glow' ) : esc_html__( 'Send rejection', 'dragon-glow' ); ?>
	</h1>

	<div class="dg-approval-card">
		<dl class="dg-approval-summary">
			<dt><?php esc_html_e( 'Role', 'dragon-glow' ); ?></dt><dd><?php echo esc_html( $dg_payload['role'] ); ?></dd>
			<dt><?php esc_html_e( 'Name', 'dragon-glow' ); ?></dt><dd><?php echo esc_html( $dg_payload['name'] ); ?></dd>
			<dt><?php esc_html_e( 'Email', 'dragon-glow' ); ?></dt><dd><a href="mailto:<?php echo esc_attr( $dg_payload['email'] ); ?>" class="dg-approval__email"><?php echo esc_html( $dg_payload['email'] ); ?></a></dd>
			<?php if ( ! empty( $dg_payload['phone'] ) ) : ?>
				<dt><?php esc_html_e( 'Phone', 'dragon-glow' ); ?></dt><dd><?php echo esc_html( $dg_payload['phone'] ); ?></dd>
			<?php endif; ?>
			<?php if ( ! empty( $dg_payload['linkedin'] ) ) : ?>
				<dt><?php esc_html_e( 'LinkedIn', 'dragon-glow' ); ?></dt><dd><?php echo esc_html( $dg_payload['linkedin'] ); ?></dd>
			<?php endif; ?>
			<?php if ( ! empty( $dg_payload['note'] ) ) : ?>
				<dt><?php esc_html_e( 'Note', 'dragon-glow' ); ?></dt><dd><?php echo nl2br( esc_html( $dg_payload['note'] ) ); ?></dd>
			<?php endif; ?>
		</dl>

		<?php if ( $dg_processed && $dg_processed['ok'] ) : ?>
			<div class="dg-approval-banner dg-approval-banner--ok">
				<?php echo esc_html( $dg_processed['message'] ); ?>
				<?php esc_html_e( 'You can close this page. The decision has been recorded.', 'dragon-glow' ); ?>
			</div>

		<?php elseif ( $dg_processed && ! $dg_processed['ok'] ) : ?>
			<div class="dg-approval-banner dg-approval-banner--err">
				<?php echo esc_html( $dg_processed['message'] ); ?>
			</div>
			<?php
		endif;

		if ( ! $dg_processed ) :
			if ( 'approve' === $dg_action ) : ?>
				<form method="post" novalidate>
					<?php wp_nonce_field( 'dg_approval_decision_approve', 'dg_approval_nonce' ); ?>
					<input type="hidden" name="dg_approval_submit" value="1">

					<div class="dg-approval-grid">
						<div class="dg-approval-form-field">
							<label class="dg-approval-label" for="dg_interview_date"><?php esc_html_e( 'Date', 'dragon-glow' ); ?></label>
							<input class="dg-approval-input" type="date" name="dg_interview_date" id="dg_interview_date" required>
						</div>
						<div class="dg-approval-form-field">
							<label class="dg-approval-label" for="dg_interview_time"><?php esc_html_e( 'Time', 'dragon-glow' ); ?></label>
							<input class="dg-approval-input" type="time" name="dg_interview_time" id="dg_interview_time" required>
						</div>
					</div>

					<div class="dg-approval-form-field">
						<label class="dg-approval-label" for="dg_interview_duration"><?php esc_html_e( 'Duration (minutes)', 'dragon-glow' ); ?></label>
						<input class="dg-approval-input" type="number" name="dg_interview_duration" id="dg_interview_duration" value="45" min="15" max="240" step="15">
					</div>

					<div class="dg-approval-form-field">
						<label class="dg-approval-label" for="dg_interview_location"><?php esc_html_e( 'Location or video link', 'dragon-glow' ); ?></label>
						<input class="dg-approval-input" type="text" name="dg_interview_location" id="dg_interview_location" required placeholder="<?php esc_attr_e( 'New York studio, 5th Ave — or https://meet.example.com/abc', 'dragon-glow' ); ?>">
					</div>

					<div class="dg-approval-form-field">
						<label class="dg-approval-label" for="dg_interview_message"><?php esc_html_e( 'Personal note (optional)', 'dragon-glow' ); ?></label>
						<textarea class="dg-approval-textarea" name="dg_interview_message" id="dg_interview_message" placeholder="<?php esc_attr_e( 'Anything you would like the candidate to know before the interview.', 'dragon-glow' ); ?>"></textarea>
					</div>

					<div class="dg-approval-actions">
						<button type="submit" class="dg-approval-btn is-primary">
							<?php esc_html_e( 'Send interview invitation', 'dragon-glow' ); ?>
						</button>
					</div>
				</form>

			<?php else : ?>
				<form method="post" novalidate>
					<?php wp_nonce_field( 'dg_approval_decision_reject', 'dg_approval_nonce' ); ?>
					<input type="hidden" name="dg_approval_submit" value="1">

					<div class="dg-approval-form-field">
						<label class="dg-approval-label" for="dg_reject_reason"><?php esc_html_e( 'Reason (optional, included in the email)', 'dragon-glow' ); ?></label>
						<textarea class="dg-approval-textarea" name="dg_reject_reason" id="dg_reject_reason" placeholder="<?php esc_attr_e( 'We will be transparent — share as much as feels appropriate.', 'dragon-glow' ); ?>"></textarea>
					</div>

					<div class="dg-approval-actions">
						<button type="submit" class="dg-approval-btn is-primary">
							<?php esc_html_e( 'Send rejection', 'dragon-glow' ); ?>
						</button>
					</div>
				</form>
			<?php endif;
		endif; ?>
	</div>

	<p class="dg-approval__note">
		<?php esc_html_e( 'Reply directly to the candidate email is not required — the system sends the message for you once you submit.', 'dragon-glow' ); ?>
	</p>

<?php endif; ?>

</main>
