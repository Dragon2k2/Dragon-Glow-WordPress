/**
 * Dragon Glow — Shared document filter (live search over page sections)
 *
 * Một bộ lọc cho mọi trang dạng tài liệu: Terms of Service, Cookie Policy,
 * Privacy Policy, Accessibility Statement. Trước đây chỉ Privacy Policy có
 * bộ lọc, viết inline trong ES module của trang; ba trang còn lại không có gì.
 *
 * Hợp đồng markup — trang không cần viết JS:
 *  - Wrapper của thanh tìm kiếm mang `data-dg-doc-search` và 3 id con:
 *      data-input   → id của <input>            (helper dg_render_search_field)
 *      data-status  → id của live region        (helper dg_render_search_field)
 *      data-empty   → id của card empty state   (helper dg_render_search_empty)
 *    cùng 3 chuỗi kết quả: data-result-one / data-result-many (%s) / data-result-empty.
 *  - Mỗi khối nội dung muốn lọc mang `data-dg-filter-item`.
 *  - Mỗi mục lục (sidebar + dropdown mobile + noscript) muốn ẩn theo mang
 *    `data-dg-filter-toc` và là <a href="#id"> hoặc chứa một <a href="#id">.
 *  - Container của một mục lục mang `data-dg-filter-toc-group`: khi mọi entry
 *    bên trong nó bị ẩn (filter ra 0 kết quả), container cũng ẩn. Không có
 *    bước này thì nhãn "Table of Contents" và đường kẻ của sidebar ở lại một
 *    mình trên trang — đúng lỗi đo được ở 390/768/1280px.
 *
 * Phạm vi: `[data-dg-doc-scope]` gần nhất bao wrapper, mặc định `document`.
 * Nhờ vậy hai danh sách lọc độc lập trên cùng một trang không đụng nhau.
 *
 * Classic script (không import Motion): bộ lọc vẫn chạy khi CDN ES module bị
 * chặn, đúng pattern của assets/js/lib/search-clear.js.
 *
 * @package Dragon_Glow
 */

(function () {
	'use strict';

	if (window.DGDocFilter && window.DGDocFilter.initialised) {
		return;
	}

	const DEBOUNCE = 120;
	const bound = new WeakMap();

	function normalise(value) {
		// Curly quotes are normalised so a pasted "don’t" matches a typed "don't".
		return String(value).toLowerCase().replace(/[\u2018\u2019]/g, "'");
	}

	function resolve(config, key) {
		const id = config.getAttribute('data-' + key);
		return id ? document.getElementById(id) : null;
	}

	function bind(config) {
		if (bound.has(config)) {
			return;
		}

		const input = resolve(config, 'input');
		const status = resolve(config, 'status');
		const empty = resolve(config, 'empty');
		const scope = config.closest('[data-dg-doc-scope]') || document;
		const items = Array.prototype.slice.call(scope.querySelectorAll('[data-dg-filter-item]'));

		// Without an input there is nothing to drive; without items there is
		// nothing to filter. Bail before touching the DOM.
		if (!input || !items.length) {
			return;
		}

		bound.set(config, true);

		const tocEntries = Array.prototype.slice.call(scope.querySelectorAll('[data-dg-filter-toc]'));
		const tocGroups = Array.prototype.slice.call(scope.querySelectorAll('[data-dg-filter-toc-group]'));
		const haystacks = items.map(function (item) {
			return normalise(item.textContent || '');
		});
		let timer;

		function targetHref(entry) {
			if (entry.tagName === 'A') {
				return entry.getAttribute('href');
			}
			const link = entry.querySelector('a[href^="#"]');
			return link ? link.getAttribute('href') : null;
		}

		function run() {
			const query = normalise(input.value.trim());
			let visible = 0;

			items.forEach(function (item, index) {
				const match = !query || haystacks[index].indexOf(query) !== -1;
				item.hidden = !match;
				if (match) {
					visible++;
				}
			});

			// A table-of-contents entry pointing at a hidden section would scroll
			// the reader into nothing, so it goes away with its target.
			tocEntries.forEach(function (entry) {
				const href = targetHref(entry);
				if (!href) {
					return;
				}
				const target = document.getElementById(href.slice(1));
				entry.hidden = Boolean(query && target && target.hidden);
			});

			// With every entry hidden the sidebar is an empty frame: its heading
			// stays, its border stays, and the reader sees a stray "Table of
			// Contents" next to the empty-state card. The group goes together,
			// but only while a query is active — an unqueried page keeps every
			// TOC even if a section is hidden for another reason.
			tocGroups.forEach(function (group) {
				if (!query) {
					group.hidden = false;
					return;
				}
				const entries = group.querySelectorAll('[data-dg-filter-toc]');
				group.hidden = entries.length > 0 && Array.prototype.every.call(entries, function (entry) {
					return entry.hidden;
				});
			});

			if (empty) {
				// Shared contract (assets/js/lib/search-empty.js). Without it the
				// card stays hidden — the markup ships `hidden`, so a blocked lib
				// degrades to "no card" rather than "card always on".
				if (window.DGSearchEmpty) {
					window.DGSearchEmpty.toggle(empty, { hasQuery: Boolean(query), visible: visible });
				}
			}

			// Layout signal for the desktop grid: with no matching section the
			// sidebar column is gone, so the remaining column must span both
			// tracks. CSS reads the attribute; the script owns the state.
			if (scope.nodeType === 1) {
				scope.setAttribute('data-dg-filter-empty', String(Boolean(query) && visible === 0));
			}

			if (!status) {
				return;
			}

			const one = config.getAttribute('data-result-one') || '';
			const many = config.getAttribute('data-result-many') || '';
			const none = config.getAttribute('data-result-empty') || '';

			if (!query) {
				status.textContent = '';
			} else if (visible === 0) {
				status.textContent = none;
			} else if (visible === 1) {
				status.textContent = one;
			} else {
				status.textContent = many.replace('%s', String(visible));
			}
		}

		input.addEventListener('input', function () {
			window.clearTimeout(timer);
			timer = window.setTimeout(run, DEBOUNCE);
		});

		// The shared clear button (assets/js/lib/search-clear.js) empties the
		// field and re-fires input/change, so the debounced run() above resets
		// the list — no separate reset path to keep in sync here.
	}

	function init(scope) {
		const container = scope || document;
		Array.prototype.forEach.call(
			container.querySelectorAll('[data-dg-doc-search]'),
			bind
		);
	}

	window.DGDocFilter = {
		initialised: true,
		init: init,
	};

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', function () {
			init();
		});
	} else {
		init();
	}
})();
