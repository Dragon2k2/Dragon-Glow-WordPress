/* Verify the DESKTOP primary nav active state on localhost across all primary
   routes, and check the mobile drawer still has exactly one active item.

   Run: node tmp-resp/header-nav-active/verify-all.cjs
*/
'use strict';

const { chromium } = require('playwright');
const { openPage } = require('../lib/target.cjs');

const ROUTES = [
	{ path: '/', want: 'Home' },
	{ path: '/shop/', want: 'Shop' },
	{ path: '/our-story/', want: 'Our Story' },
	{ path: '/contact/', want: 'Contact' },
];

const GOLD = 'rgb(201, 162, 75)';
const DARK = 'rgb(28, 27, 27)';

(async () => {
	const browser = await chromium.launch({ channel: 'chrome', headless: true });
	let pass = 0;
	let fail = 0;
	const check = (label, ok, detail = '') => {
		if ( ok ) { pass++; console.log(`  PASS  ${label}`); }
		else { fail++; console.log(`  FAIL  ${label}${detail ? ' -> ' + detail : ''}`); }
	};

	try {
		for ( const route of ROUTES ) {
			console.log(`\n=== ${route.path} (want active: ${route.want}) ===`);
			const { page, done } = await openPage( browser, { path: route.path, width: 1280, waitFor: '.dg-nav-primary' } );
			await page.waitForTimeout( 300 );

			const desktop = await page.evaluate( () => {
				const ul = document.querySelector( '.dg-nav-primary > ul' );
				return [...ul.children].map( ( li ) => {
					const a = li.querySelector( 'a' );
					const span = a?.querySelector( 'span' );
					const cs = span ? getComputedStyle( span ) : null;
					return {
						text: ( span || a || li ).textContent.trim(),
						current: /\bcurrent-menu-item\b|\bcurrent_page_item\b/.test( li.className ),
						aria: a?.getAttribute( 'aria-current' ) || null,
						color: cs?.color || null,
						weight: cs?.fontWeight || null,
					};
				} );
			} );

			const activeDesktop = desktop.filter( ( i ) => i.current || i.aria );
			check( 'desktop: exactly one active item', activeDesktop.length === 1,
				`found ${activeDesktop.length}: ${activeDesktop.map( ( i ) => i.text ).join( ', ' )}` );
			if ( activeDesktop[ 0 ] ) {
				check( `desktop: active is "${route.want}"`, activeDesktop[ 0 ].text === route.want, activeDesktop[ 0 ].text );
				check( 'desktop: active has aria-current=page', activeDesktop[ 0 ].aria === 'page', String( activeDesktop[ 0 ].aria ) );
				check( 'desktop: active label color is accent-alt gold', activeDesktop[ 0 ].color === GOLD, String( activeDesktop[ 0 ].color ) );
			}
			for ( const item of desktop.filter( ( i ) => ! i.current && ! i.aria ) ) {
				check( `desktop: "${item.text}" resting color is dark`, item.color === DARK, String( item.color ) );
			}

			// Mobile drawer regression: same location + request-path guard applies to the drawer.
			const drawer = await page.evaluate( () => {
				const ul = document.querySelector( '#dg-mobile-menu .dg-mobile-menu__list' );
				if ( ! ul ) return null;
				return [...ul.querySelectorAll( ':scope > li' )].map( ( li ) => {
					const a = li.querySelector( 'a' );
					const label = a?.querySelector( '.dg-mobile-menu__label, span' );
					return {
						text: ( label || a || li ).textContent.trim().slice( 0, 20 ),
						current: /\bcurrent-menu-item\b/.test( li.className ),
						aria: a?.getAttribute( 'aria-current' ) || null,
					};
				} );
			} );
			check( 'drawer: exists', !! drawer );
			if ( drawer ) {
				const activeDrawer = drawer.filter( ( i ) => i.current );
				check( 'drawer: exactly one current-menu-item', activeDrawer.length === 1,
					`found ${activeDrawer.length}: ${activeDrawer.map( ( i ) => i.text ).join( ', ' )}` );
				check( 'drawer: active has aria-current=page', activeDrawer.some( ( i ) => i.aria === 'page' ) );
			}

			await done();
		}
	} finally {
		await browser.close();
	}

	console.log( `\n${fail === 0 ? 'ALL PASS' : 'FAILED'} (${pass} passed, ${fail} failed)` );
	process.exitCode = fail === 0 ? 0 : 1;
})();
