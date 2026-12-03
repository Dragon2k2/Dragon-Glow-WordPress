<?php
/**
 * Account avatars: authenticated uploads and WordPress avatar integration.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/**
 * Use the account's uploaded image for avatar requests made with a user ID.
 *
 * @param array $args Avatar arguments.
 * @param mixed $id_or_email Avatar identifier.
 * @return array
 */
function dg_account_avatar_data( array $args, $id_or_email ): array {
	$user_id = $id_or_email instanceof WP_User ? $id_or_email->ID : ( is_numeric( $id_or_email ) ? (int) $id_or_email : 0 );
	if ( $user_id <= 0 ) {
		return $args;
	}

	$attachment_id = (int) get_user_meta( $user_id, 'dg_avatar_id', true );
	if ( $attachment_id <= 0 || (int) get_post_meta( $attachment_id, '_dg_avatar_owner', true ) !== $user_id ) {
		return $args;
	}
	$url = wp_get_attachment_image_url( $attachment_id, 'full' );
	if ( $url ) {
		$args['url']          = $url;
		$args['found_avatar'] = true;
	}
	return $args;
}
add_filter( 'get_avatar_data', 'dg_account_avatar_data', 10, 2 );

/**
 * Store a validated image for the signed-in account only.
 *
 * @return void
 */
