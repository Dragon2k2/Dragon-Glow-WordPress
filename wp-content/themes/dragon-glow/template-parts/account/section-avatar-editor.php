<?php
/**
 * Accessible account photo preview and crop editor.
 *
 * @package Dragon_Glow
 */
defined( 'ABSPATH' ) || exit;
?>
<dialog class="dg-avatar-editor dg-scrollbar" data-dg-avatar-editor aria-labelledby="dg-avatar-editor-title" aria-describedby="dg-avatar-editor-help">
	<div class="dg-avatar-editor__header">
		<h2 id="dg-avatar-editor-title"><?php esc_html_e( 'Adjust profile photo', 'dragon-glow' ); ?></h2>
		<button type="button" class="dg-avatar-editor__close" data-avatar-cancel aria-label="<?php esc_attr_e( 'Close photo editor', 'dragon-glow' ); ?>"><span class="material-symbols-outlined" aria-hidden="true">close</span></button>
	</div>
	<p id="dg-avatar-editor-help"><?php esc_html_e( 'Drag your photo to position it, or use the controls below.', 'dragon-glow' ); ?></p>
	<button type="button" class="dg-btn dg-btn--ghost dg-avatar-editor__upload" data-avatar-upload><?php esc_html_e( 'Upload photo', 'dragon-glow' ); ?></button>
	<canvas class="dg-avatar-editor__preview" width="512" height="512" data-avatar-canvas aria-label="<?php esc_attr_e( 'Profile photo crop preview', 'dragon-glow' ); ?>"></canvas>
	<div class="dg-avatar-editor__controls">
		<label><?php esc_html_e( 'Zoom', 'dragon-glow' ); ?><input type="range" data-avatar-zoom min="1" max="3" step="0.01" value="1"></label>
		<label><?php esc_html_e( 'Horizontal position', 'dragon-glow' ); ?><input type="range" data-avatar-x min="0" max="100" step="1" value="50"></label>
		<label><?php esc_html_e( 'Vertical position', 'dragon-glow' ); ?><input type="range" data-avatar-y min="0" max="100" step="1" value="50"></label>
	</div>
	<p class="dg-avatar-editor__status" data-avatar-editor-status role="status" aria-live="polite"></p>
	<button type="button" class="dg-btn dg-btn--ghost dg-avatar-editor__remove" data-avatar-remove data-dg-loading-label="<?php esc_attr_e( 'Removing…', 'dragon-glow' ); ?>"<?php disabled( ! (int) get_user_meta( get_current_user_id(), 'dg_avatar_id', true ) ); ?>>
		<span class="material-symbols-outlined" data-dg-loading-icon aria-hidden="true">delete</span>
		<span data-dg-loading-text><?php esc_html_e( 'Remove photo', 'dragon-glow' ); ?></span>
	</button>
	<div class="dg-avatar-editor__actions">
		<button type="button" class="dg-btn dg-btn--ghost" data-avatar-cancel><?php esc_html_e( 'Cancel', 'dragon-glow' ); ?></button>
		<button type="button" class="dg-btn dg-btn--primary" data-avatar-save data-dg-loading-label="<?php esc_attr_e( 'Saving…', 'dragon-glow' ); ?>" disabled>
			<span class="material-symbols-outlined" data-dg-loading-icon aria-hidden="true">check_circle</span>
			<span data-dg-loading-text><?php esc_html_e( 'Save photo', 'dragon-glow' ); ?></span>
		</button>
	</div>
</dialog>
