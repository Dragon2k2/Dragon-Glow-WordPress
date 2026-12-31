/** Keep the policy and search readable even if Motion loads late or fails. */
import { animate } from 'https://cdn.jsdelivr.net/npm/motion@11/+esm';

const header = document.querySelector( '.dg-cookie-header[data-sr]' );
if ( header && ! matchMedia( '(prefers-reduced-motion: reduce)' ).matches && ! header.matches( ':focus-within' ) ) {
	animate( header, { y: [ 22, 0 ] }, { duration: 0.6, ease: [ 0.16, 1, 0.3, 1 ] } );
}
