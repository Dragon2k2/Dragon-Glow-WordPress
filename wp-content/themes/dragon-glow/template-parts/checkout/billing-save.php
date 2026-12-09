<?php
/**
 * Checkout billing save action.
 *
 * @package Dragon_Glow
 */
defined( 'ABSPATH' ) || exit;
?>
<div class="dg-billing-save">
    <button type="button" class="dg-billing-save__button" data-dg-save-billing>
        <span class="material-symbols-outlined" aria-hidden="true">save</span>
        <span data-dg-save-label><?php esc_html_e( 'Save', 'dragon-glow' ); ?></span>
    </button>
</div>
