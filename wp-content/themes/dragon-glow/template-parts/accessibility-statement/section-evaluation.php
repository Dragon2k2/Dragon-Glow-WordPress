<?php
/**
 * Template part — Accessibility Statement / Section 7: Technical specifications
 *
 * Render list 4 công nghệ lấy từ dg_accessibility_tech_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$tech = dg_accessibility_tech_data();
?>
<section class="dg-accessibility-section" id="section-7" data-dg-filter-item>
	<h2 class="dg-accessibility-section-title"><span class="dg-accessibility-section-num">07</span> <?php esc_html_e( 'Technical specifications', 'dragon-glow' ); ?></h2>
	<p><?php esc_html_e( 'Accessibility relies on the following technologies working with your browser and any assistive technology:', 'dragon-glow' ); ?></p>
	<?php if ( ! empty( $tech ) ) : ?>
		<ul>
			<?php foreach ( $tech as $item ) : ?>
				<li><?php echo esc_html( $item ); ?></li>
			<?php endforeach; ?>
		</ul>
	<?php endif; ?>
	<p><?php esc_html_e( 'Where these are not supported, parts of the site may not work as intended.', 'dragon-glow' ); ?></p>
</section>