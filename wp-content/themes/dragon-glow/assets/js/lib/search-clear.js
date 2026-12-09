/**
 * Dragon Glow — Shared search field clear button
 *
 * Một control, ba nơi dùng: ô tìm kiếm của FAQ, Help Center, Privacy Policy.
 * Trước đây mỗi trang tự viết handler riêng (và Help Center + Privacy còn
 * không có nút xoá nào), nên cách ly thường hay lệch: không cập nhật lại
 * trạng thái ẩn/hiện, không trả focus về input, không phát lại sự kiện để
 * bộ lọc chạy lại.
 *
 * Cách hoạt động — không cần mỗi trang sửa gì thêm:
 *  - Tìm mọi `[data-dg-search-clear]`, đọc input đi kèm qua
 *    `data-dg-search-input` (helper `dg_render_search_clear_button()` render).
 *  - Ẩn/hiện nút theo giá trị input, ở cả `input` lẫn `change`.
 *  - Bấm nút → xoá giá trị, trả focus, phát `input` + `change` để search
 *    debounce sẵn có của trang tự chạy lại. Không gọi thẳng hàm lọc của trang
 *    nào, nên module này không phụ thuộc implementation từng trang.
 *  - Enter trong ô khi đang có query cũng xoá? Không — Enter để trình duyệt
 *    xử lý như cũ; chỉ có nút mới xoá.
 *
 * Chạy được cả khi Motion CDN hỏng: đây là classic script, không import gì.
 * Idempotent: gọi lại `init()` nhiều lần không gắn listener trùng.
 *
 * @package Dragon_Glow
 */

(function () {
	'use strict';

	if (window.DGSearchClear && window.DGSearchClear.initialised) {
		return;
	}

	const SELECTOR = '[data-dg-search-clear]';
	const bound = new WeakMap();

	function inputFor(button) {
		const id = button.getAttribute('data-dg-search-input');
		if (!id) {
			return null;
		}
		const el = document.getElementById(id);
		return el instanceof HTMLInputElement ? el : null;
	}

	function sync(button, input) {
		// `hidden` (không phải class) để screen reader bỏ qua nút khi rỗng —
		// và CSS đã có `.dg-search-clear[hidden] { display: none }` để thắng
		// `display: inline-flex` của nút.
		button.hidden = input.value.length === 0;
	}

	function bind(button) {
		if (bound.has(button)) {
			return;
		}
		const input = inputFor(button);
		if (!input) {
			return;
		}

		bound.set(button, input);
		sync(button, input);

		input.addEventListener('input', function () {
			sync(button, input);
		});
		input.addEventListener('change', function () {
			sync(button, input);
		});

		button.addEventListener('click', function () {
			if (input.value === '') {
				input.focus();
				return;
			}
			input.value = '';
			input.focus();
			// Báo cho bộ lọc của trang chạy lại qua chính event mà nó đang nghe.
			input.dispatchEvent(new Event('input', { bubbles: true }));
			input.dispatchEvent(new Event('change', { bubbles: true }));
			sync(button, input);
		});
	}

	function init(scope) {
		const container = scope || document;
		Array.prototype.forEach.call(container.querySelectorAll(SELECTOR), bind);
	}

	window.DGSearchClear = {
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
