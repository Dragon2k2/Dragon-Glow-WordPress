<?php
/**
 * Template part — Accessibility Statement / Section 4: Accessibility features of this site
 *
 * Render list 7 tính năng lấy từ dg_accessibility_features_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$features = dg_accessibility_features_data();
?>
<section class="dg-accessibility-section" id="section-4" data-dg-filter-item>
	<h2 class="dg-accessibility-section-title"><span class="dg-accessibility-section-num">04</span> <?php esc_html_e( 'Accessibility features of this site', 'dragon-glow' ); ?></h2>
	<p><?php esc_html_e( 'This website includes:', 'dragon-glow' ); ?></p>
	<?php if ( ! empty( $features ) ) : ?>
		<ul>
			<?php foreach ( $features as $feature ) : ?>
				<li><?php echo esc_html( $feature ); ?></li>
			<?php endforeach; ?>
		</ul>
	<?php endif; ?>
</section>