'use strict';

(function () {
    document.addEventListener('DOMContentLoaded', () => {
        const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
        document.querySelectorAll('[data-dg-language]').forEach(root => {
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
