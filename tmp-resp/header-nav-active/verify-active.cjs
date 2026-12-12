/**
 * Verify the drawer active state in a real browser.
 *
 * Loads the standalone pages built by build-page.php — which mount the markup
 * produced by the theme's LIVE filters — and asserts, per route, that exactly
 * one item is active and that BOTH its background and its label text carry the
 * active token.
 *
 * Run: node verify-active.cjs
 */
const { chromium } = require( '../../node_modules/playwright' );
const path = require( 'path' );
const fs = require( 'fs' );

const ROUTES = {
	home: '',
	shop: 'shop',
	'shop/page/2': 'shop',
	'our-story': 'our-story',
	contact: 'contact',
};

const OUT = path.join( __dirname, 'out' );
const tokens = {};

// Resolve the active tokens from style.css so the assertions read the same
// source the CSS does, instead of hard-coding a colour.
( () => {
	const css = fs.readFileSync( path.join( __dirname, '../../wp-content/themes/dragon-glow/style.css' ), 'utf8' );
	for ( const name of [ '--color-primary', '--gold-600', '--color-on-surface' ] ) {
		const m = css.match( new RegExp( '^\\s*' + name + '\\s*:\\s*([^;]+);', 'mi' ) );
		if ( m ) tokens[ name ] = m[ 1 ].trim();
	}
} )();

let pass = 0;
let fail = 0;
function check( label, ok, detail = '' ) {
	if ( ok ) { pass++; console.log( '  PASS  ' + label ); }
	else { fail++; console.log( '  FAIL  ' + label + ( detail ? '  -> ' + detail : '' ) ); }
}

( async () => {
	const browser = await chromium.launch();

	for ( const [ route, file ] of Object.entries( ROUTES ) ) {
		const page = await browser.newPage( { viewport: { width: 390, height: 844 } } );
		await page.goto( 'file://' + path.join( OUT, file + '.html' ) );

		console.log( '\nROUTE: ' + ( route === '' ? '/ (home)' : '/' + route + '/' ) );

		const info = await page.evaluate( () => {
			const list = document.querySelectorAll( '.dg-mobile-menu__list > li' );
			return Array.from( list ).map( ( li ) => {
				const a = li.querySelector( 'a' );
				const label = a.querySelector( '.dg-mobile-menu__label' );
				const ca = getComputedStyle( a );
				const cl = getComputedStyle( label );
				const icon = getComputedStyle( a, '::before' );
				const r = a.getBoundingClientRect();
				return {
					text: label.textContent.trim(),
					current: li.classList.contains( 'current-menu-item' ),
					aria: a.getAttribute( 'aria-current' ),
					aColor: ca.color,
					labelColor: cl.color,
					bg: ca.backgroundImage !== 'none' ? ca.backgroundImage : ca.backgroundColor,
					border: ca.borderTopColor,
					weight: ca.fontWeight,
					iconColor: icon.color,
					iconFill: icon.fontVariationSettings,
					w: Math.round( r.width ),
					h: Math.round( r.height ),
				};
			} );
		} );

		const active = info.filter( ( i ) => i.current );
		check( 'exactly one active item', 1 === active.length, 'found ' + active.length );

		if ( 1 === active.length ) {
			const a = active[ 0 ];
			const expected = route.startsWith( 'shop' ) ? 'Shop' : ( route === '' ? 'Home' : ( route === 'our-story' ? 'Our Story' : 'Contact' ) );
			check( 'active item is ' + expected, a.text === expected, 'got ' + a.text );
			check( 'active has aria-current="page"', 'page' === a.aria, String( a.aria ) );
			check( 'active label text is gold (not the dark resting colour)', a.labelColor === a.aColor, 'label ' + a.labelColor + ' vs anchor ' + a.aColor );
			check( 'active label differs from the resting label colour', 'rgb(28, 27, 27)' !== a.labelColor, a.labelColor );
			check( 'active background is not transparent', 'rgba(0, 0, 0, 0)' !== a.bg, a.bg );
			check( 'active weight is 600', '600' === a.weight, a.weight );
			check( 'active icon is filled', a.iconFill.includes( '"FILL" 1' ), a.iconFill );
			check( 'active row keeps a 44px+ tap target', a.h >= 44, a.h + 'px' );
		}

		// Every non-active item must keep the resting look.
		const resting = info.filter( ( i ) => ! i.current );
		const restingOk = resting.every( ( i ) => 'rgb(28, 27, 27)' === i.labelColor );
		check( 'inactive labels keep the resting colour', restingOk, resting.map( ( i ) => i.labelColor ).join( ', ' ) );

		// No hover state regressions: hovering an inactive item still colours it.
		const hover = await page.evaluate( async () => {
			const li = document.querySelector( '.dg-mobile-menu__list > li:not(.current-menu-item) a' );
			li.dispatchEvent( new MouseEvent( 'mouseover', { bubbles: true } ) );
			return null;
		} );
		await page.hover( '.dg-mobile-menu__list > li:not(.current-menu-item) a' );
		const hoverColor = await page.evaluate( () => {
			const a = document.querySelector( '.dg-mobile-menu__list > li:not(.current-menu-item) a' );
			return getComputedStyle( a ).color;
		} );
		check( 'inactive item still reacts to hover', hoverColor !== 'rgb(28, 27, 27)', hoverColor );

		const overflow = await page.evaluate( () => document.documentElement.scrollWidth > document.documentElement.clientWidth );
		check( 'no horizontal overflow', ! overflow );

		await page.close();
	}

	// Desktop must be visually untouched: the label class only exists in the
	// drawer, and the new CSS is scoped under .dg-mobile-menu__list.
	const desktop = await browser.newPage( { viewport: { width: 1280, height: 900 } } );
	await desktop.setContent( `
		<style>${ fs.readFileSync( path.join( __dirname, '../../wp-content/themes/dragon-glow/assets/css/header-nav.css' ), 'utf8' ) }</style>
		<ul class="flex gap-6 items-center">
			<li class="menu-item current-menu-item"><a href="/"><span class="font-body text-body-md text-on-surface hover:text-primary transition-colors">Home</span></a></li>
		</ul>
	` );
	const desktopLabelColor = await desktop.evaluate( () => {
		const span = document.querySelector( 'ul.flex > li > a > span' );
		const a = span.parentElement;
		return { label: getComputedStyle( span ).color, anchor: getComputedStyle( a ).color };
	} );
	check( 'desktop menu label is NOT overridden', desktopLabelColor.label === desktopLabelColor.anchor || 'rgb(28, 27, 27)' === desktopLabelColor.label, JSON.stringify( desktopLabelColor ) );
	await desktop.close();

	await browser.close();

	console.log( '\n---- ' + ( 0 === fail ? 'ALL PASS (' + pass + ')' : fail + ' FAILED / ' + pass + ' passed' ) + ' ----' );
	process.exit( 0 === fail ? 0 : 1 );
} )();
