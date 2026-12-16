'use strict';

(function () {
    document.addEventListener('DOMContentLoaded', () => {
        const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
        const roots = [...document.querySelectorAll('[data-dg-language]')];

        // Cached HTML still ships the glyph only on the option the server
        // considered current, so a visitor served from that cache would see
        // the fill move without its tick. Normalise once: every option carries
        // the span, and CSS reveals it through `[aria-current]`.
        roots.forEach(root => root.querySelectorAll('.dg-language__option').forEach(option => {
            if (option.querySelector('.dg-language__check')) return;
            const check = document.createElement('span');
            check.className = 'dg-language__check';
            check.setAttribute('aria-hidden', 'true');
            check.textContent = '✓';
            option.append(check);
        }));

        // Both switchers (header + drawer) are in the DOM at once. Pick by
        // hreflang so choosing a language in one paints the same language in
        // the other too, instead of only the copy that was tapped.
        const allSelectable = () => roots.flatMap(root => [...root.querySelectorAll('.dg-language__option')]);

        // Markup as the server rendered it, so a bfcache restore can put back
        // exactly what was loaded rather than a language never actually served.
        const rendered = new Map();
        roots.forEach(root => root.querySelectorAll('.dg-language__option').forEach(option => {
            rendered.set(option, option.getAttribute('aria-current'));
        }));

        // Paint the chosen language the instant it is picked instead of waiting
        // for the next page: navigation keeps the current document on screen
        // while the request is in flight, so without this the tap read as
        // ignored for the whole reload.
        const select = option => {
            if (!option) return;
            const code = option.getAttribute('hreflang');
            allSelectable().forEach(el => {
                if (el.getAttribute('hreflang') === code) el.setAttribute('aria-current', 'true');
                else el.removeAttribute('aria-current');
            });
        };

        const pickFrom = event => {
            const option = event.target.closest('.dg-language__option');
            // The current language needs no repaint, and repainting it would
            // drop the `[aria-current]` value the server chose.
            if (!option || option.getAttribute('aria-current') === 'true') return;
            select(option);
        };

        // pointerdown so the fill lands before the browser starts the request;
        // click still needed for keyboard activation, which has no pointerdown.
        document.addEventListener('pointerdown', event => {
            if (event.button === 0) pickFrom(event);
        }, true);
        document.addEventListener('click', pickFrom, true);

        // Back/forward from bfcache restores the DOM as it was left, which would
        // otherwise show a language that was never loaded.
        window.addEventListener('pageshow', event => {
            if (!event.persisted) return;
            rendered.forEach((value, option) => {
                if (value === null) option.removeAttribute('aria-current');
                else option.setAttribute('aria-current', value);
            });
        });

        roots.forEach(root => {
            const trigger = root.querySelector('summary');
            // Close this disclosure before Escape reaches an enclosing drawer.
            root.addEventListener('keydown', event => {
                if (event.key !== 'Escape' || !root.open) return;
                event.preventDefault();
                event.stopPropagation();
                root.open = false;
                trigger.focus();
            });
            trigger.addEventListener('click', event => {
                // Hover already opened the disclosure before a mouse click.
                if (hover.matches && event.detail > 0 && root.open) event.preventDefault();
            });
            root.addEventListener('pointerenter', event => {
                if (hover.matches && event.pointerType === 'mouse') root.open = true;
            });
            root.addEventListener('pointerleave', () => {
                if (hover.matches && !root.contains(document.activeElement)) root.open = false;
            });
            root.addEventListener('focusout', event => {
                if (!root.contains(event.relatedTarget) && !root.matches(':hover')) root.open = false;
            });
            document.addEventListener('keydown', event => {
                if (event.key === 'Escape' && root.open) {
                    event.preventDefault();
                    root.open = false;
                    trigger.focus();
                }
                if (event.key === 'ArrowDown' && event.target === trigger) {
                    event.preventDefault();
                    root.open = true;
                    root.querySelector('.dg-language__option').focus();
                }
            });
            document.addEventListener('pointerdown', event => {
                if (!root.contains(event.target)) root.open = false;
            });
        });
    });
})();
