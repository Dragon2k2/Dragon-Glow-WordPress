/**
 * Dragon Glow — Privacy Policy
 * ES Module — Motion (motion.dev) vanilla API. KHÔNG React.
 *
 * Gồm: scroll spy cho sidebar nav, reveal animation.
 * Tôn trọng prefers-reduced-motion.
 *
 * @package Dragon_Glow
 */

import { animate, inView } from "https://cdn.jsdelivr.net/npm/motion@11/+esm";

( function () {
	'use strict';

	const reduce = window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
	const root = document.querySelector( '.dg-privacy' );
	if ( ! root ) {
		return;
	}

	const EASE = [ 0.16, 1, 0.3, 1 ];

	initReveal();
	initScrollSpy();
	initTocListbox();
	initSearch();

	/* ── Reveal: header + sections ─────────────────────────────── */
	function initReveal() {
		const header = root.querySelector( '.dg-privacy-header' );
		if ( header && header.hasAttribute( 'data-sr' ) ) {
			if ( reduce ) {
				header.style.opacity = 1;
				return;
			}
			inView( header, function () {
				animate( header, { opacity: [ 0, 1 ], y: [ 22, 0 ] }, { duration: 0.6, ease: EASE } );
			}, { amount: 0.2 } );
		}
	}

	/* ── Scroll Spy: highlight active nav link ─────────────────── */
	function initScrollSpy() {
		const sections = root.querySelectorAll( 'section[id]' );
		const navLinks = root.querySelectorAll( '.dg-privacy-nav-link' );
		const mobileSelect = root.querySelector( '.dg-privacy-toc-select' );

		if ( ! sections.length || ! navLinks.length ) {
			return;
		}

		const observerOptions = {
			root: null,
			rootMargin: '-15% 0px -65% 0px',
			threshold: 0
		};

		const observer = new IntersectionObserver( function ( entries ) {
			entries.forEach( function ( entry ) {
				if ( entry.isIntersecting ) {
					const id = entry.target.getAttribute( 'id' );

					// Update desktop nav
					navLinks.forEach( function ( link ) {
						link.classList.remove( 'is-active' );
						if ( link.getAttribute( 'href' ) === '#' + id ) {
							link.classList.add( 'is-active' );
						}
					} );

					// Update mobile select
					if ( mobileSelect ) {
						if ( 'value' in mobileSelect ) {
							mobileSelect.value = id;
						}
					}

					// Update mobile listbox label + selected option
					syncTocListbox( id );
				}
			} );
		}, observerOptions );

		sections.forEach( function ( section ) {
			observer.observe( section );
		} );
	}

	/* ── Mobile TOC listbox (<1024px): toggle + keyboard + sync ── */
	function initTocListbox() {
		const toc = root.querySelector( '[data-dg-toc]' );
		if ( ! toc ) {
			return;
		}
		const btn = toc.querySelector( '#dg-privacy-toc-btn' );
		const list = toc.querySelector( '#dg-privacy-toc-list' );
		if ( ! btn || ! list ) {
			return;
		}
		const label = toc.querySelector( '#dg-privacy-toc-label' );
		const items = Array.prototype.slice.call( list.querySelectorAll( '.dg-privacy-toc-item' ) );
		if ( ! items.length ) {
			return;
		}

		btn.addEventListener( 'click', function () {
			if ( isTocOpen() ) {
				closeToc( true );
			} else {
				openToc();
			}
		} );

		document.addEventListener( 'click', function ( event ) {
			if ( isTocOpen() && ! toc.contains( event.target ) ) {
				closeToc( true );
			}
		} );

		document.addEventListener( 'keydown', function ( event ) {
			if ( ! isTocOpen() ) {
				return;
			}
			if ( event.key === 'Escape' ) {
				event.preventDefault();
				closeToc( true );
			}
		} );

		btn.addEventListener( 'keydown', function ( event ) {
			if ( event.key !== 'ArrowDown' && event.key !== 'ArrowUp' ) {
				return;
			}
			event.preventDefault();
			if ( ! isTocOpen() ) {
				openToc();
			}
			focusItem( event.key === 'ArrowDown' ? 0 : items.length - 1 );
		} );

		list.addEventListener( 'keydown', function ( event ) {
			const current = items.indexOf( document.activeElement.closest( '.dg-privacy-toc-item' ) );
			if ( event.key === 'ArrowDown' ) {
				event.preventDefault();
				focusItem( current < 0 ? 0 : ( current + 1 ) % items.length );
			} else if ( event.key === 'ArrowUp' ) {
				event.preventDefault();
				focusItem( current < 0 ? items.length - 1 : ( current - 1 + items.length ) % items.length );
			} else if ( event.key === 'Home' ) {
				event.preventDefault();
				focusItem( 0 );
			} else if ( event.key === 'End' ) {
				event.preventDefault();
				focusItem( items.length - 1 );
			}
		} );

		items.forEach( function ( item ) {
			const link = item.querySelector( '.dg-privacy-toc-link' );
			if ( ! link ) {
				return;
			}
			link.addEventListener( 'click', function ( event ) {
				event.preventDefault();
				selectTocItem( item, true );
			} );
		} );

		function isTocOpen() {
			return btn.getAttribute( 'aria-expanded' ) === 'true';
		}

		function openToc() {
			btn.setAttribute( 'aria-expanded', 'true' );
			list.removeAttribute( 'hidden' );
			const panel = toc.querySelector( '.dg-privacy-toc-panel' );
			if ( panel ) {
				panel.removeAttribute( 'hidden' );
			}
		}

		function closeToc( focusBtn ) {
			btn.setAttribute( 'aria-expanded', 'false' );
			list.setAttribute( 'hidden', '' );
			const panel = toc.querySelector( '.dg-privacy-toc-panel' );
			if ( panel ) {
				panel.setAttribute( 'hidden', '' );
			}
			btn.removeAttribute( 'aria-activedescendant' );
			if ( focusBtn ) {
				btn.focus();
			}
		}

		function focusItem( index ) {
			const item = items[ index ];
			if ( ! item ) {
				return;
			}
			btn.setAttribute( 'aria-activedescendant', item.id );
			const link = item.querySelector( '.dg-privacy-toc-link' );
			if ( link ) {
				link.focus();
			}
		}

		function selectTocItem( item, closeAfter ) {
			const link = item.querySelector( '.dg-privacy-toc-link' );
			if ( ! link ) {
				return;
			}
			items.forEach( function ( other ) {
				other.setAttribute( 'aria-selected', other === item ? 'true' : 'false' );
			} );
			if ( label ) {
				label.textContent = link.textContent.trim();
			}
			if ( closeAfter ) {
				closeToc( true );
			}
			const target = document.getElementById( link.getAttribute( 'href' ).slice( 1 ) );
			if ( target ) {
				target.scrollIntoView( { behavior: reduce ? 'auto' : 'smooth', block: 'start' } );
			}
			window.history.replaceState( null, '', link.getAttribute( 'href' ) );
		}

		// Scroll-spy sync: chỉ cập nhật nhãn + option (không scroll, không history).
		window.dgSyncPrivacyToc = function ( id ) {
			const item = items.find( function ( el ) {
				const link = el.querySelector( '.dg-privacy-toc-link' );
				return link && link.getAttribute( 'href' ) === '#' + id;
			} );
			if ( ! item ) {
				return;
			}
			items.forEach( function ( other ) {
				other.setAttribute( 'aria-selected', other === item ? 'true' : 'false' );
			} );
			const link = item.querySelector( '.dg-privacy-toc-link' );
			if ( link && label && ! isTocOpen() ) {
				label.textContent = link.textContent.trim();
			}
		};
	}

	/* ── Search: filter sections + matching TOC links ─────────── */
	function initSearch() {
		const search = root.querySelector( '.dg-privacy-search' );
		const input = root.querySelector( '#dg-privacy-search' );
		const status = root.querySelector( '#dg-privacy-search-status' );
		const empty = root.querySelector( '#dg-privacy-search-empty' );
		const sections = Array.from( root.querySelectorAll( '.dg-privacy-section' ) );
		const tocLinks = Array.from( root.querySelectorAll( '.dg-privacy-nav-link, .dg-privacy-toc-item' ) );

		if ( ! search || ! input || ! status || ! sections.length ) {
			return;
		}

		const haystacks = sections.map( function ( section ) {
			return normalise( section.textContent || '' );
		} );
		let timer;

		function run() {
			const query = normalise( input.value.trim() );
			let visible = 0;

			sections.forEach( function ( section, index ) {
				const match = ! query || haystacks[ index ].indexOf( query ) !== -1;
				section.hidden = ! match;
				if ( match ) {
					visible++;
				}
			} );

			tocLinks.forEach( function ( item ) {
				const href = item.tagName === 'A' ? item.getAttribute( 'href' ) : item.querySelector( 'a' )?.getAttribute( 'href' );
				const target = href ? document.getElementById( href.slice( 1 ) ) : null;
				item.hidden = Boolean( target && target.hidden );
			} );

			if ( empty ) {
				empty.hidden = ! query || visible > 0;
			}

			if ( ! query ) {
				status.textContent = '';
			} else if ( visible === 0 ) {
				status.textContent = search.dataset.resultEmpty;
			} else if ( visible === 1 ) {
				status.textContent = search.dataset.resultOne;
			} else {
				status.textContent = search.dataset.resultMany.replace( '%s', String( visible ) );
			}
		}

		input.addEventListener( 'input', function () {
			window.clearTimeout( timer );
			timer = window.setTimeout( run, 120 );
		} );
	}

	function normalise( value ) {
		return value.toLowerCase().replace( /[‘’]/g, "'" );
	}

	/* Scroll-spy gọi vào listbox nếu có (null-safe khi markup cũ). */
	function syncTocListbox( id ) {
		if ( typeof window.dgSyncPrivacyToc === 'function' ) {
			window.dgSyncPrivacyToc( id );
		}
	}
} )();
