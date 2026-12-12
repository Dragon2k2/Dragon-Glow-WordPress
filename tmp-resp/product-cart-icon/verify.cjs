/**
 * Inject the edited single-product.css into the live product page and measure
 * the Add to Cart icon. Run from Chrome DevTools MCP via evaluate_script with
 * the CSS inlined — this file documents the exact assertions.
 *
 * Assertions per viewport:
 *  1. ::after content is the shopping_bag ligature (not literal text: the
 *     glyph exists in the self-hosted subset).
 *  2. The icon paints BEFORE the label (order:-1) and is vertically centred.
 *  3. Button height/width do not overflow their flex slot.
 *  4. .loading hides the bag (no double icon); .added swaps it for a check.
 *  5. Desktop and mobile both keep >= 44px tap targets.
 */

// eslint-disable-next-line no-unused-vars
const PROBE = () => {
	const btn = document.querySelector( '#product-info form.cart .single_add_to_cart_button' );
	if ( ! btn ) return { error: 'button not found' };

	const measure = () => {
		const cs = getComputedStyle( btn );
		const after = getComputedStyle( btn, '::after' );
		const label = btn.textContent.trim();
		const r = btn.getBoundingClientRect();
		// The ligature must occupy real width; a glyph missing from the subset
		// falls back to text and renders much wider.
		const afterWidth = after.width;
		return {
			content: after.content,
			fontFamily: after.fontFamily,
			fontSize: after.fontSize,
			order: after.order,
			afterWidth,
			label,
			weight: cs.fontWeight,
			gap: cs.gap,
			h: Math.round( r.height ),
			w: Math.round( r.width ),
			overflowX: btn.scrollWidth > btn.clientWidth,
			variation: after.fontVariationSettings,
		};
	};

	const out = { idle: measure() };

	btn.classList.add( 'loading' );
	out.loading = measure();
	btn.classList.remove( 'loading' );

	btn.classList.add( 'added' );
	out.added = measure();
	btn.classList.remove( 'added' );

	// A missing glyph would widen the pseudo-element (it renders the whole
	// ligature name as text). 20px font => a single symbol is ~20-26px.
	out.iconIsGlyph = parseFloat( out.idle.afterWidth ) < 40;

	return out;
};
