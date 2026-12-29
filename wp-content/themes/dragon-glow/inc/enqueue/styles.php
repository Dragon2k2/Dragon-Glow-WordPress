<?php
/**
 * Dragon Glow — Style enqueues.
 *
 * All CSS enqueues (global + conditional per page/WooCommerce context).
 * Called by dg_enqueue_assets() in inc/enqueue.php before the script enqueues,
 * preserving the original single-function cascade order.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/**
 * Enqueue all theme styles.
 *
 * @return void
 */
function dg_enqueue_styles(): void {

    // style.css — chứa design token :root (--color-*) mà tất cả CSS khác phụ thuộc qua var().
    wp_enqueue_style(
        'dg-style',
        get_stylesheet_uri(),
        array(),
        DG_VERSION
    );

    // Google Fonts
    wp_enqueue_style(
        'dg-google-fonts',
        'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Montserrat:wght@400;500;600;700&family=Bodoni+Moda:ital,wght@0,500;0,600;0,700;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
        array(),
        null
    );

    // Keep icon font bytes in the render-blocking stylesheet: no separate font
    // request, CDN dependency or blank glyph interval during page loading.
    wp_enqueue_style(
        'dg-material-symbols',
        DG_URI . '/assets/css/material-symbols.css',
        array(),
        DG_VERSION
    );

    // Main theme CSS
	wp_enqueue_style(
		'dg-main',
		DG_URI . '/assets/css/main.css',
		array( 'dg-style', 'dg-google-fonts', 'dg-material-symbols' ),
		DG_VERSION
	);

    if ( is_404() ) {
        wp_enqueue_style( 'dg-not-found', DG_URI . '/assets/css/404.css', array( 'dg-main' ), DG_VERSION );
    }

    // Shared gold scrollbars — the document root uses the component on every page.
    wp_enqueue_style(
        'dg-scrollbar',
        DG_URI . '/assets/css/scrollbar.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // Shared image lightbox — used by the single product gallery and the
    // gift cards preview. Enqueued globally because the trigger markup is
    // rendered by more than one template; the stylesheet is small and the
    // rules are all scoped to `.dg-zoom-modal*` / `.dg-zoom-trigger`.
    wp_enqueue_style(
        'dg-zoom-lightbox',
        DG_URI . '/assets/css/zoom-lightbox.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // Footer CSS (global, loaded on all pages)
    wp_enqueue_style(
        'dg-footer',
        DG_URI . '/assets/css/footer.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // Toast notification system (global, loaded on all pages) — window.DGToast
    // consumers: account.js (WC notice bridge), future cart/wishlist/etc.
    wp_enqueue_style(
        'dg-toast',
        DG_URI . '/assets/css/toast.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // Shared search-field component — the bar itself (surface, focus ring,
    // overlay status). Used by the FAQ, Help Center and Privacy Policy page
    // templates via dg_render_search_field(); enqueued globally for the same
    // reason as the clear button below: three page types render it and the
    // file is small. The clear button inside the bar is the separate
    // `dg-search-clear` handle.
    wp_enqueue_style(
        'dg-search-field',
        DG_URI . '/assets/css/search-field.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // Shared search-field clear button — used by the FAQ, Help Center and
    // Privacy Policy search bars. Global for the same reason as the zoom
    // lightbox below: the trigger markup is rendered by three templates, the
    // rules are entirely scoped to `.dg-search-clear`, and one shared file
    // beats duplicating ~90 lines into three page stylesheets.
    wp_enqueue_style(
        'dg-search-clear',
        DG_URI . '/assets/css/search-clear.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // Shared "no results" card under any search field. Six page types render
    // it through dg_render_search_empty(): FAQ, Help Center and the four
    // legal documents. The block is small; loading it unconditionally keeps
    // the enqueue tree flat and avoids a stale full-page cache dropping a
    // conditional <link>.
    wp_enqueue_style(
        'dg-search-empty',
        DG_URI . '/assets/css/search-empty.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // Hidden-attribute contract for the shared document filter: without these
    // two rules an author `display` on a section / TOC link would win over the
    // UA default for `[hidden]`, leaving filtered items on screen.
    wp_enqueue_style(
        'dg-doc-filter',
        DG_URI . '/assets/css/doc-filter.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // Header Navigation CSS (global, loaded on all pages)
    // Includes responsive mobile menu with icons, desktop nav styling
    wp_enqueue_style(
        'dg-header-nav',
        DG_URI . '/assets/css/header-nav.css',
        array( 'dg-main' ),
        DG_VERSION
    );

    // WooCommerce CSS (chỉ load khi có WooCommerce).
    // Shared styles load site-wide; page-scoped styles load conditionally and
    // depend on 'dg-woocommerce' so they always print after the shared file
    // (preserving the original single-file cascade order).
    if ( dg_is_woocommerce_active() ) {
        // Shared: notices, product loop, breadcrumb, sale flash, form inputs,
        // order details, coupon, pagination — reused across WooCommerce pages.
        wp_enqueue_style(
            'dg-woocommerce',
            DG_URI . '/assets/css/woocommerce.css',
            array( 'dg-main' ),
            DG_VERSION
        );

        // Single product page.
        if ( is_product() ) {
            wp_enqueue_style(
                'dg-woocommerce-single-product',
                DG_URI . '/assets/css/single-product.css',
                array( 'dg-woocommerce' ),
                DG_VERSION
            );
        }

        // Checkout page.
        if ( is_checkout() ) {
            wp_enqueue_style(
                'dg-woocommerce-checkout-page',
                DG_URI . '/assets/css/checkout-page.css',
                array( 'dg-woocommerce' ),
                DG_VERSION
            );
        }

// My Account page.
		// Enqueued whenever WC is active so the stylesheet ships alongside
		// the page template regardless of which endpoint URL was used to
		// reach the account area (`/my-account/`, `/?page_id=N`, custom
		// endpoint slug, etc.). Selectors in account.css are all scoped to
		// `.dg-account*` so the cost of loading it on other WC pages is
		// negligible (no visible style change) and it avoids the failure
		// mode where a stale full-page cache (e.g. W3 Total Cache) drops
		// the conditional <link>.
		if ( dg_is_woocommerce_active() ) {
			wp_enqueue_style(
				'dg-woocommerce-account',
				DG_URI . '/assets/css/account.css',
				array( 'dg-woocommerce' ),
				DG_VERSION
			);

		// Signed-out auth gate (Sign in / Create account) — Heritage Gold
		// visual style, scoped to `.dg-account-auth*` / `.dg-login*` only.
		// Loaded only when the visitor isn't logged in, since logged-in
		// customers never see this markup.
		if ( is_account_page() && ! is_user_logged_in() ) {
			wp_enqueue_style(
				'dg-cormorant-garamond',
				'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap',
				array(),
				null
			);
			wp_enqueue_style(
				'dg-login',
				DG_URI . '/assets/css/login.css',
				array( 'dg-woocommerce-account', 'dg-cormorant-garamond' ),
				DG_VERSION
			);
		}

		// Register endpoint (/my-account/register/) — Luminous Radiance palette
		// Port of stitch_dragon_glow_auth_portal/đăng-ký design reference.
		global $wp_query;
		if ( is_account_page() && isset( $wp_query->query_vars['register'] ) ) {
			// Plus Jakarta Sans (body) & Playfair Display (headings) already loaded globally
			// Cormorant Garamond for heritage flourishes
			wp_enqueue_style(
				'dg-cormorant-garamond',
				'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap',
				array(),
				null
			);
			wp_enqueue_style(
				'dg-register',
				DG_URI . '/assets/css/register.css',
				array( 'dg-woocommerce-account', 'dg-login', 'dg-cormorant-garamond' ),
				DG_VERSION
			);
		}
	}
	}

    // Shop page specific styles (luxury / editorial layout)
    if (
        is_page_template( 'page-templates/template-shop.php' ) ||
        ( function_exists( 'is_shop' ) && is_shop() ) ||
        ( function_exists( 'is_product_taxonomy' ) && is_product_taxonomy() )
    ) {
        // Geist (Vercel) — cho rituals section titles
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-shop',
            DG_URI . '/assets/css/shop.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
    }

    // Single product page specific styles
    if ( function_exists( 'is_product' ) && is_product() ) {
        wp_enqueue_style(
            'dg-product',
            DG_URI . '/assets/css/product.css',
            array( 'dg-main' ),
            DG_VERSION
        );
    }

    // Homepage specific styles
	if ( is_front_page() ) {
		wp_enqueue_style(
			'dg-home',
			DG_URI . '/assets/css/home.css',
			array( 'dg-main' ),
			DG_VERSION
		);
	}

    // Our Story page specific styles
    if ( is_page_template( 'page-templates/template-our-story.php' ) ) {
        wp_enqueue_style(
            'dg-our-story',
            DG_URI . '/assets/css/our-story.css',
            array( 'dg-main' ),
            DG_VERSION
        );
    }

    // Contact page specific styles
    if ( is_page_template( 'page-templates/template-contact.php' ) ) {
        wp_enqueue_style(
            'dg-contact',
            DG_URI . '/assets/css/contact.css',
            array( 'dg-main' ),
            DG_VERSION
        );
    }

    // Shipping & Returns page specific styles
    if ( is_page_template( 'page-templates/template-shipping-returns.php' ) ) {
        // Geist (Vercel) — scoped chỉ cho trang này, không đổi font theme chung.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-shipping-returns',
            DG_URI . '/assets/css/shipping-returns.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
    }

    // FAQ page specific styles
    if ( is_page_template( 'page-templates/template-faq.php' ) ) {
        // Geist (Vercel) — không có trên Google Fonts, nạp qua Fontsource CDN.
        wp_enqueue_style(
            'dg-geist',
            'https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5/index.css',
            array(),
            null
        );
        wp_enqueue_style(
            'dg-faq',
            DG_URI . '/assets/css/faq.css',
            array( 'dg-main', 'dg-geist' ),
            DG_VERSION
        );
    }

    // Wishlist page specific styles
    if ( is_page_template( 'page-templates/template-wishlist.php' ) ) {
        wp_enqueue_style(
            'dg-wishlist',
            DG_URI . '/assets/css/wishlist.css',
            array( 'dg-main' ),
            DG_VERSION
        );
    }
}

/** Load only when the careers route renders its standalone template. */
function dg_enqueue_approval_styles(): void {
    wp_enqueue_style( 'dg-approval', DG_URI . '/assets/css/approval-page.css', array( 'dg-main' ), DG_VERSION );
}