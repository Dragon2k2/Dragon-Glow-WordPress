/**
 * Header account disclosure: hover, touch and keyboard navigation.
 *
 * @package Dragon_Glow
 */
'use strict';

(function () {
    document.addEventListener('DOMContentLoaded', () => {
        const root = document.querySelector('[data-dg-nav-account]');
        if (!root) return;

        const trigger = root.querySelector('summary');
        const links = Array.from(root.querySelectorAll('.dg-nav-account__item'));
        const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
        const desktop = window.matchMedia('(min-width: 1024px)');

        trigger.addEventListener('click', event => {
            // A mouse hover has already opened the disclosure before clicking.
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
        root.addEventListener('keydown', event => {
            if (event.key === 'Escape' && root.open) {
                event.preventDefault();
                event.stopPropagation();
                root.open = false;
                trigger.focus();
            }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                root.open = true;
                const direction = event.key === 'ArrowDown' ? 1 : -1;
                const index = links.indexOf(document.activeElement);
                const next = index < 0 ? (direction > 0 ? 0 : links.length - 1)
                    : (index + direction + links.length) % links.length;
                links[next].focus();
            }
        });
        document.addEventListener('pointerdown', event => {
            if (!root.contains(event.target)) root.open = false;
        });
        desktop.addEventListener('change', () => { root.open = false; });
    });
})();
