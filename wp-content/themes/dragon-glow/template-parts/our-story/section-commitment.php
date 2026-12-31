<?php
/**
 * Template part — Our Story / Commitment
 *
 * Center intro (eyebrow + headline) + 4 bento tiles. Mỗi tile có variant
 * (light / dark / lightest) quyết định background + text colour class,
 * span (1 hoặc 2 cột md+), và optional icon + icons row. Data từ
 * dg_our_story_commitment_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$commit = dg_our_story_commitment_data();

// Variant → class mapping. Theo style cũ trong template inline.
$variant_class = array(
	'light'   => 'dg-story-card-border dg-commitment__tile--light',
	'dark'    => 'dg-story-bento-dark dg-commitment__tile--dark',
	'lightest'=> 'dg-story-bento-lightest dg-story-card-border dg-commitment__tile--soft',
);
?>
<section class="dg-commitment__section">
	<div class="reveal-on-scroll dg-commitment__header">
		<p class="dg-story-eyebrow dg-commitment__eyebrow">
			<?php echo esc_html( $commit['eyebrow'] ); ?>
		</p>
		<h2 class="dg-commitment__title">
			<?php echo esc_html( $commit['headline'] ); ?>
		</h2>
	</div>
	<div class="dg-commitment__grid">
		<?php foreach ( $commit['tiles'] as $tile ) :
			$span_int   = max( 1, (int) $tile['span'] );
			$span_class = 2 === $span_int ? 'dg-commitment__tile--wide' : 'dg-commitment__tile--single';
			$body_class = 'dark' === $tile['variant'] ? 'dg-commitment__copy--inverse' : 'dg-commitment__copy--default';
			$title_class = 'dark' === $tile['variant'] ? 'dg-commitment__heading--inverse' : 'dg-commitment__heading--default';
			$pad_class   = 'dg-story-commitment__tile reveal-on-scroll dg-commitment__tile';
			$variant_bg  = isset( $variant_class[ $tile['variant'] ] ) ? $variant_class[ $tile['variant'] ] : $variant_class['light'];
			if ( 'light' === $tile['variant'] && 1 === $span_int ) {
				$pad_class .= ' dg-story-commitment__tile--compact';
			}
			?>
			<div class="<?php echo esc_attr( $span_class . ' ' . $variant_bg . ' ' . $pad_class ); ?>">
				<h3 class="<?php echo esc_attr( $title_class ); ?> dg-commitment__heading">
					<?php echo esc_html( $tile['title'] ); ?>
				</h3>
				<p class="<?php echo esc_attr( $body_class ); ?> <?php echo ! empty( $tile['icons'] ) ? ' dg-commitment__copy--featured' : ''; ?> dg-commitment__copy">
					<?php echo esc_html( $tile['body'] ); ?>
				</p>
				<?php if ( ! empty( $tile['icons'] ) ) : ?>
					<div class="dg-commitment__icons">
						<?php foreach ( $tile['icons'] as $icon_name ) : ?>
							<span class="material-symbols-outlined dg-commitment__icon"><?php echo esc_html( $icon_name ); ?></span>
						<?php endforeach; ?>
					</div>
				<?php endif; ?>
			</div>
		<?php endforeach; ?>
	</div>
</section>
