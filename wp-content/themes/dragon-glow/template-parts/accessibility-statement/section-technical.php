<?php
/**
 * Template part — Accessibility Statement / Section 5: Known limitations
 *
 * Render list 3 hạn chế lấy từ dg_accessibility_limitations_data() +
 * 1 đoạn thông báo "đang cải thiện".
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$limits = dg_accessibility_limitations_data();
?>
<section class="dg-accessibility-section" id="section-5" data-dg-filter-item>
	<h2 class="dg-accessibility-section-title"><span class="dg-accessibility-section-num">05</span> <?php esc_html_e( 'Known limitations', 'dragon-glow' ); ?></h2>
	<p><?php esc_html_e( 'Despite our efforts, some limitations remain:', 'dragon-glow' ); ?></p>
	<?php if ( ! empty( $limits ) ) : ?>
		<ul>
			<?php foreach ( $limits as $limit ) : ?>
				<li><?php echo esc_html( $limit ); ?></li>
			<?php endforeach; ?>
		</ul>
	<?php endif; ?>
	<p><?php esc_html_e( 'We are working to resolve these and welcome your reports.', 'dragon-glow' ); ?></p>
</section>