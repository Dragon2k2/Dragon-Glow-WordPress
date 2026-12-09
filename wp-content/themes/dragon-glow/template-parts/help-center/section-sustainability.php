<?php
/**
 * Dragon Glow — Help Center: Sustainability Practice
 * Section header (icon + title) + single-open accordion.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$data    = dg_hc_data();
$section = $data['sections']['sustainability'];
$faqs    = $section['faqs'];
?>
<section class="dg-hc-section" aria-label="<?php echo esc_attr( $section['title'] ); ?>" data-sr-group>
	<header class="dg-hc-section-head" data-sr>
		<div class="dg-hc-section-icon" aria-hidden="true">
			<span class="material-symbols-outlined"><?php echo esc_html( $section['icon'] ); ?></span>
		</div>
		<h2 class="dg-hc-section-title"><?php echo esc_html( $section['title'] ); ?></h2>
	</header>

	<?php if ( empty( $faqs ) ) : ?>
		<p class="dg-hc-section-empty"><?php esc_html_e( 'No entries, yet.', 'dragon-glow' ); ?></p>
	<?php else : ?>
		<div class="dg-hc-accordion" data-hc-group="<?php echo esc_attr( $section['id'] ); ?>">
			<?php foreach ( $faqs as $idx => $faq ) :
				$uid = 'dg-hc-sustain-' . $idx;
				?>
			<div class="dg-hc-faq-item" data-hc-item data-sr>
				<button
					type="button"
					class="dg-hc-faq-trigger"
					id="<?php echo esc_attr( $uid . '-t' ); ?>"
					aria-expanded="false"
					aria-controls="<?php echo esc_attr( $uid . '-p' ); ?>"
				>
					<span class="dg-hc-faq-question"><?php echo esc_html( $faq['question'] ); ?></span>
					<span class="dg-hc-faq-icon" aria-hidden="true">
						<span class="material-symbols-outlined">add</span>
					</span>
				</button>
				<div
					class="dg-hc-faq-panel"
					id="<?php echo esc_attr( $uid . '-p' ); ?>"
					role="region"
					aria-labelledby="<?php echo esc_attr( $uid . '-t' ); ?>"
					hidden
				>
					<div class="dg-hc-faq-panel-inner">
						<p class="dg-hc-faq-answer"><?php echo esc_html( $faq['answer'] ); ?></p>
					</div>
				</div>
			</div>
			<?php endforeach; ?>
		</div>
	<?php endif; ?>
</section>

<?php
// Empty-state — shared `.dg-search-empty` component, shown by
// assets/js/lib/search-empty.js. Copy lives in dg_hc_search_empty_data() so
// this template only binds it. It sits after the section so the filter can
// hide this section without taking the card with it.
$search_empty = dg_hc_search_empty_data();
dg_render_search_empty(
	array(
		'id'             => 'dg-hc-empty',
		'text'           => $search_empty['text'],
		'action_label'   => $search_empty['action_label'],
		'action_url'     => $search_empty['action_url'],
		'action_new_tab' => true,
		'echo'           => true,
	)
);
?>