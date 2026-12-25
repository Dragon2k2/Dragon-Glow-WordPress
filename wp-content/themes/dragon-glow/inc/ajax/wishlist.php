<?php
/**
 * Dragon Glow — AJAX: Wishlist
 *
 * Single source of truth for wishlist mutations from the front-end.
 *
 * Actions:
 *   wp_ajax_dg_wishlist_toggle        — toggle a single product in/out.
 *   wp_ajax_dg_wishlist_remove_many   — bulk remove a list of product IDs.
 *   wp_ajax_dg_wishlist_add_to_cart   — add selected simple products to cart.
 *   wp_ajax_dg_wishlist_clear         — empty the entire wishlist.
 *   wp_ajax_dg_wishlist_count         — return the current count for the
 *                                       header badge refresh.
 *   wp_ajax_dg_wishlist_share         — record that a wishlist was shared via
 *                                       email and email the link to the user.
 *
 * Every endpoint:
 *   - Verifies the `dg_nonce` nonce.
 *   - Requires `is_user_logged_in()` — guests are redirected to the login
 *     screen with a `redirect_to` so they land back on the wishlist page.
 *   - Returns the updated count + a human-readable message so the JS can
 *     keep the badge and toasts in sync.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/**
 * Verify nonce + login for a wishlist AJAX request.
 *
 * Returns the current user ID on success; otherwise sends a JSON error and
 * short-circuits the request.
 *
 * @return int User ID (always > 0 on return).
 */
