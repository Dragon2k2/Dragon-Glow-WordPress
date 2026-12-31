/** Shared document navigation. No dependency on animation libraries. */
( function () {
	'use strict';

	const toc = document.querySelector( '[data-dg-toc]' );
	if ( ! toc ) return;

	const root = toc.closest( '[data-dg-doc-scope]' );
	const sidebar = root.querySelector( '.dg-document-toc--desktop' );
	const button = toc.querySelector( 'button' );
	const label = button.querySelector( '.dg-document-toc__label' );
	const panel = toc.querySelector( '.dg-document-toc__panel' );
	const list = panel.querySelector( '[role="listbox"]' );
	const options = Array.from( list.querySelectorAll( '[role="option"]' ) );
	const links = Array.from( sidebar.querySelectorAll( 'a' ) );
	const sections = links.map( link => document.getElementById( link.hash.slice( 1 ) ) );
	const header = document.querySelector( '.glass-nav' );
	const desktop = matchMedia( '(min-width: 1024px)' );
	const reduced = matchMedia( '(prefers-reduced-motion: reduce)' );
	let active = -1;

	function select( index ) {
		if ( index < 0 || index === active ) return;
		if ( active >= 0 ) {
			options[ active ].setAttribute( 'aria-selected', 'false' );
			links[ active ].classList.remove( 'is-active' );
			links[ active ].removeAttribute( 'aria-current' );
		}
		active = index;
		options[ index ].setAttribute( 'aria-selected', 'true' );
		links[ index ].classList.add( 'is-active' );
		links[ index ].setAttribute( 'aria-current', 'location' );
		label.textContent = links[ index ].textContent.trim();
		button.value = links[ index ].hash.slice( 1 );
	}

	function close() {
		button.setAttribute( 'aria-expanded', 'false' );
		panel.hidden = list.hidden = true;
	}

	function open() {
		const option = options.find( item => ! item.hidden && item.getAttribute( 'aria-selected' ) === 'true' ) || options.find( item => ! item.hidden );
		if ( ! option ) return;
		panel.hidden = list.hidden = false;
		button.setAttribute( 'aria-expanded', 'true' );
		option.querySelector( 'a' ).focus();
	}

	button.addEventListener( 'click', () => list.hidden ? open() : close() );
	toc.addEventListener( 'keydown', event => {
		const { key } = event;
		if ( list.hidden ) {
			if ( key === 'ArrowDown' || key === 'ArrowUp' ) {
				event.preventDefault();
				open();
			}
			return;
		}
		if ( key === 'Escape' ) {
			event.preventDefault();
			close();
			button.focus();
			return;
		}
		if ( key === ' ' && event.target.matches( 'a' ) ) {
			event.preventDefault();
			event.target.click();
			return;
		}
		const visible = options.filter( item => ! item.hidden );
		const current = visible.indexOf( event.target.closest( '[role="option"]' ) );
		const next = { Home: 0, End: visible.length - 1, ArrowDown: current + 1, ArrowUp: current - 1 }[ key ];
		if ( typeof next !== 'number' || ! visible.length ) return;
		event.preventDefault();
		visible[ ( next + visible.length ) % visible.length ].querySelector( 'a' ).focus();
	} );

	list.addEventListener( 'click', event => {
		const item = event.target.closest( '[role="option"]' );
		const index = options.indexOf( item );
		const section = sections[ index ];
		if ( ! section || item.hidden || event.ctrlKey || event.metaKey || event.shiftKey ) return;
		event.preventDefault();
		close();
		select( index );
		section.setAttribute( 'tabindex', '-1' );
		section.focus( { preventScroll: true } );
		// A translated label can change the button height. Let layout settle
		// before the browser resolves the destination of an instant jump.
		requestAnimationFrame( () => {
			section.scrollIntoView( { behavior: reduced.matches ? 'instant' : 'smooth', block: 'start' } );
		} );
		history.replaceState( history.state, '', links[ index ].hash );
	} );
	document.addEventListener( 'click', event => {
		if ( ! list.hidden && ! toc.contains( event.target ) ) close();
	} );
	toc.addEventListener( 'focusout', event => {
		if ( event.relatedTarget && ! toc.contains( event.relatedTarget ) ) close();
	} );
	desktop.addEventListener( 'change', close );

	// Use the same reference line for anchor navigation and scroll tracking.
	function sync() {
		const line = ( header?.offsetHeight || 0 ) + 2;
		let index = -1;
		for ( const [ i, section ] of sections.entries() ) {
			if ( ! section || section.hidden || options[ i ].hidden ) continue;
			if ( index === -1 ) index = i;
			if ( section.getBoundingClientRect().top > line ) break;
			index = i;
		}
		select( index );
	}

	let frame = 0;
	function scheduleSync() {
		if ( frame ) return;
		frame = requestAnimationFrame( () => {
			frame = 0;
			sync();
		} );
	}

	if ( header && 'ResizeObserver' in window ) {
		new ResizeObserver( () => {
			root.style.setProperty( '--document-toc-offset', header.offsetHeight + 'px' );
			scheduleSync();
		} ).observe( header );
	}
	// The document filter hides both sections and options without scrolling.
	new MutationObserver( scheduleSync ).observe( list, { subtree: true, attributes: true, attributeFilter: [ 'hidden' ] } );
	window.addEventListener( 'scroll', scheduleSync, { passive: true } );
	window.addEventListener( 'resize', scheduleSync );
	window.addEventListener( 'pageshow', scheduleSync );
	button.hidden = false;
	toc.classList.add( 'is-ready' );
	select( 0 );
	sync();
} )();
