/** Accessibility Statement section reveals. */
import { animate, inView } from 'https://cdn.jsdelivr.net/npm/motion@11/+esm';

const header = document.querySelector( '.dg-accessibility-header[data-sr]' );
if ( header && ! matchMedia( '(prefers-reduced-motion: reduce)' ).matches ) {
	inView( header, () => {
		animate( header, { opacity: [ 0, 1 ], y: [ 22, 0 ] }, { duration: 0.6, ease: [ 0.16, 1, 0.3, 1 ] } );
	}, { amount: 0.2 } );
}