function dg_ajax_update_account_avatar(): void {
	if ( ! is_user_logged_in() ) {
		wp_send_json_error( array( 'message' => __( 'Please sign in again to change your photo.', 'dragon-glow' ) ), 401 );
	}
	check_ajax_referer( 'dg_account_avatar', 'nonce' );
	$user_id = get_current_user_id();
	if ( ! current_user_can( 'edit_user', $user_id ) ) {
		wp_send_json_error( array( 'message' => __( 'You cannot update this account.', 'dragon-glow' ) ), 403 );
	}

	if ( isset( $_POST['remove_avatar'] ) && '1' === $_POST['remove_avatar'] ) {
		$old_id = (int) get_user_meta( $user_id, 'dg_avatar_id', true );
		if ( $old_id > 0 && ! delete_user_meta( $user_id, 'dg_avatar_id', $old_id ) ) {
			wp_send_json_error( array( 'message' => __( 'Your photo could not be removed. Please try again.', 'dragon-glow' ) ), 500 );
		}
		// Never delete attachments belonging to another user or another feature.
		if ( $old_id > 0 && (int) get_post_meta( $old_id, '_dg_avatar_owner', true ) === $user_id ) {
			wp_delete_attachment( $old_id, true );
		}
		wp_send_json_success(
			array(
				'url'     => esc_url_raw( get_avatar_url( $user_id, array( 'size' => 96 ) ) ),
				'message' => __( 'Your profile photo has been removed.', 'dragon-glow' ),
			)
		);
	}

	$file = $_FILES['avatar'] ?? null; // phpcs:ignore WordPress.Security.NonceVerification.Missing -- Nonce checked above.
	if ( ! is_array( $file ) || ! isset( $file['error'], $file['size'], $file['tmp_name'], $file['name'] ) ||
		! is_int( $file['error'] ) || UPLOAD_ERR_OK !== $file['error'] ||
		! is_string( $file['tmp_name'] ) || ! is_string( $file['name'] ) || ! is_numeric( $file['size'] ) ||
		! is_uploaded_file( $file['tmp_name'] ) ) {
		wp_send_json_error( array( 'message' => __( 'The photo could not be uploaded. Please choose it again.', 'dragon-glow' ) ), 400 );
	}

	$max_bytes = min( 3 * MB_IN_BYTES, wp_max_upload_size() );
	$bytes     = filesize( $file['tmp_name'] );
	if ( false === $bytes || $bytes <= 0 || $bytes > $max_bytes ) {
		wp_send_json_error( array( 'message' => __( 'Please choose a photo within the upload size limit.', 'dragon-glow' ) ), 400 );
	}

	$mimes = array( 'jpg|jpeg|jpe' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp' );
	$type  = wp_check_filetype_and_ext( $file['tmp_name'], $file['name'], $mimes );
	$image = wp_getimagesize( $file['tmp_name'] );
	if ( empty( $type['ext'] ) || empty( $type['type'] ) || ! $image ||
		! in_array( $image['mime'], $mimes, true ) || $image['mime'] !== $type['type'] ||
		$image[0] > 4096 || $image[1] > 4096 ) {
		wp_send_json_error( array( 'message' => __( 'Choose a JPG, PNG or WebP photo up to 4096 × 4096 pixels.', 'dragon-glow' ) ), 400 );
	}

	// Customers need no general Media Library upload capability.
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$file['name'] = 'account-photo-' . wp_generate_uuid4() . '.' . $type['ext'];
	$upload       = wp_handle_upload( $file, array( 'test_form' => false, 'mimes' => $mimes ) );
	if ( isset( $upload['error'] ) ) {
		wp_send_json_error( array( 'message' => __( 'The photo could not be saved. Please try again.', 'dragon-glow' ) ), 500 );
	}

	// Re-encode the image and discard the original metadata before publishing it.
	$editor = wp_get_image_editor( $upload['file'] );
	$result = is_wp_error( $editor ) ? $editor : $editor->resize( min( 512, $image[0], $image[1] ), min( 512, $image[0], $image[1] ), true );
	if ( ! is_wp_error( $result ) ) {
		$result = $editor->save( $upload['file'], $type['type'] );
	}
	if ( is_wp_error( $result ) ) {
		wp_delete_file( $upload['file'] );
		wp_send_json_error( array( 'message' => __( 'This photo could not be processed. Please try another image.', 'dragon-glow' ) ), 400 );
	}

	$attachment_id = wp_insert_attachment(
		array(
			'post_mime_type' => $type['type'],
			'post_title'     => __( 'Account photo', 'dragon-glow' ),
			'post_status'    => 'inherit',
			'post_author'    => $user_id,
		),
		$upload['file'],
		0,
		true
	);
	if ( is_wp_error( $attachment_id ) ) {
		wp_delete_file( $upload['file'] );
		wp_send_json_error( array( 'message' => __( 'The photo could not be saved. Please try again.', 'dragon-glow' ) ), 500 );
	}
	// Avatars use the full 512px image; avoid generating every shop/blog size.
	$skip_sizes = static function ( array $sizes, array $metadata, int $image_id ) use ( $attachment_id ): array {
		return $image_id === $attachment_id ? array() : $sizes;
	};
	add_filter( 'intermediate_image_sizes_advanced', $skip_sizes, PHP_INT_MAX, 3 );
	try {
		wp_update_attachment_metadata( $attachment_id, wp_generate_attachment_metadata( $attachment_id, $upload['file'] ) );
	} finally {
		remove_filter( 'intermediate_image_sizes_advanced', $skip_sizes, PHP_INT_MAX );
	}
	update_post_meta( $attachment_id, '_dg_avatar_owner', $user_id );
	$old_id = (int) get_user_meta( $user_id, 'dg_avatar_id', true );
	if ( ! update_user_meta( $user_id, 'dg_avatar_id', $attachment_id ) ) {
		wp_delete_attachment( $attachment_id, true );
		wp_send_json_error( array( 'message' => __( 'The photo could not be saved. Please try again.', 'dragon-glow' ) ), 500 );
	}

	// Delete only previous uploads owned and created by this feature.
	if ( $old_id > 0 && $old_id !== $attachment_id && (int) get_post_meta( $old_id, '_dg_avatar_owner', true ) === $user_id ) {
		wp_delete_attachment( $old_id, true );
	}
	wp_send_json_success(
		array(
			'url'     => esc_url_raw( wp_get_attachment_image_url( $attachment_id, 'full' ) ),
			'message' => __( 'Your profile photo has been updated.', 'dragon-glow' ),
		)
	);
}
add_action( 'wp_ajax_dg_update_account_avatar', 'dg_ajax_update_account_avatar' );
