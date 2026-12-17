<?php
/**
 * Dragon Glow — Global Navigation
 * Glassmorphism sticky nav: logo | menu | search + icons
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/*
 * Server-side caching is disabled for this theme via the `send_headers` hook
 * (registered in inc/enqueue.php). It used to be done with three `header()`
 * calls right here, but this template part renders AFTER `wp_head()` has
 * already flushed output, so the calls emitted "Cannot modify header
 * information - headers already sent" warnings on every /cart/ and /checkout/
 * request (WooCommerce sends its own `nocache_headers()` first there, which
 * makes the buffer flush earlier). Headers must be sent from `send_headers`.
 */

$cart_count   = dg_get_cart_item_count();
$wishlist_count = dg_get_wishlist_count();
$wishlist_url = get_permalink( get_page_by_path( 'wishlist' ) ) ?: home_url( '/wishlist/' );
?>
<nav class="glass-nav header-nav<?php echo is_user_logged_in() ? ' header-nav--logged-in' : ''; ?> sticky top-0 z-[100] w-full" role="navigation" aria-label="Primary navigation">
	<div class="dg-nav-container flex justify-between items-center px-margin-mobile md:px-margin-desktop py-4 max-w-container-max-width mx-auto">
		<!-- Logo + Brand Name (left) -->
		<div class="dg-nav-brand-group flex items-center lg:gap-3">
			<a href="<?php echo esc_url( home_url( '/' ) ); ?>"
			   class="dg-nav-logo hover:opacity-80 transition-opacity"
			   aria-label="<?php bloginfo( 'name' ); ?> - Home">
				<img src="<?php echo esc_url( add_query_arg( 'ver', DG_VERSION, DG_URI . '/assets/images/logo/logo-mark.webp' ) ); ?>"
				     class="dg-nav-brand__mark"
				     width="192" height="192"
				     alt=""
				     decoding="async"
				     fetchpriority="high">
			</a>
			<span class="dg-nav-brand-name font-headline text-headline-md font-bold tracking-tight text-primary">
				<?php bloginfo( 'name' ); ?>
			</span>
		</div>

		<!-- Primary Nav Menu (hidden on mobile/tablet, shown on desktop) -->
		<div class="dg-nav-primary hidden lg:flex gap-6">
			<?php
			if ( has_nav_menu( 'primary' ) ) {
				wp_nav_menu( array(
					'theme_location' => 'primary',
					'container'      => false,
					'menu_class'     => 'flex gap-6 items-center',
					'fallback_cb'    => false,
					'items_wrap'     => '<ul id="%1$s" class="%2$s">%3$s</ul>',
					'item_spacing'   => 'discard',
					'link_before'    => '<span class="font-body text-body-md text-on-surface hover:text-primary transition-colors">',
					'link_after'     => '</span>',
				) );
			} else {
				$shop_url = dg_is_woocommerce_active()
					? get_permalink( wc_get_page_id( 'shop' ) )
					: ( get_permalink( get_page_by_path( 'shop' ) ) ?: home_url( '/shop/' ) );
				$our_story_page = get_page_by_path( 'our-story' );
				$our_story_url  = $our_story_page
					? get_permalink( $our_story_page )
					: esc_url( home_url( '/our-story/' ) );
				$contact_page = get_page_by_path( 'contact' );
				$contact_url  = $contact_page
					? get_permalink( $contact_page )
					: esc_url( home_url( '/contact/' ) );
				?>
				<ul class="flex gap-6 items-center">
					<li><a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="font-body text-body-md text-on-surface hover:text-primary transition-colors"><?php esc_html_e( 'Home', 'dragon-glow' ); ?></a></li>
					<li><a href="<?php echo esc_url( $shop_url ); ?>" class="font-body text-body-md text-on-surface hover:text-primary transition-colors"><?php esc_html_e( 'Shop', 'dragon-glow' ); ?></a></li>
					<li><a href="<?php echo $our_story_url; ?>" class="font-body text-body-md text-on-surface hover:text-primary transition-colors"><?php esc_html_e( 'About', 'dragon-glow' ); ?></a></li>
					<li><a href="<?php echo $contact_url; ?>" class="font-body text-body-md text-on-surface hover:text-primary transition-colors"><?php esc_html_e( 'Contact', 'dragon-glow' ); ?></a></li>
				</ul>
				<?php
			}
			?>
		</div>

		<!-- Right side: Icons or Toggle Button -->
		<?php if ( is_user_logged_in() ) : ?>
		<div class="dg-nav-actions flex items-center gap-3">
			<?php get_template_part( 'template-parts/global/language-switcher' ); ?>
			<a href="<?php echo esc_url( $wishlist_url ); ?>"
			   class="dg-nav-actions__link"
			   aria-label="<?php esc_attr_e( 'Wishlist', 'dragon-glow' ); ?>">
				<span class="material-symbols-outlined">favorite</span>
				<?php echo dg_render_wishlist_count_badge( $wishlist_count ); ?>
			</a>

			<a href="<?php echo esc_url( dg_get_cart_url() ); ?>"
			   class="dg-nav-actions__link"
			   aria-label="<?php esc_attr_e( 'Cart', 'dragon-glow' ); ?>">
				<span class="material-symbols-outlined">shopping_bag</span>
				<?php echo dg_render_cart_count_badge( $cart_count ); ?>
			</a>

			<?php get_template_part( 'template-parts/global/account-menu' ); ?>

			<?php
			/* Combined counter badge on the mobile/tablet menu toggle.

			   Below 1024px the desktop heart and bag icons are hidden
			   (`hidden lg:block`), so this 40×40px toggle is the only
			   element that can surface a counter at a glance. It can only
			   carry one pill, so it shows bag + wishlist combined — see
			   `dg_render_nav_count_badge()` for the rationale.

			   The badge has its own class (`.dg-nav-badge`), NOT
			   `.dg-cart-count`: the cart painter writes the cart count
			   into every `.dg-cart-count` element and would overwrite
			   the combined value. `assets/js/lib/nav-badge.js` owns this
			   badge and keeps it in sync with both counters.

			   `data-dg-label` keeps the untranslated-by-JS base label so
			   the badge module can rebuild a screen-reader friendly
			   aria-label ("Menu, 3 items") whenever the count changes.
			   The badge itself is decorative for AT (the button label
			   carries the information). */
			$nav_total = $cart_count + $wishlist_count;
			// `esc_attr__()` (NOT `esc_attr_e()`) — the `_e` variant ECHOES the
			// string, which would print a stray "Menu" text node into the
			// markup and leave `$nav_aria` as null.
			$nav_aria  = esc_attr__( 'Menu', 'dragon-glow' );
			if ( $nav_total > 0 ) {
				$nav_aria = sprintf(
					'%s, %s',
					$nav_aria,
					esc_attr(
						1 === $nav_total
							? __( '1 item', 'dragon-glow' )
							: sprintf( __( '%d items', 'dragon-glow' ), $nav_total )
					)
				);
			}
			?>
			<button class="dg-nav-toggle lg:hidden p-2 text-primary relative" id="dg-mobile-menu-toggle"
				aria-label="<?php echo esc_attr( $nav_aria ); ?>"
				aria-expanded="false" aria-controls="dg-mobile-menu"
				data-dg-label="<?php esc_attr_e( 'Menu', 'dragon-glow' ); ?>">
				<span class="material-symbols-outlined">menu</span>
				<?php
				echo dg_render_nav_count_badge( $cart_count, $wishlist_count );
				?>
			</button>
		</div>
		<?php else : ?>
		<!-- Auth Buttons: Log In / Sign Up (visible on all breakpoints when logged out) -->
		<div class="dg-nav-auth-group">
			<?php get_template_part( 'template-parts/global/language-switcher' ); ?>
			<a href="<?php echo esc_url( dg_auth_gate_url_with_return() ); ?>"
			   class="dg-nav-auth-btn dg-nav-auth-btn--login">
				<?php esc_html_e( 'Log in', 'dragon-glow' ); ?>
			</a>
			<a href="<?php echo esc_url( dg_auth_gate_url_with_return( 'register' ) ); ?>"
			   class="dg-nav-auth-btn dg-nav-auth-btn--signup">
				<?php esc_html_e( 'Sign up', 'dragon-glow' ); ?>
			</a>
		</div>
		<?php endif; ?>
	</div>
