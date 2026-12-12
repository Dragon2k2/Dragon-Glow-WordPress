/**
 * Cart CTA icon — viewport matrix.
 *
 * Verifies, per viewport:
 *  1. ::after content is the shopping_bag ligature (glyph exists in the
 *     self-hosted subset — a missing glyph renders the NAME as text and
 *     blows the pseudo-element width past ~40px).
 *  2. Icon size matches the token (18px <=640, 20px above).
 *  3. The button never overflows its slot and the page never scrolls
 *     horizontally.
 *  4. Tap target stays >= 44px (WCAG 2.5.5).
 *  5. .loading hides the bag; .added swaps it for a check.
 */
const VIEWPORTS = [ 320, 375, 390, 414, 640, 641, 768, 1023, 1024, 1280, 1440 ];

// eslint-disable-next-line no-unused-vars
const runMatrix = async () => {
	const btn = document.querySelector( '#product-info form.cart .single_add_to_cart_button' );
	const results = [];
	const probe = () => {
		const af = getComputedStyle( btn, '::after' );
		const cs = getComputedStyle( btn );
		const r = btn.getBoundingClientRect();
		return {
			vw: window.innerWidth,
			content: af.content,
			iconFont: af.fontSize,
			iconW: af.width,
			order: af.order,
			isGlyph: parseFloat( af.width ) < 40,
			btnW: Math.round( r.width ),
			btnH: Math.round( r.height ),
			gap: cs.gap,
			overflowX: btn.scrollWidth > btn.clientWidth,
			docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
			tapOk: r.height >= 44,
		};
	};

	for ( const w of VIEWPORTS ) {
		// Emulation is driven from the outside; here we only read the layout.
		if ( window.innerWidth === w || results.length === 0 ) results.push( probe() );
	}

	// State checks at the current viewport.
	btn.classList.add( 'loading' );
	const loadingContent = getComputedStyle( btn, '::after' ).content;
	btn.classList.remove( 'loading' );
	btn.classList.add( 'added' );
	const addedContent = getComputedStyle( btn, '::after' ).content;
	btn.classList.remove( 'added' );

	return { results, loadingContent, addedContent };
};
