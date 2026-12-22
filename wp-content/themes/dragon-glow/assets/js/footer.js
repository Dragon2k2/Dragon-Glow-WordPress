/**
 * Dragon Glow — Footer Link Active State Handler
 *
 * Manages active/inactive states for footer navigation links.
 * - On page load: sync .is-active class from server-side aria-current="page"
 * - On click: clear the active state (both .is-active and aria-current) from all
 *   links, then mark the clicked link as the single active one during loading
 * - After the new page loads: sync .is-active from aria-current="page"
 * - On bfcache restore: restore the server-rendered active link
 *
 * @package Dragon_Glow
 */

( function() {
	'use strict';

	/**
	 * Initialize footer link active state handler.
	 */
	function initFooterActiveState() {
		// Get all footer links
		const footerLinks = document.querySelectorAll( '.dg-footer-link' );

		if ( ! footerLinks.length ) {
			return; // No footer links found
		}

		// The link that was active when the server rendered this page. Kept in
		// memory so a bfcache restore can undo the click-time mutation below.
		const serverActiveLink = Array.from( footerLinks ).find( ( link ) => {
			return 'page' === link.getAttribute( 'aria-current' );
		} ) || null;

		// On page load, sync active state based on aria-current="page"
		// (set server-side by PHP is_page() checks)
		syncActiveStateFromServerAttribute( footerLinks );

		// On click, remove active state instantly from all links before navigation
		// This ensures the old active state disappears during page loading
		footerLinks.forEach( ( link ) => {
			link.addEventListener( 'click', ( e ) => {
				handleFooterLinkClick( e, footerLinks );
			} );
		} );

		// After new page loads (or page shows from bfcache), restore active state
		window.addEventListener( 'load', () => {
			syncActiveStateFromServerAttribute( footerLinks );
		} );
		window.addEventListener( 'pageshow', ( e ) => {
			if ( e.persisted ) {
				setSingleActiveLink( footerLinks, serverActiveLink );
			}
		} );
	}

	/**
	 * Sync active state from server-side aria-current="page" attribute.
	 *
	 * The PHP template sets aria-current="page" on links to the current page.
	 * Convert this to .is-active class so CSS styles take effect.
	 *
	 * @param {NodeList} links - Footer links to check.
	 */
	function syncActiveStateFromServerAttribute( links ) {
		links.forEach( ( link ) => {
			if ( 'page' === link.getAttribute( 'aria-current' ) ) {
				link.classList.add( 'is-active' );
			} else {
				link.classList.remove( 'is-active' );
			}
		} );
	}

	/**
	 * Mark exactly one link as active, clearing the rest.
	 *
	 * Both the class and the aria-current attribute are moved together:
	 * footer.css styles `.is-active` and `[aria-current="page"]` equally, so
	 * removing only the class would leave the previous page's link styled
	 * while the clicked link is also styled (two active links during loading).
	 *
	 * @param {NodeList} links - Footer links to update.
	 * @param {Element|null} activeLink - Link to mark active, or null for none.
	 */
	function setSingleActiveLink( links, activeLink ) {
		links.forEach( ( link ) => {
			link.classList.remove( 'is-active' );
			link.removeAttribute( 'aria-current' );
		} );

		if ( activeLink ) {
			activeLink.classList.add( 'is-active' );
			activeLink.setAttribute( 'aria-current', 'page' );
		}
	}

	/**
	 * Handle footer link click.
	 *
	 * Clear active state from all links, then mark the clicked link as the
	 * only active one for immediate visual feedback during page loading.
	 * Server-side aria-current will be restored after page load.
	 *
	 * @param {Event} e - Click event.
	 * @param {NodeList} links - Footer links.
	 */
	function handleFooterLinkClick( e, links ) {
		setSingleActiveLink( links, e.currentTarget );
	}

	// Initialize on DOM ready
	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', initFooterActiveState );
	} else {
		initFooterActiveState();
	}
}() );
