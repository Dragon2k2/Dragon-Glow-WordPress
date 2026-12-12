/**
 * Live end-to-end check of the Add to Cart icon through the REAL product.js
 * flow, not a simulated class toggle.
 *
 * Steps:
 *  1. Inject the CSS delta that is not deployed yet (site is stale).
 *  2. Click the button and observe the loading state product.js builds with
 *     `replaceChildren(span.dg-product-cart__loading-icon, span.label)`.
 *  3. Wait for the AJAX round trip and inspect the confirmation state.
 *  4. Click again to remove the item and verify the icon returns.
 *
 * The point is that product.js rewrites the button wholesale. If the icon were
 * real markup it would be gone after step 2. As generated content it must
 * survive loading, success, removal and rollback.
 */
// eslint-disable-next-line no-unused-vars
const liveFlow = async () => {
	const btn = document.querySelector( '#product-info form.cart .single_add_to_cart_button' );
	const after = () => getComputedStyle( btn, '::after' ).content;
	const wait = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

	const out = { idle: after(), steps: [] };

	btn.click();
	await wait( 30 );
	out.duringLoading = {
		after: after(),
		classes: btn.className,
		children: [ ...btn.children ].map( ( c ) => c.className ),
		text: btn.textContent.trim(),
	};

	// Wait for the AJAX response (theme endpoint + WooCommerce store).
	for ( let i = 0; i < 60; i++ ) {
		if ( btn.classList.contains( 'added' ) || ! btn.classList.contains( 'loading' ) ) break;
		await wait( 100 );
	}
	out.added = { after: after(), classes: btn.className, text: btn.textContent.trim() };

	// Second click removes the item and restores the original label.
	btn.click();
	for ( let i = 0; i < 60; i++ ) {
		if ( ! btn.classList.contains( 'loading' ) && ! btn.classList.contains( 'added' ) ) break;
		await wait( 100 );
	}
	out.restored = { after: after(), classes: btn.className, text: btn.textContent.trim() };

	return out;
};
