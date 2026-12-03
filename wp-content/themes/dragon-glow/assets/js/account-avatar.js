/**
 * Dragon Glow — Account photo preview, crop and authenticated upload.
 *
 * @package Dragon_Glow
 */
(function () {
	'use strict';

	const config = window.dgAccountAvatar;
	const trigger = document.querySelector('[data-dg-avatar-trigger]');
	const camera = document.querySelector('[data-dg-avatar-camera]');
	const input = document.querySelector('[data-dg-avatar-input]');
	const status = document.getElementById('dg-avatar-status');
	const dialog = document.querySelector('[data-dg-avatar-editor]');
	if (!config || !trigger || !camera || !input || !status || !dialog) return;

	// Native dialog's top layer avoids transformed reveal ancestors clipping it.
	document.body.appendChild(dialog);
	const canvas = dialog.querySelector('[data-avatar-canvas]');
	const context = canvas.getContext('2d');
	const zoom = dialog.querySelector('[data-avatar-zoom]');
	const x = dialog.querySelector('[data-avatar-x]');
	const y = dialog.querySelector('[data-avatar-y]');
	const save = dialog.querySelector('[data-avatar-save]');
	const upload = dialog.querySelector('[data-avatar-upload]');
	// Keep the file input inside the modal so it remains interactive in its top layer.
	dialog.appendChild(input);
	const remove = dialog.querySelector('[data-avatar-remove]');
	let hasCustomPhoto = remove && !remove.disabled;
	const editorStatus = dialog.querySelector('[data-avatar-editor-status]');
	const icon = camera.querySelector('.dg-account-hero__avatar-edit');
	let busy = false;
	let opening = false;
	let photo = null;
	let hasDraftPhoto = false;
	let sourceUrl = null;
	let opener = null;
	let previousOverflow = '';
	let drag = null;
	let loadVersion = 0;
	let statusTimer = null;

	function announce(message, error, state) {
		window.clearTimeout(statusTimer);
		statusTimer = null;
		status.textContent = message;
		status.classList.toggle('is-error', !!error);
		status.dataset.state = error ? 'error' : state;
		editorStatus.textContent = message;
		if (!error && state === 'success') {
			// Clear content instead of hiding the live region so later updates remain announced.
			statusTimer = window.setTimeout(function () {
				status.textContent = '';
				delete status.dataset.state;
				statusTimer = null;
			}, 6000);
		}
	}

	function crop() {
		const side = Math.min(photo.naturalWidth, photo.naturalHeight) / Number(zoom.value);
		return {
			side: side,
			left: (photo.naturalWidth - side) * Number(x.value) / 100,
			top: (photo.naturalHeight - side) * Number(y.value) / 100,
		};
	}

	function render() {
		if (!photo || !context) return;
		const box = crop();
		context.clearRect(0, 0, canvas.width, canvas.height);
		context.drawImage(photo, box.left, box.top, box.side, box.side, 0, 0, canvas.width, canvas.height);
	}

	function closeEditor() {
		if (busy) return;
		dialog.close();
	}

	// Both ends must be on the backdrop; dragging out of the editor must not close it.
	let backdropPointer = false;
	function isOutsideDialog(event) {
		const bounds = dialog.getBoundingClientRect();
		return event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom);
	}
	dialog.addEventListener('pointerdown', function (event) {
		backdropPointer = event.isPrimary && event.button === 0 && isOutsideDialog(event);
	});
	dialog.addEventListener('pointercancel', function () { backdropPointer = false; });
	dialog.addEventListener('click', function (event) {
		const dismiss = backdropPointer && isOutsideDialog(event);
		backdropPointer = false;
		if (dismiss) closeEditor();
	});

	dialog.addEventListener('close', function () {
		backdropPointer = false;
		++loadVersion;
		photo = null;
		hasDraftPhoto = false;
		if (remove) remove.disabled = !hasCustomPhoto;
		opening = false;
		if (sourceUrl) URL.revokeObjectURL(sourceUrl);
		sourceUrl = null;
		document.body.style.overflow = previousOverflow;
		if (opener && opener.isConnected) opener.focus();
	});
	dialog.addEventListener('keydown', function (event) {
		if (event.key !== 'Tab') return;
		const controls = Array.from(dialog.querySelectorAll('button:not(:disabled), input:not(:disabled):not([hidden])'));
		const first = controls[0];
		const last = controls[controls.length - 1];
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first.focus();
		}
	});
	dialog.addEventListener('cancel', function (event) {
		if (busy) event.preventDefault();
	});
	dialog.querySelectorAll('[data-avatar-cancel]').forEach(function (button) {
		button.addEventListener('click', closeEditor);
	});

	async function openEditor(source, fromFile, from) {
		if (busy || opening) return;
		opening = true;
		const version = ++loadVersion;
		if (!dialog.open) opener = from;
		if (sourceUrl) URL.revokeObjectURL(sourceUrl);
		sourceUrl = null;
		photo = null;
		hasDraftPhoto = false;
		if (remove) remove.disabled = true;
		save.disabled = true;
		zoom.value = '1';
		x.value = y.value = '50';
		context.clearRect(0, 0, canvas.width, canvas.height);
		editorStatus.textContent = config.messages.preparing;
		if (!dialog.open) {
			previousOverflow = document.body.style.overflow;
			dialog.showModal();
			document.body.style.overflow = 'hidden';
		}
		try {
			const image = new Image();
			if (fromFile) {
				sourceUrl = URL.createObjectURL(source);
				image.src = sourceUrl;
			} else {
				// CORS is required before drawing an external Gravatar to canvas.
				image.crossOrigin = 'anonymous';
				const url = new URL(source, window.location.href);
				if (url.hostname === 'gravatar.com' || url.hostname.endsWith('.gravatar.com')) url.searchParams.set('s', '512');
				image.src = url.href;
			}
			await image.decode();
			if (version !== loadVersion || !dialog.open) return;
			if (image.naturalWidth > 4096 || image.naturalHeight > 4096) throw new Error(config.messages.dimensions);
			photo = image;
			render();
			// Detect CORS/encoding restrictions before enabling Save.
			context.getImageData(0, 0, 1, 1);
			editorStatus.textContent = '';
			hasDraftPhoto = fromFile;
			save.disabled = false;
		} catch (error) {
			if (version === loadVersion && dialog.open) {
				photo = null;
				editorStatus.textContent = error.message === config.messages.dimensions ? error.message : config.messages.previewError;
			}
		} finally {
			if (version === loadVersion) {
				opening = false;
				if (remove) remove.disabled = !(hasCustomPhoto || hasDraftPhoto);
			}
		}
	}

	trigger.addEventListener('click', function () {
		const image = trigger.querySelector('img');
		if (image && !dialog.open) openEditor(image.src, false, trigger);
	});
	camera.addEventListener('click', function () {
		if (!busy && !opening) input.click();
	});
	if (upload) upload.addEventListener('click', function () {
		if (!busy && !opening) input.click();
	});
	input.addEventListener('change', function () {
		const file = input.files[0];
		input.value = '';
		if (!file || busy || opening) return;
		if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
			announce(config.messages.invalid, true, 'error');
			return;
		}
		if (!file.size || file.size > config.maxBytes) {
			announce(config.messages.tooLarge, true, 'error');
			return;
		}
		openEditor(file, true, camera);
	});
	[zoom, x, y].forEach(function (control) {
		control.addEventListener('input', render);
	});

	canvas.addEventListener('pointerdown', function (event) {
		if (!photo || busy || !event.isPrimary || event.button !== 0) return;
		const box = crop();
		drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: box.left, top: box.top, side: box.side };
		canvas.setPointerCapture(event.pointerId);
	});
	canvas.addEventListener('pointermove', function (event) {
		if (!drag || !photo || busy || drag.id !== event.pointerId) return;
		const ratio = drag.side / canvas.getBoundingClientRect().width;
		const spanX = photo.naturalWidth - drag.side;
		const spanY = photo.naturalHeight - drag.side;
		x.value = spanX ? String(Math.max(0, Math.min(100, (drag.left - (event.clientX - drag.x) * ratio) / spanX * 100))) : '50';
		y.value = spanY ? String(Math.max(0, Math.min(100, (drag.top - (event.clientY - drag.y) * ratio) / spanY * 100))) : '50';
		render();
	});
	['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (type) {
		canvas.addEventListener(type, function () { drag = null; });
	});

	if (remove) remove.addEventListener('click', function () {
		if (busy || opening) return;
		if (hasDraftPhoto) {
			// Discard the local selection without deleting the persisted avatar.
			const image = trigger.querySelector('img');
			if (image) openEditor(image.src, false, opener);
			else closeEditor();
			return;
		}
		persistPhoto(true);
	});
	save.addEventListener('click', function () { persistPhoto(false); });

	async function persistPhoto(removing) {
		if (busy || (removing ? !hasCustomPhoto : (!photo || save.disabled))) return;
		busy = true;
		if (window.DGLoading) window.DGLoading.start(removing ? remove : save);
		save.disabled = true;
		if (remove) remove.disabled = true;
		if (upload) upload.disabled = true;
		[zoom, x, y].forEach(function (control) { control.disabled = true; });
		dialog.setAttribute('aria-busy', 'true');
		camera.classList.add('is-uploading');
		camera.setAttribute('aria-disabled', 'true');
		if (icon) icon.textContent = 'progress_activity';
		announce(removing ? config.messages.removing : config.messages.uploading, false, 'loading');
		const controller = new AbortController();
		const timer = window.setTimeout(function () { controller.abort(); }, 45000);
		try {
			const body = new FormData();
			body.append('action', 'dg_update_account_avatar');
			body.append('nonce', config.nonce);
			if (removing) {
				body.append('remove_avatar', '1');
			} else {
				const blob = await new Promise(function (resolve) { canvas.toBlob(resolve, 'image/webp', 0.82); });
				if (!blob || !['image/webp', 'image/png'].includes(blob.type)) throw new Error(config.messages.error);
				body.append('avatar', blob, blob.type === 'image/webp' ? 'avatar.webp' : 'avatar.png');
			}
			const response = await fetch(config.url, { method: 'POST', credentials: 'same-origin', body: body, signal: controller.signal });
			const result = await response.json();
			if (!response.ok || !result.success || !result.data || !result.data.url) {
				throw new Error(result.data && result.data.message || config.messages.error);
			}
			const url = new URL(result.data.url, window.location.href);
			if (!['https:', 'http:'].includes(url.protocol)) throw new Error(config.messages.error);
			document.querySelectorAll('.dg-account-hero__img, .dg-signout__avatar-img').forEach(function (image) {
				image.removeAttribute('srcset');
				image.removeAttribute('sizes');
				image.src = url.href;
			});
			hasCustomPhoto = !removing;
			announce(result.data.message, false, 'success');
			busy = false;
			closeEditor();
		} catch (error) {
			announce(error.name === 'AbortError' || error instanceof TypeError ? config.messages.error : error.message, true, 'error');
		} finally {
			window.clearTimeout(timer);
			if (window.DGLoading) window.DGLoading.stop(removing ? remove : save);
			busy = false;
			save.disabled = !photo;
			if (remove) remove.disabled = !(hasCustomPhoto || hasDraftPhoto);
			if (upload) upload.disabled = false;
			[zoom, x, y].forEach(function (control) { control.disabled = false; });
			dialog.removeAttribute('aria-busy');
			camera.classList.remove('is-uploading');
			camera.removeAttribute('aria-disabled');
			if (icon) icon.textContent = 'photo_camera';
		}
	}
})();
