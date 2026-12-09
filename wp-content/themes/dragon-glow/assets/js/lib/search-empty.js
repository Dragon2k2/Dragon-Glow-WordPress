/**
 * Dragon Glow — Shared search empty-state contract
 *
 * One rule decides whether the "no results" card is on screen, for every page
 * that filters a list with a search field: FAQ, Help Center, and the four legal
 * documents (Terms of Service, Cookie Policy, Privacy Policy, Accessibility
 * Statement).
 *
 * Why this exists: each page used to carry its own version of the rule, and
 * they had already drifted — FAQ showed the card on an empty query when the
 * page had nothing to list, while the legal filter required a query. A rule
 * that exists in six places is a rule that is wrong in at least one of them.
 *
 * Contract
 * --------
 *   DGSearchEmpty.toggle( card, { hasQuery, visible } )
 *
 * `card` is the element rendered by dg_render_search_empty()
 * (inc/helpers/ui-components.php). It carries `data-dg-search-empty` so it can
 * be found without relying on an id convention.
 *
 * The card is shown only when the reader has typed something and nothing
 * matched. An unqueried page never shows it, and a page with zero items never
 * shows it either — the card answers a search, it does not report an empty
 * page.
 *
 * Classic script, no ES module and no Motion import: the page filters that call
 * into it run even when the CDN imports fail. Callers must still own their own
 * fallback (see faq.js / help-center.js / doc-filter.js) so a blocked script
 * never leaves a page without its card.
 *
 * @package Dragon_Glow
 */

(function () {
	'use strict';

	function shouldShow(state) {
		return Boolean(state && state.hasQuery && state.visible === 0);
	}

	function toggle(card, state) {
		if (!card) {
			return false;
		}
		card.hidden = !shouldShow(state);
		return true;
	}

	function find(root) {
		const scope = root || document;
		return scope.querySelector('[data-dg-search-empty]');
	}

	window.DGSearchEmpty = {
		toggle: toggle,
		find: find,
		shouldShow: shouldShow,
	};
})();
