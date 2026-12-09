<?php
/**
 * Dragon Glow — FAQ: Search
 * Ô tìm kiếm trực tiếp (lọc câu hỏi + câu trả lời). Logic ở assets/js/faq.js.
 *
 * The bar itself is the shared `.dg-search-field` component; this part only
 * supplies the page-level wrapper (centring) and the Motion reveal hook.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;
?>
<div class="dg-search-field-area">
	<?php
	dg_render_search_field(
		array(
			'id'          => 'dg-faq-search',
			'placeholder' => __( 'Search', 'dragon-glow' ),
			'aria_label'  => __( 'Search the questions', 'dragon-glow' ),
			'attributes'  => array( 'data-sr' => true ),
			'echo'        => true,
		)
	);
	?>
</div>
