/**
 * Dragon Glow — Main JS
 * Core UI: scroll reveal, parallax hero, blob parallax, carousel, mobile menu,
 * mobile filter toggle, accordion.
 *
 * Cart feedback (quick-add, cart count) lives in lib/cart-feedback.js.
 * Newsletter forms live in lib/newsletter.js.
 *
 * @package Dragon_Glow
 */

(function () {
    'use strict';

    // Capture before quick-add and wishlist handlers update the UI optimistically.
    if (window.dgAjax && window.dgAjax.shopLoginUrl) {
        const actions = [
            '.single_add_to_cart_button', '.dg-quick-add', '.wc-add-to-cart-btn',
            '.ajax_add_to_cart', '[data-add-to-bag]', '[data-buy-now]',
            '.dg-wishlist-toggle', '.dg-gift-submit'
        ].join(',');

        function requireSignIn(event) {
            event.preventDefault();
            event.stopImmediatePropagation();
            const back = new URL(window.location.href);
            // Returning from login must never replay a cart action.
            ['add-to-cart', 'remove_item', 'undo_item', 'dg_buy_now', 'wc-ajax', '_wpnonce'].forEach(function (key) {
                back.searchParams.delete(key);
            });
            const login = new URL(window.dgAjax.shopLoginUrl, window.location.href);
            login.searchParams.set('redirect_to', back.href);
            window.location.assign(login.href);
        }

        document.addEventListener('click', function (event) {
            if (event.target.closest(actions)) requireSignIn(event);
        }, true);
        document.addEventListener('submit', function (event) {
            if (event.target.matches('form.cart, form.dg-gift-config')) requireSignIn(event);
        }, true);
    }

    // ── Scroll Reveal ──────────────────────────────────────────
    function revealOnScroll() {
        const reveals = document.querySelectorAll('.reveal');
        reveals.forEach(function (el) {
            const top = el.getBoundingClientRect().top;
            if (top < window.innerHeight - 100) {
                el.classList.add('active');
            }
        });
    }

    window.addEventListener('scroll', revealOnScroll, { passive: true });
    window.addEventListener('load', revealOnScroll);

    // ── Hero Parallax ──────────────────────────────────────────
    let ticking = false;
    window.addEventListener('scroll', function () {
        if (!ticking) {
            window.requestAnimationFrame(function () {
                document.documentElement.style.setProperty('--scroll-y', window.scrollY * 0.3 + 'px');
                ticking = false;
            });
            ticking = true;
        }
    }, { passive: true });

    // ── Blob Parallax on Mouse ──────────────────────────────────
    document.addEventListener('mousemove', function (e) {
        const x = e.clientX / window.innerWidth;
        const y = e.clientY / window.innerHeight;
        const blobs = document.querySelectorAll('.ethereal-blob');
        blobs.forEach(function (blob, i) {
            const speed = (i + 1) * 18;
            blob.style.transform = 'translate(' + (x * speed) + 'px, ' + (y * speed) + 'px)';
        });
    });

    // ── Carousel (Best Sellers) ────────────────────────────────
    var carousel = document.getElementById('dg-carousel');
    var prevBtns = carousel ? document.querySelectorAll('[data-dg-carousel-nav="prev"]') : [];
    var nextBtns = carousel ? document.querySelectorAll('[data-dg-carousel-nav="next"]') : [];

    // Fallback: legacy single-button markup using IDs.
    if (carousel && ! prevBtns.length && ! nextBtns.length) {
        var legacyPrev = document.getElementById('dg-prev-btn');
        var legacyNext = document.getElementById('dg-next-btn');
        if (legacyPrev) { prevBtns = [legacyPrev]; }
        if (legacyNext) { nextBtns = [legacyNext]; }
    }

    if (carousel && prevBtns.length && nextBtns.length) {
        var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var step = function (dir) {
            var card = carousel.querySelector('article');
            var gap = parseFloat(getComputedStyle(carousel).columnGap) || 16;
            var amount = card ? card.getBoundingClientRect().width + gap : 320;
            carousel.scrollBy({ left: dir * amount, behavior: prefersReduced ? 'auto' : 'smooth' });
        };
        nextBtns.forEach(function (btn) {
            btn.addEventListener('click', function () { step(1); });
        });
        prevBtns.forEach(function (btn) {
            btn.addEventListener('click', function () { step(-1); });
        });
    }

    // ── Mobile Nav Toggle ──────────────────────────────────────
    // MOVED to mobile-menu.js (ES module with Motion animation)
    // Original toggle logic removed — now using Motion slide-in drawer

    // ── Filter Toggle (mobile) ────────────────────────────────
    var filterToggle = document.getElementById('dg-mobile-filter-toggle');
    var filterPanel = document.getElementById('dg-mobile-filter-panel');

    if (filterToggle && filterPanel) {
        filterToggle.addEventListener('click', function () {
            filterPanel.classList.remove('is-concealed');
            document.body.style.overflow = 'hidden';
        });

        var overlay = document.getElementById('dg-filter-overlay');
        var closeBtn = document.getElementById('dg-close-filter');

        if (overlay) {
            overlay.addEventListener('click', function () {
                filterPanel.classList.add('is-concealed');
                document.body.style.overflow = '';
            });
        }

        if (closeBtn) {
            closeBtn.addEventListener('click', function () {
                filterPanel.classList.add('is-concealed');
                document.body.style.overflow = '';
            });
        }
    }

    // ── Accordion (FAQ) ────────────────────────────────────────
    document.querySelectorAll('.dg-accordion-item').forEach(function (item) {
        var trigger = item.querySelector('.dg-accordion-trigger');
        if (trigger) {
            trigger.addEventListener('click', function () {
                var isOpen = item.classList.contains('active');
                // Close all
                document.querySelectorAll('.dg-accordion-item').forEach(function (i) {
                    i.classList.remove('active');
                });
                // Open clicked (if was closed)
                if (!isOpen) {
                    item.classList.add('active');
                }
            });
        }
    });

    // Open first accordion by default on contact page
    var firstAccordion = document.querySelector('.dg-accordion-item');
    if (firstAccordion && !firstAccordion.classList.contains('active')) {
        // Only auto-open on contact page
        if (window.location.pathname.indexOf('contact') > -1) {
            firstAccordion.classList.add('active');
        }
    }

})();