</nav>

<!-- Mobile Menu Backdrop -->
<div id="dg-mobile-menu-backdrop"></div>

<!-- Mobile Menu Drawer -->
<div class="lg:hidden" id="dg-mobile-menu">
	<!-- Menu Header -->
	<div class="dg-mobile-menu__header">
		<a href="<?php echo esc_url( home_url( '/' ) ); ?>" 
		   class="dg-mobile-menu__logo"
		   aria-label="<?php bloginfo( 'name' ); ?> - Home">
			<img src="<?php echo esc_url( add_query_arg( 'ver', DG_VERSION, DG_URI . '/assets/images/logo/logo-mark.webp' ) ); ?>"
			     class="dg-mobile-menu__logo-mark"
			     alt=""
			     decoding="async">
		</a>
		<span class="dg-mobile-menu__brand-name"><?php bloginfo( 'name' ); ?></span>
		<button class="dg-mobile-menu__close" id="dg-mobile-menu-close" aria-label="<?php esc_attr_e( 'Close menu', 'dragon-glow' ); ?>">
			<span class="material-symbols-outlined">close</span>
		</button>
	</div>

	<!-- Primary Menu Items -->
	<?php
	wp_nav_menu( array(
		'theme_location' => 'primary',
		'container'      => false,
		'menu_class'     => 'dg-mobile-menu__list flex flex-col px-margin-mobile py-4 gap-4 border-t border-outline-variant/20',
		'fallback_cb'    => false,
		/* `dg-mobile-menu__label` is the drawer's own hook for the label
		   colour — see §4 of header-nav.css. `text-on-surface` stays for
		   the resting look; the active state overrides through the label
		   class instead of fighting Tailwind on the <a>. */
		'link_before'    => '<span class="dg-mobile-menu__label font-body text-body-md text-on-surface">',
		'link_after'     => '</span>',
		'item_spacing'   => 'discard',
	) );
	?>

	<?php if ( is_user_logged_in() ) : ?>
	<div class="dg-mobile-menu__language">
		<?php get_template_part( 'template-parts/global/language-switcher' ); ?>
	</div>
	<?php endif; ?>

	<!-- Sign Out Button — Logged-In Users Only -->
	<?php if ( is_user_logged_in() ) : ?>
	<div class="dg-mobile-menu__auth-group">
		<a href="<?php echo esc_url( wp_logout_url( home_url() ) ); ?>"
		   class="dg-mobile-menu__auth-btn dg-mobile-menu__auth-btn--logout"
		   data-dg-signout
		   aria-haspopup="dialog">
			<span class="material-symbols-outlined">logout</span>
			<span class="font-body text-body-md"><?php esc_html_e( 'Sign out', 'dragon-glow' ); ?></span>
		</a>
	</div>
	<?php else : ?>
	<!-- Auth Buttons: Log In / Sign Up — Logged-Out Users Only -->
	<div class="dg-mobile-menu__auth-group">
		<a href="<?php echo esc_url( dg_auth_gate_url_with_return() ); ?>"
		   class="dg-mobile-menu__auth-btn dg-mobile-menu__auth-btn--login">
			<span class="material-symbols-outlined">login</span>
			<span class="font-body text-body-md"><?php esc_html_e( 'Log in', 'dragon-glow' ); ?></span>
		</a>
		<a href="<?php echo esc_url( dg_auth_gate_url_with_return( 'register' ) ); ?>"
		   class="dg-mobile-menu__auth-btn dg-mobile-menu__auth-btn--signup">
			<span class="material-symbols-outlined">person_add</span>
			<span class="font-body text-body-md"><?php esc_html_e( 'Sign up', 'dragon-glow' ); ?></span>
		</a>
	</div>
	<?php endif; ?>
</div>