function dg_wishlist_verify_request(): int {
	if ( ! isset( $_POST['nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['nonce'] ) ), 'dg_nonce' ) ) {
		wp_send_json_error(
			array(
				'message' => __( 'Security check failed. Please refresh and try again.', 'dragon-glow' ),
			),
			403
		);
	}

	if ( ! is_user_logged_in() ) {
		wp_send_json_error(
			array(
				'message'  => __( 'Please sign in to manage your wishlist.', 'dragon-glow' ),
				'redirect' => wp_login_url( home_url( '/wishlist/' ) ),
			),
			401
		);
	}

	return get_current_user_id();
}

/**
 * AJAX: toggle a product in/out of the current user's wishlist.
 * 
 * Supports both toggle mode (legacy) and explicit intent mode (add/remove).
 * Intent mode prevents race conditions when requests arrive out of order.
 */
function dg_ajax_wishlist_toggle(): void {
	$user_id    = dg_wishlist_verify_request();
	$product_id = isset( $_POST['product_id'] ) ? absint( wp_unslash( $_POST['product_id'] ) ) : 0;

	if ( $product_id <= 0 || 'product' !== get_post_type( $product_id ) ) {
		wp_send_json_error(
			array( 'message' => __( 'This product is no longer available.', 'dragon-glow' ) ),
			400
		);
	}

	// Check if intent (add/remove) is specified for idempotent operation
	$intent = isset( $_POST['intent'] ) ? sanitize_text_field( wp_unslash( $_POST['intent'] ) ) : '';

	if ( 'add' === $intent || 'remove' === $intent ) {
		// Idempotent mode: explicit add or remove
		$current = dg_get_wishlist( $user_id );
		$in_list = in_array( $product_id, $current, true );

		if ( 'add' === $intent ) {
			if ( ! $in_list ) {
				// Add to wishlist
				$updated = array_values( array_merge( $current, array( $product_id ) ) );
				dg_set_wishlist( $user_id, $updated );
			} else {
				// Already in wishlist, no-op
				$updated = $current;
			}
			$added = true;
		} else {
			// intent === 'remove'
			if ( $in_list ) {
				// Remove from wishlist
				$updated = array_values( array_diff( $current, array( $product_id ) ) );
				dg_set_wishlist( $user_id, $updated );
			} else {
				// Already not in wishlist, no-op
				$updated = $current;
			}
			$added = false;
		}

		wp_send_json_success(
			array(
				'added'      => $added,
				'count'      => count( $updated ),
				'product_id' => $product_id,
				'message'    => $added
					? __( 'Added to your wishlist.', 'dragon-glow' )
					: __( 'Removed from your wishlist.', 'dragon-glow' ),
			)
		);
	} else {
		// Legacy toggle mode (blind toggle)
		$result = dg_wishlist_toggle( $user_id, $product_id );

		wp_send_json_success(
			array(
				'added'      => $result['added'],
				'count'      => $result['count'],
				'product_id' => $product_id,
				'message'    => $result['added']
					? __( 'Added to your wishlist.', 'dragon-glow' )
					: __( 'Removed from your wishlist.', 'dragon-glow' ),
			)
		);
	}
}
add_action( 'wp_ajax_dg_wishlist_toggle', 'dg_ajax_wishlist_toggle' );
add_action( 'wp_ajax_nopriv_dg_wishlist_toggle', 'dg_ajax_shop_login_required' );

/**
 * AJAX: bulk-remove a list of product IDs.
 *
 * Accepts a comma-separated `product_ids` string (POST-friendly) or a JSON
 * array — the JS sends a comma-separated string for FormData compatibility.
 */
function dg_ajax_wishlist_remove_many(): void {
	$user_id = dg_wishlist_verify_request();

	$raw = isset( $_POST['product_ids'] ) ? sanitize_text_field( wp_unslash( $_POST['product_ids'] ) ) : '';
	if ( '' === $raw ) {
		wp_send_json_error(
			array( 'message' => __( 'Please choose at least one item to remove.', 'dragon-glow' ) ),
			400
		);
	}

	$ids = array_filter(
		array_map( 'absint', array_map( 'trim', explode( ',', $raw ) ) ),
		static function ( int $id ): bool {
			return $id > 0;
		}
	);

	$result = dg_wishlist_remove_many( $user_id, $ids );

	wp_send_json_success(
		array(
			'count'   => $result['count'],
			'removed' => count( $ids ),
			'message' => sprintf(
				/* translators: %d: number of items removed. */
				_n( '%d item removed from your wishlist.', '%d items removed from your wishlist.', count( $ids ), 'dragon-glow' ),
				count( $ids )
			),
		)
	);
}
add_action( 'wp_ajax_dg_wishlist_remove_many', 'dg_ajax_wishlist_remove_many' );

/**
 * AJAX: add selected wishlist products to the WooCommerce cart.
 *
 * The server re-checks wishlist ownership and product eligibility instead of
 * trusting IDs from the browser. Simple products are added immediately;
 * variable products are reported separately because a variation cannot be
 * chosen safely from the wishlist card alone.
 */
function dg_ajax_wishlist_add_to_cart(): void {
	$user_id = dg_wishlist_verify_request();

	if ( ! dg_is_woocommerce_active() || ! function_exists( 'WC' ) || ! WC() || ! WC()->cart ) {
		wp_send_json_error(
			array( 'message' => __( 'Your bag is currently unavailable. Please try again later.', 'dragon-glow' ) ),
			503
		);
	}

	$raw_ids = isset( $_POST['product_ids'] ) ? wp_unslash( $_POST['product_ids'] ) : '';
	if ( is_array( $raw_ids ) ) {
		$requested_ids = array_map( 'absint', $raw_ids );
	} else {
		$requested_ids = array_map( 'absint', explode( ',', sanitize_text_field( (string) $raw_ids ) ) );
	}

	$requested_ids = array_values(
		array_unique(
			array_filter(
				$requested_ids,
				static function ( int $id ): bool {
					return $id > 0;
				}
			)
		)
	);

	if ( empty( $requested_ids ) ) {
		wp_send_json_error(
			array( 'message' => __( 'Please select at least one product to add to your bag.', 'dragon-glow' ) ),
			400
		);
	}

	// Only process IDs that are still in this user's wishlist.
	$wishlist_ids = dg_get_wishlist( $user_id );
	$product_ids  = array_values( array_intersect( $requested_ids, $wishlist_ids ) );
	if ( empty( $product_ids ) ) {
		wp_send_json_error(
			array( 'message' => __( 'The selected products are no longer in your wishlist.', 'dragon-glow' ) ),
			403
		);
	}

	$added_ids             = array();
	$requires_options_ids  = array();
	$unavailable_ids       = array();
	$failed_ids            = array();

	foreach ( $product_ids as $product_id ) {
		$product = wc_get_product( $product_id );
		if ( ! $product ) {
			$unavailable_ids[] = $product_id;
			continue;
		}

		// A variable product needs a variation selection before it is safe to add.
		if ( ! $product->is_type( 'simple' ) ) {
			$requires_options_ids[] = $product_id;
			continue;
		}

		if ( ! $product->is_in_stock() || ! $product->is_purchasable() ) {
			$unavailable_ids[] = $product_id;
			continue;
		}

		if ( dg_wc_add_to_cart( $product_id, 1 ) ) {
			$added_ids[] = $product_id;
		} else {
			$failed_ids[] = $product_id;
		}
	}

	$added_count            = count( $added_ids );
	$requires_options_count = count( $requires_options_ids );
	$unavailable_count      = count( $unavailable_ids );
	$failed_count           = count( $failed_ids );
	$message_parts          = array();

	if ( $added_count > 0 ) {
		$message_parts[] = sprintf(
			/* translators: %d: number of products added to the bag. */
			_n( '%d item added to your bag.', '%d items added to your bag.', $added_count, 'dragon-glow' ),
			$added_count
		);
	}
	if ( $requires_options_count > 0 ) {
		$message_parts[] = sprintf(
			/* translators: %d: number of products that need options. */
			_n( '%d selected item needs options before it can be added.', '%d selected items need options before they can be added.', $requires_options_count, 'dragon-glow' ),
			$requires_options_count
		);
	}
	if ( $unavailable_count > 0 ) {
		$message_parts[] = sprintf(
			/* translators: %d: number of unavailable products. */
			_n( '%d selected item is unavailable.', '%d selected items are unavailable.', $unavailable_count, 'dragon-glow' ),
			$unavailable_count
		);
	}
	if ( $failed_count > 0 ) {
		$message_parts[] = sprintf(
			/* translators: %d: number of products that could not be added. */
			_n( '%d selected item could not be added. Please try again.', '%d selected items could not be added. Please try again.', $failed_count, 'dragon-glow' ),
			$failed_count
		);
	}
	if ( empty( $message_parts ) ) {
		$message_parts[] = __( 'None of the selected items could be added to your bag.', 'dragon-glow' );
	}

	wp_send_json_success(
		array(
			'added_ids'             => $added_ids,
			'requires_options_ids'  => $requires_options_ids,
			'unavailable_ids'       => $unavailable_ids,
			'failed_ids'            => $failed_ids,
			'added_count'            => $added_count,
			'requires_options_count' => $requires_options_count,
			'unavailable_count'      => $unavailable_count,
			'failed_count'           => $failed_count,
			'cart_count'             => dg_get_cart_item_count(),
			'cart_url'               => dg_get_cart_url(),
			'message'                => implode( ' ', $message_parts ),
		)
	);
}
add_action( 'wp_ajax_dg_wishlist_add_to_cart', 'dg_ajax_wishlist_add_to_cart' );

/**
 * AJAX: clear the entire wishlist.
 */
function dg_ajax_wishlist_clear(): void {
	$user_id = dg_wishlist_verify_request();
	dg_set_wishlist( $user_id, array() );

	wp_send_json_success(
		array(
			'count'   => 0,
			'message' => __( 'Your wishlist has been cleared.', 'dragon-glow' ),
		)
	);
}
add_action( 'wp_ajax_dg_wishlist_clear', 'dg_ajax_wishlist_clear' );

/**
 * AJAX: return the current wishlist count for the header badge.
 *
 * Cheap endpoint — only reads one user_meta row. Called whenever the user
 * toggles an item from a non-wishlist page (shop grid, single product).
 */
function dg_ajax_wishlist_count(): void {
	$user_id = dg_wishlist_verify_request();

	wp_send_json_success(
		array(
			'count' => count( dg_get_wishlist( $user_id ) ),
		)
	);
}
add_action( 'wp_ajax_dg_wishlist_count', 'dg_ajax_wishlist_count' );

/**
 * AJAX: record a wishlist share and email the recipient.
 *
 * `email` is the recipient address. The current wishlist URL is sent so the
 * recipient can open it directly. Delivery uses the Brevo API and reports
 * transport failures to the caller. The recipient filter remains available
 * for integrations that own delivery.
 */
function dg_ajax_wishlist_share(): void {
	$user_id = dg_wishlist_verify_request();

	$email = isset( $_POST['email'] ) ? sanitize_email( wp_unslash( $_POST['email'] ) ) : '';
	if ( '' === $email || ! is_email( $email ) ) {
		wp_send_json_error(
			array( 'message' => __( 'Please enter a valid email address.', 'dragon-glow' ) ),
			400
		);
	}

	$current_user = wp_get_current_user();
	$share_url    = home_url( '/wishlist/?shared=1' );

	$subject = sprintf(
		/* translators: %s: sender display name. */
		__( '%s shared their Dragon Glow wishlist with you', 'dragon-glow' ),
		$current_user->display_name ?: __( 'A friend', 'dragon-glow' )
	);

	$body = sprintf(
		"%s\n\n%s\n\n%s\n",
		sprintf(
			/* translators: %s: sender display name. */
			__( '%s thought you might love these picks from Dragon Glow.', 'dragon-glow' ),
			$current_user->display_name ?: __( 'A friend', 'dragon-glow' )
		),
		$share_url,
		__( '— Dragon Glow', 'dragon-glow' )
	);

	/**
	 * Filter the recipient of a wishlist-share email. Useful for swapping in
	 * a transactional-email provider (Brevo, Postmark, …) via a dedicated hook.
	 *
	 * Returning a non-truthy value skips the Brevo API call so the
	 * integrator can send via their own pipeline.
	 *
	 * @param string|false $to       Recipient email. Return false to skip Brevo delivery.
	 * @param string       $subject  Subject line.
	 * @param string       $body     Plain-text body.
	 * @param int          $user_id  Sender user ID.
	 */
	$recipient = apply_filters( 'dg_wishlist_share_recipient', $email, $subject, $body, $user_id );

	if ( false !== $recipient && '' !== $recipient ) {
		$sent = dg_send_brevo_email( array(
			'to_email' => (string) $recipient,
			'subject' => $subject,
			'html_body' => nl2br( esc_html( $body ) ),
			'from_email' => (string) apply_filters( 'dg_careers_from_email', 'anhthuymaiphuong698@gmail.com' ),
		) );
		if ( ! $sent ) {
			wp_send_json_error( array( 'message' => __( 'We could not send your wishlist. Please try again later.', 'dragon-glow' ) ), 502 );
		}
	}

	wp_send_json_success(
		array(
			'message' => sprintf(
				/* translators: %s: recipient email. */
				__( 'Wishlist shared with %s.', 'dragon-glow' ),
				$email
			),
		)
	);
}
add_action( 'wp_ajax_dg_wishlist_share', 'dg_ajax_wishlist_share' );
