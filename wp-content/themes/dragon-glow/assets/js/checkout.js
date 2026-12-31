/**
 * Dragon Glow — Checkout Page JS
 *
 * Adds UX niceties to the WooCommerce checkout form:
 *   - Visual validation feedback on required fields
 *   - Open Terms & Conditions link in a new tab
 *   - Toggle "Create account" extra fields
 *   - Highlight the selected payment method
 *   - Re-bind all of the above after each WC `updated_checkout` AJAX refresh
 *
 * The checkout form is rendered by WooCommerce itself (via the
 * `dg_checkout_page_content` filter); this file only attaches behaviour
 * to its standard markup.
 *
 * @package Dragon_Glow
 */

(function () {
    'use strict';

    // ── Visual validation on blur / input ───────────────────────────────
    function bindValidation() {
        var inputs = document.querySelectorAll(
            '.woocommerce-checkout input[required], .woocommerce-checkout select[required]'
        );
        inputs.forEach(function (input) {
            input.addEventListener('invalid', function () {
                this.classList.add('invalid');
            });
            input.addEventListener('input', function () {
                if (this.checkValidity()) {
                    this.classList.remove('invalid');
                    this.classList.add('valid');
                } else {
                    this.classList.remove('valid');
                }
            });
        });
    }

    // ── Terms and Conditions ─────────────────────────────────────────────
    function bindTerms() {
        var termsLink = document.querySelector('a.woocommerce-terms-and-conditions-link');
        if (termsLink) {
            termsLink.setAttribute('target', '_blank');
        }
        var termsCb = document.querySelector('input[name="terms"]');
        if (termsCb) {
            termsCb.addEventListener('invalid', function (e) {
                e.preventDefault();
            });
        }
    }

    // ── Create Account toggle ────────────────────────────────────────────
    function bindCreateAccount() {
        var cb     = document.querySelector('input#createaccount');
        var fields = document.querySelector('.create-account');
        if (cb && fields) {
            cb.addEventListener('change', function () {
                fields.style.display = this.checked ? 'block' : 'none';
            });
        }
    }

    // ── Payment method selection visual feedback ────────────────────────
    function bindPaymentSelection() {
        document.querySelectorAll('input[name="payment_method"]').forEach(function (input) {
            input.addEventListener('change', function () {
                document.querySelectorAll('.payment_method').forEach(function (pm) {
                    pm.classList.remove('selected-payment');
                });
                if (this.checked) {
                    this.closest('.payment_method').classList.add('selected-payment');
                }
            });
        });
    }

    // ── Customize Select2 placeholders for Country/State fields ─────────
    function customizeSelect2Placeholders() {
        if (typeof jQuery === 'undefined') {
            return;
        }
        
        // Wait for WooCommerce to initialize Select2
        setTimeout(function () {
            // Country/Region field
            var countryField = jQuery('#billing_country');
            if (countryField.length && countryField.data('select2')) {
                countryField.data('select2').$dropdown.find('.select2-search__field').attr('placeholder', 'Search countries...');
            }
            
            // State/Province field
            var stateField = jQuery('#billing_state');
            if (stateField.length && stateField.data('select2')) {
                stateField.data('select2').$dropdown.find('.select2-search__field').attr('placeholder', 'Search states...');
            }
            
            // Shipping fields (if "Ship to different address" is enabled)
            var shippingCountryField = jQuery('#shipping_country');
            if (shippingCountryField.length && shippingCountryField.data('select2')) {
                shippingCountryField.data('select2').$dropdown.find('.select2-search__field').attr('placeholder', 'Search countries...');
            }
            
            var shippingStateField = jQuery('#shipping_state');
            if (shippingStateField.length && shippingStateField.data('select2')) {
                shippingStateField.data('select2').$dropdown.find('.select2-search__field').attr('placeholder', 'Search states...');
            }
        }, 100);
    }

    // ── Restrict ZIP/Phone fields to numeric input only ──────────────────
    function bindNumericOnly() {
        var numericFields = document.querySelectorAll(
            '#billing_postcode, #billing_phone, #shipping_postcode, #shipping_phone'
        );

        numericFields.forEach(function (field) {
            if (!field) return;

            // Strip non-digits on paste
            field.addEventListener('paste', function (e) {
                var pasted = (e.clipboardData || window.clipboardData).getData('text');
                var digitsOnly = pasted.replace(/\D/g, '');
                e.preventDefault();
                var start = this.selectionStart;
                var end = this.selectionEnd;
                var currentValue = this.value;
                var newValue = currentValue.substring(0, start) + digitsOnly + currentValue.substring(end);
                // Limit to reasonable length (20 chars for phone, 10 for postcode)
                var maxLen = this.id.indexOf('phone') !== -1 ? 20 : 10;
                this.value = newValue.substring(0, maxLen);
                this.setSelectionRange(start + digitsOnly.length, start + digitsOnly.length);
                // Trigger input event for WC validation
                this.dispatchEvent(new Event('input', { bubbles: true }));
            });

            // Block non-digit keys
            field.addEventListener('keydown', function (e) {
                // Allow: backspace, delete, tab, escape, enter, arrow keys
                if (
                    e.key === 'Backspace' || e.key === 'Delete' ||
                    e.key === 'Tab' || e.key === 'Escape' ||
                    e.key === 'Enter' ||
                    (e.key >= 37 && e.key <= 40) // Arrow keys
                ) {
                    return;
                }
                // Allow Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+X
                if ((e.ctrlKey || e.metaKey) && /^[acvx]$/i.test(e.key)) {
                    return;
                }
                // Block if not a digit
                if (!/^\d$/.test(e.key)) {
                    e.preventDefault();
                }
            });

            // Strip non-digits on input (defensive)
            field.addEventListener('input', function () {
                var digitsOnly = this.value.replace(/\D/g, '');
                if (this.value !== digitsOnly) {
                    this.value = digitsOnly;
                    this.dispatchEvent(new Event('input', { bubbles: true }));
                }
            });
        });
    }

    // Follow WooCommerce's accepted submission, including payment gateway validation.
    function bindPlaceOrderLoading() {
        var form = document.querySelector('form.checkout');
        if (!form) return;

        var originals = new WeakMap();
        var active = false;

        function render() {
            var button = form.querySelector('#place_order.dg-place-order');
            if (!button) return;

            if (active) {
                if (button.hasAttribute('data-dg-order-loading')) return;
                originals.set(button, button.innerHTML);
                var icon = document.createElement('span');
                icon.className = 'material-symbols-outlined dg-place-order__spinner';
                icon.setAttribute('aria-hidden', 'true');
                icon.textContent = 'progress_activity';
                var strings = (window.dgCheckoutSelection && window.dgCheckoutSelection.i18n) || {};
                button.replaceChildren(icon, document.createTextNode(' ' + (strings.processing || 'Processing…')));
                button.setAttribute('data-dg-order-loading', '');
                button.setAttribute('aria-busy', 'true');
                button.setAttribute('aria-disabled', 'true');
                // Keep name/value available to WooCommerce and gateway serialization.
            } else if (button.hasAttribute('data-dg-order-loading')) {
                button.innerHTML = originals.get(button);
                originals.delete(button);
                button.removeAttribute('data-dg-order-loading');
                button.removeAttribute('aria-busy');
                button.removeAttribute('aria-disabled');
            }
        }

        var observer = new MutationObserver(function () {
            active = form.classList.contains('processing');
            render();
        });
        observer.observe(form, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });

        if (typeof jQuery !== 'undefined') {
            jQuery(document.body).on('checkout_error', function () {
                active = false;
                render();
            });
        }
        window.addEventListener('pageshow', function (event) {
            if (!event.persisted) return;
            form.classList.remove('processing');
            active = false;
            render();
        });
        active = form.classList.contains('processing');
        render();
    }

    // Totals use committed billing details, never the address currently being edited.
    var savedBilling = new URLSearchParams();

    /** Persist billing details independently of order submission. */
    function bindBillingSave() {
        var button = document.querySelector('[data-dg-save-billing]');
        if (!button) return;
        var summary = document.querySelector('.dg-checkout-summary');
        var refreshing = false;
        var originalLabel = '';
        function finishSaving() {
            refreshing = false;
            if (summary) {
                summary.classList.remove('is-saving-billing');
                summary.removeAttribute('aria-busy');
            }
            button.disabled = false;
            button.removeAttribute('aria-busy');
            if (originalLabel) button.querySelector('[data-dg-save-label]').textContent = originalLabel;
        }
        if (typeof jQuery !== 'undefined') {
            jQuery(document.body).on('updated_checkout.dgBillingSave checkout_error.dgBillingSave', function () {
                if (refreshing) finishSaving();
            });
            jQuery(document).on('ajaxError.dgBillingSave', function (event, xhr, settings) {
                if (refreshing && /[?&]wc-ajax=update_order_review(?:&|$)/.test(settings.url)) finishSaving();
            });
        }
        button.addEventListener('click', async function () {
            if (button.disabled) return;
            var section = button.closest('.woocommerce-billing-fields');
            var label = button.querySelector('[data-dg-save-label]');
            originalLabel = label.textContent;
            var config = window.dgCheckoutSelection || {};
            var strings = config.i18n || {};
            var fields = section.querySelectorAll('[name^="billing_"]');
            var data = new FormData();
            for (var field of fields) {
                var required = field.closest('.validate-required');
                if (field.type !== 'hidden' && ((required && !field.value.trim()) || !field.checkValidity())) {
                    var focus = field.classList.contains('select2-hidden-accessible')
                        ? field.parentElement.querySelector('.select2-selection') : field;
                    if (focus) focus.focus();
                    if (typeof jQuery !== 'undefined') jQuery(field).trigger('validate');
                    field.reportValidity();
                    return;
                }
                data.append(field.name, field.value);
            }
            data.append('action', 'dg_save_checkout_billing');
            data.append('nonce', config.saveNonce || '');
            if (summary) {
                summary.classList.add('is-saving-billing');
                summary.setAttribute('aria-busy', 'true');
            }
            button.disabled = true;
            button.setAttribute('aria-busy', 'true');
            label.textContent = strings.saving || 'Saving…';
            try {
                var response = await fetch(config.saveUrl, { method: 'POST', body: data, credentials: 'same-origin' });
                var result = await response.json();
                if (!response.ok || !result.success) throw new Error(result.data && result.data.message || strings.network);
                // Commit the submitted snapshot, even if fields changed during the request.
                savedBilling = new URLSearchParams();
                data.forEach(function (value, key) {
                    if (key.indexOf('billing_') === 0) savedBilling.set(key, value);
                });
                window.DGToast.show({ tone: 'success', text: result.data.message }).classList.add('dg-toast--billing');
                if (typeof jQuery !== 'undefined') {
                    refreshing = true;
                    jQuery(document.body).trigger('update_checkout');
                }
            } catch (error) {
                window.DGToast.show({ tone: 'error', text: error.message || strings.network || 'Unable to save. Please try again.' }).classList.add('dg-toast--billing');
            } finally {
                if (!refreshing) finishSaving();
            }
        });
    }

    /** Keep WooCommerce totals on the last saved address until Save succeeds. */
    function bindAddressTotals() {
        if (typeof jQuery === 'undefined' || !document.querySelector('[data-dg-save-billing]')) return;
        document.querySelectorAll('form.checkout [name^="billing_"]').forEach(function (field) {
            savedBilling.set(field.name, field.value);
        });
        // Use the public AJAX prefilter rather than removing WC's private handlers.
        // Country/state UI and validation still work; only totals receive committed values.
        jQuery.ajaxPrefilter(function (options) {
            if (!/[?&]wc-ajax=update_order_review(?:&|$)/.test(options.url)) return;
            var params = new URLSearchParams(options.data);
            var postData = new URLSearchParams(params.get('post_data') || '');
            savedBilling.forEach(function (value, key) { postData.set(key, value); });
            params.set('post_data', postData.toString());
            var differentShipping = document.querySelector('#ship-to-different-address input');
            ['country', 'state', 'postcode', 'city', 'address_1', 'address_2'].forEach(function (key) {
                var value = savedBilling.get('billing_' + key) || '';
                var requestKey = key === 'address_1' ? 'address' : key;
                params.set(requestKey, value);
                if (!differentShipping || !differentShipping.checked) params.set('s_' + requestKey, value);
            });
            options.data = params.toString();
        });
    }

    // WC replaces the review fragment on address, shipping and coupon changes.
    function bindCheckoutCoupon() {
        var form = document.querySelector('form.checkout');
        var params = window.wc_checkout_params;
        if (!form || !params || !form.querySelector('#dg-coupon-code')) return;
        var draft = '';
        var pending = false;
        var removing = null;
        var refreshTimer;
        var message = '';
        var strings = window.dgCheckoutSelection.i18n;

        // Match by code, not node identity: shipping updates can replace the row.
        function couponRow(code) {
            var links = form.querySelectorAll('.dg-review__totals .woocommerce-remove-coupon');
            var link = Array.from(links).find(function (item) { return item.dataset.coupon === code; });
            return link && link.closest('.dg-review__shipping');
        }
        var events = jQuery(document.body);

        function render() {
            var input = form.querySelector('#dg-coupon-code');
            if (!input) return;
            if (input.value !== draft) input.value = draft;
            input.readOnly = pending;
            form.querySelector('.dg-promo-apply-btn').disabled = pending;
            form.querySelector('#dg-coupon-notice').textContent = message;
            var row = removing && couponRow(removing);
            if (row) row.hidden = true;
        }

        function finishRemoval(error) {
            clearTimeout(refreshTimer);
            refreshTimer = null;
            var row = couponRow(removing);
            if (row) row.hidden = false;
            removing = null;
            pending = false;
            message = error || '';
            render();
        }

        // Delegate on the form before WC's body handler, including its Space-key click.
        jQuery(form).on('click', '.dg-review__totals .woocommerce-remove-coupon', async function (event) {
            var code = this.dataset.coupon;
            if (!code || !params.remove_coupon_nonce || !couponRow(code)) return;
            event.preventDefault();
            event.stopPropagation();
            if (pending) return;

            pending = true;
            removing = code;
            message = '';
            render();
            form.querySelector('#dg-coupon-code').focus({ preventScroll: true });
            var controller = new AbortController();
            var timeout = setTimeout(function () { controller.abort(); }, 20000);
            try {
                var response = await fetch(params.wc_ajax_url.replace('%%endpoint%%', 'remove_coupon'), {
                    method: 'POST',
                    signal: controller.signal,
                    body: new URLSearchParams({ security: params.remove_coupon_nonce, coupon: code })
                });
                if (!response.ok) throw new Error();
                var doc = new DOMParser().parseFromString(await response.text(), 'text/html');
                var error = doc.querySelector('.woocommerce-error, .is-error');
                if (error) return finishRemoval(error.textContent.trim() || strings.network);
                if (!doc.querySelector('.woocommerce-message, .is-success')) throw new Error();
            } catch (error) {
                finishRemoval(strings.network);
                return;
            } finally {
                clearTimeout(timeout);
            }

            // Only the refreshed review can confirm taxes, shipping and the new total.
            // If WC never returns a review, reconcile the confirmed change from the server.
            refreshTimer = setTimeout(function () { window.location.reload(); }, 30000);
            events.trigger('removed_coupon_in_checkout', [code]);
            events.trigger('update_checkout', { update_shipping_method: false });
        });

        async function applyCoupon() {
            if (pending) return;
            var code = draft.trim();
            pending = true;
            message = '';
            render();
            try {
                var response = await fetch(params.wc_ajax_url.replace('%%endpoint%%', 'apply_coupon'), {
                    method: 'POST',
                    body: new URLSearchParams({
                        security: params.apply_coupon_nonce,
                        coupon_code: code,
                        billing_email: form.elements.billing_email?.value || ''
                    })
                });
                if (!response.ok) throw new Error();
                var html = await response.text();
                var doc = new DOMParser().parseFromString(html, 'text/html');
                var error = doc.querySelector('.woocommerce-error, .is-error');
                var notice = error || doc.querySelector('.woocommerce-message, .is-success');
                if (!notice) throw new Error();
                if (error) {
                    message = error.textContent.trim();
                    events.trigger('errored_coupon_in_checkout', [code, html]);
                } else {
                    draft = '';
                    events.trigger('applied_coupon_in_checkout', [code]);
                    events.trigger('update_checkout', { update_shipping_method: false });
                    window.DGToast.show({ tone: 'success', text: notice.textContent.trim() });
                }
            } catch (error) {
                message = window.dgCheckoutSelection.i18n.network;
            } finally {
                pending = false;
                render();
            }
        }

        // Do not submit an order while WC is still validating the discount.
        form.addEventListener('submit', function (event) {
            if (!pending) return;
            event.preventDefault();
            event.stopImmediatePropagation();
        }, true);
        events.on('updated_checkout', function (event, data) {
            if (refreshTimer && data?.fragments?.['.woocommerce-checkout-review-order-table'] && !couponRow(removing)) {
                finishRemoval();
                return;
            }
            render();
        });
        jQuery(form).on('checkout_place_order', function () {
            if (pending) return false;
        });
        form.addEventListener('input', function (event) {
            if (event.target.id !== 'dg-coupon-code') return;
            draft = event.target.value;
            message = '';
            render();
        });
        form.addEventListener('keydown', function (event) {
            if (event.target.id !== 'dg-coupon-code' || event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            applyCoupon();
        });
        form.addEventListener('click', function (event) {
            if (event.target.closest('.dg-promo-apply-btn')) applyCoupon();
        });
    }

    // ── Re-bind after each WooCommerce AJAX refresh ──────────────────────
    function bindWooCommerceEvents() {
        if (typeof jQuery === 'undefined') {
            return;
        }
        jQuery(document.body).on('updated_checkout', function () {
            bindValidation();
            bindPaymentSelection();
            customizeSelect2Placeholders();
            bindNumericOnly();
        });
    }

    document.addEventListener('DOMContentLoaded', function () {
        bindValidation();
        bindTerms();
        bindCreateAccount();
        bindPaymentSelection();
        bindWooCommerceEvents();
        bindCheckoutCoupon();
        bindAddressTotals();
        bindBillingSave();
        customizeSelect2Placeholders();
        bindNumericOnly();
        bindCheckoutSelectionBar();
        bindPlaceOrderLoading();
    });

    /* ── "Show all items" affordance on the Order Summary ──────────────
       Mirrors the cart page's "Clear selection" button: POSTs to
       `dg_ajax_clear_cart_selection`, then reloads so the server-side
       filters (inc/woocommerce/cart-selection.php) re-render every line
       item in the review table. */

    function bindCheckoutSelectionBar() {
        var btn = document.querySelector('[data-dg-checkout-show-all]');
        if (!btn) return;

        btn.addEventListener('click', function (e) {
            e.preventDefault();
            if (btn.disabled) return;
            if (!window.dgAjax || !window.dgAjax.url) {
                window.location.reload();
                return;
            }

            btn.disabled = true;
            var fd = new FormData();
            fd.append('action', 'dg_ajax_clear_cart_selection');
            fd.append('nonce',  window.dgAjax.nonce || '');

            fetch(window.dgAjax.url, { method: 'POST', body: fd, credentials: 'same-origin' })
                .then(function (r) { return r.json(); })
                .then(function (data) {
                    // Simpler than trying to surgically re-render: full reload
                    // re-pulls the cart contents without flags so every line item
                    // reappears in the Order Summary. The body class also updates
                    // so the helper bar hides itself cleanly.
                    window.location.reload();
                })
                .catch(function () {
                    btn.disabled = false;
                    var i18n = (window.dgCheckoutSelection && window.dgCheckoutSelection.i18n) || {};
                    // WC fragments flash a notice — fall back to a minimal inline toast.
                    showInlineNotice((i18n.network || 'Network error. Please try again.'), 'error');
                });
        });
    }

    /**
     * Minimal inline notice on the Order Summary when the Show-all
     * helper fails. Keeps the handler self-contained without pulling
     * in the global toast layer (which is account-scoped).
     *
     * @param {string} message
     * @param {string} type
     */
    function showInlineNotice(message, type) {
        var bar = document.querySelector('[data-dg-checkout-selection-bar]');
        if (!bar) return;
        var notice = document.createElement('p');
        notice.className = 'dg-review-summary__selection-notice dg-review-summary__selection-notice--' + (type || 'info');
        notice.textContent = message;
        bar.appendChild(notice);
        setTimeout(function () { notice.remove(); }, 3500);
    }
})();