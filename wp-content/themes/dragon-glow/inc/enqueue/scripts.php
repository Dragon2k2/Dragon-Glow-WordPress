<?php
/**
 * Dragon Glow — Script enqueues.
 *
 * All JS enqueues + localization (global + conditional per page/WooCommerce
 * context). A handful of page-specific styles are enqueued here alongside their
 * scripts, preserving the exact ordering of the original single function.
 * Called by dg_enqueue_assets() after dg_enqueue_styles().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/**
 * Enqueue all theme scripts + localization.
 *
 * @return void
 */
function dg_enqueue_scripts_assets(): void {

    // Shared money formatting must precede page scripts that render amounts.
    wp_enqueue_script( 'dg-money', DG_URI . '/assets/js/lib/money.js', array(), DG_VERSION, true );
    wp_localize_script( 'dg-money', 'dgMoneyConfig', dg_currency_js_data() );

    // Main JS (scroll reveal, parallax, carousel)
    wp_enqueue_script(
        'dg-main',
        DG_URI . '/assets/js/main.js',
        array(),
        DG_VERSION,
        true
    );

    // Language disclosure: pointer, keyboard and touch interactions.
    wp_enqueue_script(
        'dg-language-switcher',
        DG_URI . '/assets/js/language-switcher.js',
        array( 'dg-main' ),
        DG_VERSION,
        true
    );

    if ( is_user_logged_in() ) {
        wp_enqueue_script(
            'dg-nav-account',
            DG_URI . '/assets/js/nav-account.js',
            array( 'dg-main' ),
            DG_VERSION,
            true
        );
    }

    // Mobile Menu Animation — slide-in drawer with Motion vanilla API
    // ES module (import Motion từ CDN) — load site-wide for mobile/tablet nav
    wp_enqueue_script_module(
        'dg-mobile-menu',
        DG_URI . '/assets/js/mobile-menu.js',
        array(),
        DG_VERSION
    );

    // Home page animations — hero image hover (spring scale + shadow glow)
    // Loaded only on homepage. ES module (import Motion từ CDN).
	if ( is_front_page() ) {
		wp_enqueue_script_module(
			'dg-home',
			DG_URI . '/assets/js/home.js',
			array(),
			DG_VERSION
		);
	}

    // Shared image lightbox controller — provides window.DGZoomLightbox.
    // Used by the single product gallery (product.js) and the gift cards
    // preview (gift-cards-zoom.js). No deps: pure DOM, must be ready before
    // any consumer runs.
    wp_enqueue_script(
        'dg-zoom-lightbox',
        DG_URI . '/assets/js/lib/zoom-lightbox.js',
        array(),
        DG_VERSION,
        true
    );

    // Shared form loading-state helper — provides window.DGLoading
    // (spinner on the submit button of native POST forms, page loader for
    // navigations). No deps: pure vanilla, must be ready before any
    // consumer script runs.
    wp_enqueue_script(
        'dg-loading',
        DG_URI . '/assets/js/lib/loading.js',
        array(),
        DG_VERSION,
        true
    );

    // Toast notification system — provides window.DGToast for any feature
    // (account.js WC notice bridge today; cart/wishlist/etc. can reuse it).
    // No deps: pure vanilla, must be ready before any consumer script runs.
    wp_enqueue_script(
        'dg-toast',
        DG_URI . '/assets/js/lib/toast.js',
        array(),
        DG_VERSION,
        true
    );

    // Debug-mode gate for JS console logging.
    //
    // In production (WP_DEBUG off) window.dgDebug.enabled === false and
    // JS-side console output stays at `error`-level only — no noise for
    // end users opening DevTools. When WP_DEBUG is true (development /
    // staging) the full set of warn/info/debug messages is emitted so
    // developers can triage without re-instrumenting the code.
    //
    // Localized on dg-main so every page-scoped script that depends on
    // dg-main inherits the flag without further wiring.
    wp_localize_script( 'dg-main', 'dgDebug', array(
        'enabled' => defined( 'WP_DEBUG' ) && WP_DEBUG,
    ) );

    // Cart API shared module — provides window.DGCart for all cart AJAX.
    // Depends on dg-main so dgAjax (url/nonce/i18n) is available.
    // Also registered as a dep of dg-quick-add-to-cart, dg-buy-now.
    // Depends on dg-cart-badge so the badge painter is ready before any
    // consumer can paint the badge.
    wp_enqueue_script(
        'dg-cart-api',
        DG_URI . '/assets/js/lib/cart-api.js',
        array( 'dg-main', 'dg-cart-badge' ),
        DG_VERSION,
        true
    );

    // Cart-count badge painter — shared by every module that changes the
    // cart count (cart-api, cart-feedback, cart, thankyou, wishlist).
    // Provides window.DGCartBadge.paint() / .bump() with the change-detection
    // animation. No deps: pure DOM, must be ready before any consumer runs.
    wp_enqueue_script(
        'dg-cart-badge',
        DG_URI . '/assets/js/lib/cart-badge.js',
        array(),
        DG_VERSION,
        true
    );

    // Combined nav badge — the pill on the mobile/tablet menu toggle shows
    // bag + wishlist together. Owns `.dg-nav-badge` (NOT `.dg-cart-count`,
    // which the cart painter would overwrite with the cart-only value).
    // No deps: pure DOM, must be ready before any consumer runs.
    wp_enqueue_script(
        'dg-nav-badge',
        DG_URI . '/assets/js/lib/nav-badge.js',
        array(),
        DG_VERSION,
        true
    );

    // Cart feedback — quick-add button feedback, header cart-count refresh.
    // Uses window.DGCart, so depends on dg-cart-api.
    wp_enqueue_script(
        'dg-cart-feedback',
        DG_URI . '/assets/js/lib/cart-feedback.js',
        array( 'dg-cart-api' ),
        DG_VERSION,
        true
    );

    // Newsletter — footer subscribe + dedicated newsletter form.
    // Uses dgAjax (localized on dg-main).
    wp_enqueue_script(
        'dg-newsletter',
        DG_URI . '/assets/js/lib/newsletter.js',
        array( 'dg-main' ),
        DG_VERSION,
        true
    );

    // Footer link active state handler — sets .is-active class on footer links.
    // Runs on all pages since footer appears globally.
    wp_enqueue_script(
        'dg-footer',
        DG_URI . '/assets/js/footer.js',
        array( 'dg-main' ),
        DG_VERSION,
        true
    );

    // Shared search-field clear button. Classic script (no Motion import) so
    // it keeps working when the ES-module CDNs are blocked; it discovers its
    // buttons via `[data-dg-search-clear]` and re-fires input/change so each
    // page's existing debounced filter runs unchanged.
    wp_enqueue_script(
        'dg-search-clear',
        DG_URI . '/assets/js/lib/search-clear.js',
        array( 'dg-main' ),
        DG_VERSION,
        true
    );

    // Shared search empty-state contract. Classic script: it owns the single
    // "is the no-results card shown?" rule for FAQ, Help Center and the four
    // legal documents, so the rule cannot drift between pages again. It must
    // load before the page filters that call it — doc-filter.js (legal) is a
    // classic script listed below, the FAQ / Help Center filters are ES modules
    // and always execute after classic scripts.
    wp_enqueue_script(
        'dg-search-empty',
        DG_URI . '/assets/js/lib/search-empty.js',
        array( 'dg-main' ),
        DG_VERSION,
        true
    );

    // Shared document filter — live search over the sections of a legal page
    // (Terms of Service, Cookie Policy, Privacy Policy, Accessibility
    // Statement). Classic script for the same reason as the clear button: it
    // keeps working when the ES-module CDNs are blocked, and it is configured
    // entirely by data attributes, so the page modules stay untouched.
    wp_enqueue_script(
        'dg-doc-filter',
        DG_URI . '/assets/js/lib/doc-filter.js',
        array( 'dg-main', 'dg-search-clear', 'dg-search-empty' ),
        DG_VERSION,
        true
    );

    // Page-specific JS (WooCommerce conditionals)
    if ( dg_is_woocommerce_active() ) {
        if ( is_product() ) {
            wp_enqueue_script( 'dg-product', DG_URI . '/assets/js/product.js', array( 'dg-main', 'dg-zoom-lightbox', 'dg-cart-api', 'dg-cart-badge' ), DG_VERSION, true );
            // Guard the first paint only. Restore native controls if the footer script fails.
            wp_register_script( 'dg-size-guard', false, array(), DG_VERSION, false );
            wp_enqueue_script( 'dg-size-guard' );
            wp_add_inline_script(
                'dg-size-guard',
                "document.documentElement.classList.add('dg-size-pending');
                document.addEventListener('DOMContentLoaded', function () {
                    document.documentElement.classList.remove('dg-size-pending');
                }, { once: true });",
                'before'
            );
            wp_localize_script( 'dg-product', 'dgProduct', array(
                'i18n' => array(
                    'adding'   => __( 'Adding...', 'dragon-glow' ),
                    'removing' => __( 'Removing...', 'dragon-glow' ),
                ),
            ) );
        }
        if ( is_cart() ) {
            wp_enqueue_style(
                'dg-cart',
                DG_URI . '/assets/css/cart.css',
                array( 'dg-main' ),
                DG_VERSION
            );
            wp_enqueue_script(
                'dg-cart',
                DG_URI . '/assets/js/cart.js',
                array( 'dg-main', 'dg-cart-api', 'dg-cart-badge' ),
                DG_VERSION,
                true
            );

            // Localize cart-page i18n so JS-side fallbacks stay translatable.
            // Server-side messages from dg_ajax_*_cart_* remain the primary
            // copy the user sees — these are only for client-only toasts and
            // confirm-button labels.
            wp_localize_script(
                'dg-cart',
                'dgCart',
                array(
                    // Current server-side selection. Used by
                    // `reconcileSelectionState()` in cart.js to
                    // decide whether the DOM checkboxes on load are
                    // stale (e.g. bfcache restore from /checkout/)
                    // and need to be reset. An empty array is the
                    // expected state when no items are selected.
                    'selection' => function_exists( 'dg_get_session_selection_keys' )
                        ? dg_get_session_selection_keys()
                        : ( WC()->session ? (array) WC()->session->get( 'dg_checkout_selection' ) : array() ),
                    'i18n' => array(
                        'selectItems'        => __( 'Select items first.', 'dragon-glow' ),
                        'confirmRemoveLabel' => __( 'Remove %d items', 'dragon-glow' ),
                        'network'            => __( 'Network error. Please try again.', 'dragon-glow' ),
                        'bagUnavailable'     => __( 'Your bag is currently unavailable. Please try again later.', 'dragon-glow' ),
                        'cleared'            => __( 'Your bag has been cleared.', 'dragon-glow' ),
                        'alreadyEmpty'       => __( 'Your bag is already empty.', 'dragon-glow' ),
                        'removed'            => __( 'Items removed.', 'dragon-glow' ),
                        'confirmClearTitle'  => __( 'Clear your cart?', 'dragon-glow' ),
                        // Selection-checkout additions — used by initSelectionCheckout()
                        // to show feedback for "Checkout with selected" / "Clear selection".
                        'processing'         => __( 'Processing…', 'dragon-glow' ),
                        'selectedHintN'      => _n( '%d item selected for checkout', '%d items selected for checkout', 0, 'dragon-glow' ),
                        'selectedHintNone'   => __( 'Please select one or more products to proceed to checkout', 'dragon-glow' ),
                        'invalidQuantity'    => __( 'Please enter a valid quantity.', 'dragon-glow' ),
                    ),
                )
            );
        }
        if ( is_checkout() ) {
            // Force clear WC locale cache to ensure our country locale modifications take effect
            delete_transient( 'wc_countries' );
            delete_transient( 'wc_country_locale' );

            // Enqueue payment methods styling
            wp_enqueue_style(
                'dg-checkout-payment',
                DG_URI . '/assets/css/checkout-payment.css',
                array( 'dg-main' ),
                DG_VERSION
            );

            // Enqueue WooCommerce country select (enables Select2 for State field)
            wp_enqueue_script( 'wc-country-select' );
            wp_enqueue_script( 'dg-checkout', DG_URI . '/assets/js/checkout.js', array( 'dg-main', 'dg-toast', 'wc-country-select', 'wc-checkout' ), DG_VERSION, true );

            // Localize checkout-page strings for the "Show all items" affordance
            // on the Order Summary card. Used by bindCheckoutSelectionBar() in
            // checkout.js.
            wp_localize_script(
                'dg-checkout',
                'dgCheckoutSelection',
                array(
                    'saveUrl' => admin_url( 'admin-ajax.php' ),
                    'saveNonce' => wp_create_nonce( 'dg_save_checkout_billing' ),
                    'i18n' => array(
                        'saving' => __( 'Saving…', 'dragon-glow' ),
                        'network'      => __( 'Network error. Please try again.', 'dragon-glow' ),
                        'bagUnavailable' => __( 'Your bag is currently unavailable. Please try again later.', 'dragon-glow' ),
                        'cleared'      => __( 'Showing every item in your bag.', 'dragon-glow' ),
                        'processing'   => __( 'Processing…', 'dragon-glow' ),
                    ),
                )
            );

            // Enqueue payment methods interactions (Motion API for animations)
            wp_enqueue_script_module( 'dg-checkout-payment', DG_URI . '/assets/js/checkout-payment.js', array(), DG_VERSION );
        }

        /*
         * BACS QR panel is rendered on two pages:
         *   1. Checkout form        → pre-order (QR encodes amount + recipient only)
         *   2. Order Received page  → post-order (QR encodes the real Order ID)
         *
         * Enqueue the assets + localization on both pages. WP dedupes, so calling
         * the same handle from the `is_checkout()` block above is a no-op here.
         */
        if ( is_checkout() || is_order_received_page() ) {
            wp_enqueue_style(
                'dg-checkout-payment',
                DG_URI . '/assets/css/checkout-payment.css',
                array( 'dg-main' ),
                DG_VERSION
            );

            // BACS QR generator — ES module because it imports qrcode + motion from CDN.
            // Loaded on both checkout and order-received pages because the panel
            // renders in both contexts.
            wp_enqueue_script_module(
                'dg-checkout-bacs-qr',
                DG_URI . '/assets/js/checkout-bacs-qr.js',
                array(),
                DG_VERSION
            );

            // Localize country names + i18n strings for the QR panel.
            if ( function_exists( 'WC' ) && WC() && WC()->countries ) {
                wp_localize_script(
                    'dg-checkout-bacs-qr',
                    'dgBacsQr',
                    array(
                        'countries' => WC()->countries->get_countries(),
                        'i18n'      => array(
                            'qrAvailable'   => __( 'QR code is available for US customers.', 'dragon-glow' ),
                            'qrUnavailable' => __( 'QR code is only available for US accounts. Please use the manual bank details below.', 'dragon-glow' ),
                        ),
                    )
                );
            }
        }

        // Thank you / order confirmation page — only on the order-received page.
        if ( is_order_received_page() ) {
            wp_enqueue_style(
                'dg-thankyou',
                DG_URI . '/assets/css/thankyou.css',
                array( 'dg-main' ),
                DG_VERSION
            );

            // Sync the header cart-count badge the instant the page lands.
            // Depends on dg-cart-api (provides window.DGCart.refreshCount)
            // and dg-main (provides dgAjax localized nonce/url).
            wp_enqueue_script(
                'dg-thankyou',
                DG_URI . '/assets/js/thankyou.js',
                array( 'dg-main', 'dg-cart-api', 'dg-cart-badge' ),
                DG_VERSION,
                true
            );
        }

		// Loaded whenever WC is active so the account UI scripts ship alongside
		// the page regardless of which endpoint URL was used. Selectors in
		// account.js only bind to `.dg-account*` elements, so the cost on
		// other WC pages is just one extra (cached) script.
		if ( dg_is_woocommerce_active() ) {
			wp_enqueue_script( 'dg-account', DG_URI . '/assets/js/account.js', array( 'dg-main', 'dg-toast' ), DG_VERSION, true );
			if ( is_account_page() && is_user_logged_in() ) {
				wp_enqueue_script( 'dg-account-avatar', DG_URI . '/assets/js/account-avatar.js', array( 'dg-account' ), DG_VERSION, true );
				wp_localize_script(
					'dg-account-avatar',
					'dgAccountAvatar',
					array(
						'url'      => admin_url( 'admin-ajax.php' ),
						'nonce'    => wp_create_nonce( 'dg_account_avatar' ),
						'maxBytes' => min( 3 * MB_IN_BYTES, wp_max_upload_size() ),
						'messages' => array(
							'uploading' => __( 'Updating your photo…', 'dragon-glow' ),
							'removing' => __( 'Removing your photo…', 'dragon-glow' ),
							'preparing' => __( 'Preparing photo…', 'dragon-glow' ),
							'dimensions' => __( 'Choose a photo up to 4096 × 4096 pixels.', 'dragon-glow' ),
							'previewError' => __( 'This photo cannot be edited. Close this window and use the camera button to choose a new photo.', 'dragon-glow' ),
							'invalid'   => __( 'Please choose a JPG, PNG or WebP photo.', 'dragon-glow' ),
							'tooLarge'  => sprintf( __( 'Please choose a photo smaller than %s.', 'dragon-glow' ), size_format( min( 3 * MB_IN_BYTES, wp_max_upload_size() ) ) ),
							'error'     => __( 'Your photo could not be updated. Please try again.', 'dragon-glow' ),
						),
					)
				);
			}
			
			// Register endpoint — password strength + form interactions
			global $wp_query;
			if ( is_account_page() && isset( $wp_query->query_vars['register'] ) ) {
				wp_enqueue_script(
					'dg-account-register',
					DG_URI . '/assets/js/account-register.js',
					array( 'dg-main' ),
					DG_VERSION,
					true
				);

				// Same texts the server uses (register-validation.php), so
				// client-side and server-side messages never drift apart.
				wp_localize_script(
					'dg-account-register',
					'dgRegister',
					array(
						'maxName'  => dg_register_name_max_length(),
						'messages' => dg_register_messages(),
						'labels'   => wp_list_pluck( dg_register_password_rules(), 'label' ),
						'strength' => array(
							'weak'   => __( 'Password Strength: Weak', 'dragon-glow' ),
							'fair'   => __( 'Password Strength: Fair', 'dragon-glow' ),
							'good'   => __( 'Password Strength: Good', 'dragon-glow' ),
							'strong' => __( 'Password Strength: Strong', 'dragon-glow' ),
						),
					)
				);

				// Page-load animations for brand logo + title.
				// Applies .is-animate class to trigger CSS transitions defined in register.css.
				wp_enqueue_script(
					'dg-account-register-animations',
					DG_URI . '/assets/js/account-register-animations.js',
					array( 'dg-main' ),
					DG_VERSION,
					true
				);
			}

			// Login endpoint (signed-out auth gate) — page-load animations for brand logo + title
			if ( is_account_page() && ! is_user_logged_in() && ! isset( $wp_query->query_vars['register'] ) ) {
				wp_enqueue_script(
					'dg-account-login-animations',
					DG_URI . '/assets/js/account-login-animations.js',
					array( 'dg-main' ),
					DG_VERSION,
					true
				);

				// Sign-in form — client-side validation + submit loading state.
				// Mirrors inc/woocommerce/account/login-validation.php so
				// client-side and server-side messages never drift apart.
				wp_enqueue_script(
					'dg-account-login',
					DG_URI . '/assets/js/login.js',
					array( 'dg-main', 'dg-loading' ),
					DG_VERSION,
					true
				);

				// Same texts the server uses (login-validation.php), so
				// blocked submits show identical copy before the round-trip.
				wp_localize_script(
					'dg-account-login',
					'dgLogin',
					array(
						'messages' => array_merge( dg_login_messages(), array( 'password_mismatch' => __( 'The passwords do not match.', 'dragon-glow' ) ) ),
					)
				);
			}

			// Edit-account endpoint — "Date of birth" scroll-wheel date picker
			// (replaces native <input type="date">). ES module, uses Motion
			// for the roll-to-select snap animation.
			if ( is_wc_endpoint_url( 'edit-account' ) ) {
				// Localized month labels (site locale). Printed as a classic
				// inline script tag — ES modules execute after classic
				// scripts in the same position, so window.dgDobI18n is
				// guaranteed to exist before account-datepicker.js runs.
				wp_register_script( 'dg-account-datepicker-i18n', '', array(), DG_VERSION, true );
				wp_enqueue_script( 'dg-account-datepicker-i18n' );
				wp_add_inline_script(
					'dg-account-datepicker-i18n',
					'window.dgDobI18n = ' . wp_json_encode( array( 'months' => dg_get_month_labels() ) ) . ';'
				);

				wp_enqueue_script_module(
					'dg-account-datepicker',
					DG_URI . '/assets/js/account-datepicker.js',
					array(),
					DG_VERSION
				);
			}
			
			// Order detail modal — loads on account pages.
			// CSS enqueued separately for proper loading order.
			wp_enqueue_style(
				'dg-order-modal',
				DG_URI . '/assets/css/order-modal.css',
				array( 'dg-main' ),
				DG_VERSION
			);
			
			// Order modal JS — plain script, Motion API loaded dynamically.
			wp_enqueue_script(
				'dg-order-modal',
				DG_URI . '/assets/js/order-modal.js',
				array( 'dg-main', 'dg-money' ),
				DG_VERSION,
				true
			);
			
			// Localize order modal config.
			wp_localize_script(
				'dg-order-modal',
				'dgOrderModal',
				array(
					'ajax_url' => admin_url( 'admin-ajax.php' ),
					'nonce'    => wp_create_nonce( 'dg_order_modal' ),
				)
			);
		}
        // Shop listing JS — reveal-on-scroll, parallax, filter dropdown (Material),
        // mobile filter sheet, active filter tags, URL-driven filter state.
        // Loaded on template-shop, is_shop(), and product taxonomy pages.
        if ( is_shop() || is_product_taxonomy() || is_page_template( 'page-templates/template-shop.php' ) ) {
            wp_enqueue_script( 'dg-shop', DG_URI . '/assets/js/shop.js', array( 'dg-main', 'dg-money' ), DG_VERSION, true );
        }
    }
    if ( is_page_template( 'page-templates/template-contact.php' ) ) {
        wp_enqueue_script( 'dg-contact', DG_URI . '/assets/js/contact.js', array( 'dg-main' ), DG_VERSION, true );
    }
    if ( is_page_template( 'page-templates/template-our-story.php' ) ) {
        wp_enqueue_script( 'dg-our-story', DG_URI . '/assets/js/our-story.js', array( 'dg-main' ), DG_VERSION, true );
    }
    
    // Wishlist toggle (heart button) — loads site-wide on every page that
    // has `.dg-wishlist-toggle` buttons (Shop grid, single product, related
    // products). The wishlist page also benefits from this so any future
    // heart toggles on the page itself stay in sync.
    // MUST be enqueued BEFORE wishlist.js so the lib handler runs first and
    // can early-return on [data-dg-wl-remove] before wishlist.js stops propagation.
    wp_enqueue_script(
        'dg-wishlist-toggle',
        DG_URI . '/assets/js/lib/wishlist-toggle.js',
        array( 'dg-main' ),
        DG_VERSION,
        true
    );
    
    if ( is_page_template( 'page-templates/template-wishlist.php' ) ) {
        // ES module — imports Motion for stagger reveal + list/grid animations.
        wp_enqueue_script_module(
            'dg-wishlist',
            DG_URI . '/assets/js/wishlist.js',
            array(),
            DG_VERSION
        );

        // Localize wishlist page strings so the JS layer renders correctly
        // even before user interaction (filter labels, bulk action copy,
        // share-modal strings).
        wp_localize_script(
            'dg-wishlist',
            'dgWishlist',
            array(
                'i18n' => array(
                    'added'          => __( 'Added to your wishlist.', 'dragon-glow' ),
                    'removed'        => __( 'Removed from your wishlist.', 'dragon-glow' ),
                    'loginRequired'  => __( 'Please sign in to manage your wishlist.', 'dragon-glow' ),
                    'selectItems'    => __( 'Select items to use bulk actions.', 'dragon-glow' ),
                    'confirmClear'   => __( 'Are you sure you want to remove every item from your wishlist?', 'dragon-glow' ),
                    'confirmRemoveLabel' => __( 'Remove %d items', 'dragon-glow' ),
                    'cleared'        => __( 'Your wishlist has been cleared.', 'dragon-glow' ),
                    'clearAll'       => __( 'Clear wishlist', 'dragon-glow' ),
                    'cancel'         => __( 'Cancel', 'dragon-glow' ),
                    'addSelected'    => __( 'Add selected to bag', 'dragon-glow' ),
                    'processing'     => __( 'Adding selected items…', 'dragon-glow' ),
                    'optimisticAdded' => __( 'Selected items added to your bag.', 'dragon-glow' ),
                    'noDirectItems'  => __( 'The selected items need options or are unavailable.', 'dragon-glow' ),
                    'cartUnavailable' => __( 'Your bag is currently unavailable. Please try again later.', 'dragon-glow' ),
                    'addError'       => __( 'Could not add to bag.', 'dragon-glow' ),
                    'networkError'   => __( 'Network error. Please try again.', 'dragon-glow' ),
                    'removeSelected' => __( 'Remove selected', 'dragon-glow' ),
                    'filterAll'      => __( 'All items', 'dragon-glow' ),
                    'filterInStock'  => __( 'In stock', 'dragon-glow' ),
                    'filterOnSale'   => __( 'On sale', 'dragon-glow' ),
                    'sortBy'         => __( 'Sort by', 'dragon-glow' ),
                    'sortedBy'       => __( 'Sorted by', 'dragon-glow' ),
                    'shareTitle'     => __( 'Share my wishlist', 'dragon-glow' ),
                    'shareDesc'      => __( 'Send a private link to your saved pieces. We will email a single-use URL that opens this wishlist.', 'dragon-glow' ),
                    'shareEmail'     => __( "Friend's email", 'dragon-glow' ),
                    'shareButton'    => __( 'Send link', 'dragon-glow' ),
                    'shareCopy'      => __( 'Or copy a private link to share yourself.', 'dragon-glow' ),
                    'copied'         => __( 'Link copied to clipboard.', 'dragon-glow' ),
                    'countLabel'     => _n( '%d item saved', '%d items saved', 0, 'dragon-glow' ),
                ),
            )
        );
    }
    
    if ( is_page_template( 'page-templates/template-faq.php' ) ) {
        // ES module: faq.js import Motion (motion.dev) trực tiếp từ CDN.
        wp_enqueue_script_module(
            'dg-faq',
            DG_URI . '/assets/js/faq.js',
            array(),
            DG_VERSION
        );
    }
    if ( is_page_template( 'page-templates/template-shipping-returns.php' ) ) {
        wp_enqueue_script_module(
            'dg-shipping-returns',
            DG_URI . '/assets/js/shipping-returns.js',
            array(),
            DG_VERSION
        );
        wp_localize_script( 'dg-main', 'dgReturn', array(
            'i18n' => array(
                'sending'       => __( 'Submitting...', 'dragon-glow' ),
                'submit'        => __( 'Submit request', 'dragon-glow' ),
                'sending_status' => __( 'Submitting your request...', 'dragon-glow' ),
                'invalid_email' => __( 'Please enter a valid email address.', 'dragon-glow' ),
                'reason_required' => __( 'Please select a reason for return.', 'dragon-glow' ),
                'success'      => __( 'Your return request has been submitted.', 'dragon-glow' ),
                'error'        => __( 'Something went wrong. Please try again.', 'dragon-glow' ),
                'network'      => __( 'Network error. Please check your connection and try again.', 'dragon-glow' ),
            ),
        ) );
    }
    if ( is_page_template( 'page-templates/template-help-center.php' ) ) {
        // Geist (Vercel) — scoped chỉ cho trang này, không đổi font theme chung.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-help-center',
            DG_URI . '/assets/css/help-center.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        wp_enqueue_script_module(
            'dg-help-center',
            DG_URI . '/assets/js/help-center.js',
            array(),
            DG_VERSION
        );
    }

    // Our Ingredients page specific styles
    if ( is_page_template( 'page-templates/template-our-ingredients.php' ) ) {
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-our-ingredients',
            DG_URI . '/assets/css/our-ingredients.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        wp_enqueue_script_module(
            'dg-our-ingredients',
            DG_URI . '/assets/js/our-ingredients.js',
            array(),
            DG_VERSION
        );
    }

    // Sustainability page specific styles
    if ( is_page_template( 'page-templates/template-sustainability.php' ) ) {
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-sustainability',
            DG_URI . '/assets/css/sustainability.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        wp_enqueue_script_module(
            'dg-sustainability',
            DG_URI . '/assets/js/sustainability.js',
            array(),
            DG_VERSION
        );
    }

    // Keep navigation independent of the optional Motion modules.
    if ( is_page_template( array(
        'page-templates/template-privacy-policy.php',
        'page-templates/template-terms-of-service.php',
        'page-templates/template-cookie-policy.php',
        'page-templates/template-accessibility-statement.php',
    ) ) ) {
        wp_enqueue_style( 'dg-document-toc', DG_URI . '/assets/css/document-toc.css', array( 'dg-main' ), DG_VERSION );
        wp_enqueue_script( 'dg-document-toc', DG_URI . '/assets/js/lib/document-toc.js', array( 'dg-doc-filter' ), DG_VERSION, true );
    }

    // Privacy Policy page specific styles
    if ( is_page_template( 'page-templates/template-privacy-policy.php' ) ) {
        // Geist (Vercel) — scoped chỉ cho trang này, không đổi font theme chung.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-privacy-policy',
            DG_URI . '/assets/css/privacy-policy.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        wp_enqueue_script_module(
            'dg-privacy-policy',
            DG_URI . '/assets/js/privacy-policy.js',
            array(),
            DG_VERSION
        );
    }

    // Terms of Service page specific styles
    if ( is_page_template( 'page-templates/template-terms-of-service.php' ) ) {
        // Geist (Vercel) — scoped chỉ cho trang này, không đổi font theme chung.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-terms-of-service',
            DG_URI . '/assets/css/terms-of-service.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        wp_enqueue_script_module(
            'dg-terms-of-service',
            DG_URI . '/assets/js/terms-of-service.js',
            array(),
            DG_VERSION
        );
    }

    // Cookie Policy page specific styles
    if ( is_page_template( 'page-templates/template-cookie-policy.php' ) ) {
        // Geist (Vercel) — scoped chỉ cho trang này, không đổi font theme chung.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-cookie-policy',
            DG_URI . '/assets/css/cookie-policy.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        wp_enqueue_script_module(
            'dg-cookie-policy',
            DG_URI . '/assets/js/cookie-policy.js',
            array(),
            DG_VERSION
        );
    }

    // Careers page specific styles
    if ( is_page_template( 'page-templates/template-careers.php' ) ) {
        // Geist (Vercel) — scoped chỉ cho trang này, không đổi font theme chung.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-careers',
            DG_URI . '/assets/css/careers.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        wp_enqueue_script_module(
            'dg-careers',
            DG_URI . '/assets/js/careers.js',
            array(),
            DG_VERSION
        );

        // Localize i18n cho modal Apply (URL, nonce dùng chung dgAjax).
        wp_localize_script( 'dg-careers', 'dgCareersApply', array(
            'i18n' => array(
                'sending'         => __( 'Sending...', 'dragon-glow' ),
                'send'            => __( 'Send application', 'dragon-glow' ),
                'sending_status'  => __( 'Submitting your application...', 'dragon-glow' ),
                'role_required'   => __( 'Please choose a role before submitting.', 'dragon-glow' ),
                'consent_required' => __( 'Please confirm the privacy policy before submitting.', 'dragon-glow' ),
                'success'         => __( 'Your application has been sent.', 'dragon-glow' ),
                'error'           => __( 'Something went wrong. Please try again.', 'dragon-glow' ),
                'network'         => __( 'Network error. Please check your connection and try again.', 'dragon-glow' ),
            ),
        ) );
    }

    // Accessibility Statement page specific styles
    if ( is_page_template( 'page-templates/template-accessibility-statement.php' ) ) {
        // Geist (Vercel) — scoped chỉ cho trang này, không đổi font theme chung.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-accessibility-statement',
            DG_URI . '/assets/css/accessibility-statement.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        wp_enqueue_script_module(
            'dg-accessibility-statement',
            DG_URI . '/assets/js/accessibility-statement.js',
            array(),
            DG_VERSION
        );
    }

    // Gift Cards page specific styles
    if ( is_page_template( 'page-templates/template-gift-cards.php' ) ) {
        // Geist (Vercel) — không có trên Google Fonts, nạp qua Fontsource CDN.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-gift-cards',
            DG_URI . '/assets/css/gift-cards.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
        // Mobile placement của card preview — classic script, không phụ thuộc Motion
        // (nếu CDN Motion chặn/chậm thì ES module gift-cards.js bị skip toàn bộ).
        wp_enqueue_script(
            'dg-gift-cards-card-preview',
            DG_URI . '/assets/js/gift-cards-card-preview.js',
            array(),
            DG_VERSION,
            true
        );
        // Shared gift-card denomination state — classic script, no deps.
        // Owns the chip / hidden input / submit label / preview image so the
        // lightbox (gift-cards-zoom.js) can sync the page when the user
        // browses other denominations inside the modal.
        wp_enqueue_script(
            'dg-gift-value',
            DG_URI . '/assets/js/lib/gift-value.js',
            array( 'dg-money' ),
            DG_VERSION,
            true
        );
        // Lightbox xem ảnh thẻ quà — classic script độc lập để hoạt động
        // kể cả khi ES module gift-cards.js bị skip (CDN Motion lỗi/chậm).
        wp_enqueue_script(
            'dg-gift-cards-zoom',
            DG_URI . '/assets/js/gift-cards-zoom.js',
            array( 'dg-gift-value', 'dg-zoom-lightbox' ),
            DG_VERSION,
            true
        );
        wp_enqueue_script_module(
            'dg-gift-cards',
            DG_URI . '/assets/js/gift-cards.js',
            array(),
            DG_VERSION
        );
    }
    // Localize script — truyền data PHP → JS
    wp_localize_script( 'dg-main', 'dgAjax', array(
        'url'     => admin_url( 'admin-ajax.php' ),
        'nonce'   => wp_create_nonce( 'dg_nonce' ),
        'cartUrl' => function_exists('dg_get_cart_url') ? dg_get_cart_url() : home_url( '/cart/' ),
        'shopLoginUrl' => is_user_logged_in() ? '' : wp_login_url(),
        'i18n'    => array(
            'Processing...'    => __( 'Processing...', 'dragon-glow' ),
            'Buy Now'         => __( 'Buy Now', 'dragon-glow' ),
            'Something went wrong. Please try again.' => __( 'Something went wrong. Please try again.', 'dragon-glow' ),
            'Network error. Please check your connection and try again.' => __( 'Network error. Please check your connection and try again.', 'dragon-glow' ),
            'Network error.'  => __( 'Network error.', 'dragon-glow' ),
            'Added'             => __( 'Added', 'dragon-glow' ),
            'Could not add to bag.' => __( 'Could not add to bag.', 'dragon-glow' ),
            // Quick-add optimistic toggle (assets/js/quick-add-to-cart.js).
            'Could not remove item.' => __( 'Could not remove item.', 'dragon-glow' ),
            // Screen-reader strings for the cart-count badge on the
            // mobile/tablet menu toggle (assets/js/lib/cart-badge.js).
            'itemSingular'     => __( '1 item in bag', 'dragon-glow' ),
            'itemPlural'       => __( '%d items in bag', 'dragon-glow' ),
            // Screen-reader strings for the COMBINED badge on the
            // mobile/tablet menu toggle (assets/js/lib/nav-badge.js).
            'navItemSingular'  => __( '1 item', 'dragon-glow' ),
            'navItemPlural'    => __( '%d items', 'dragon-glow' ),
            // Screen-reader strings for the wishlist badge in the mobile
            // drawer (assets/js/lib/wishlist-toggle.js).
            'savedSingular'    => __( '1 saved item', 'dragon-glow' ),
            'savedPlural'      => __( '%d saved items', 'dragon-glow' ),
        ),
    ) );

    // Quick Add to Cart — loads on any page with .dg-quick-add buttons (Shop grid, etc.)
    // Optimistic flow: paints the "Added" state synchronously and reports
    // failures through the site-wide toast system (window.DGToast).
    wp_enqueue_script(
        'dg-quick-add-to-cart',
        DG_URI . '/assets/js/quick-add-to-cart.js',
        array( 'dg-cart-api', 'dg-cart-badge', 'dg-toast' ),
        DG_VERSION,
        true
    );

    // Buy Now handler — loads on any page with Buy Now buttons (product detail, shop).
    wp_enqueue_script(
        'dg-buy-now',
        DG_URI . '/assets/js/buy-now.js',
        array( 'dg-cart-api' ),
        DG_VERSION,
        true
    );
}