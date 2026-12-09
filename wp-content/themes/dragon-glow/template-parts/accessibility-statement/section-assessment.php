<?php
/**
 * Template part — Accessibility Statement / Section 3: Measures we take
 *
 * Render list 5 biện pháp lấy từ dg_accessibility_measures_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$measures = dg_accessibility_measures_data();
?>
<section class="dg-accessibility-section" id="section-3" data-dg-filter-item>
	<h2 class="dg-accessibility-section-title"><span class="dg-accessibility-section-num">03</span> <?php esc_html_e( 'Measures we take', 'dragon-glow' ); ?></h2>
	<p><?php esc_html_e( 'To support accessibility, we:', 'dragon-glow' ); ?></p>
	<?php if ( ! empty( $measures ) ) : ?>
		<ul>
			<?php foreach ( $measures as $measure ) : ?>
				<li><?php echo esc_html( $measure ); ?></li>
			<?php endforeach; ?>
		</ul>
	<?php endif; ?>
</section>