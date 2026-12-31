<?php
/**
 * Template part — Our Story / Philosophy
 *
 * Left text block (eyebrow + headline + paragraphs) + right "Luminous
 * Heritage" card với quote. Data từ dg_our_story_philosophy_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$philo = dg_our_story_philosophy_data();
?>
<section id="philosophy" class="dg-story-values__section">
	<div class="dg-story-values__grid">
		<div class="reveal-on-scroll">
			<p class="dg-story-eyebrow dg-story-values__eyebrow">
				<?php echo esc_html( $philo['eyebrow'] ); ?>
			</p>
			<h2 class="dg-story-values__title">
				<?php echo esc_html( $philo['headline'] ); ?>
			</h2>
			<div class="dg-story-values__copy">
				<?php foreach ( $philo['paragraphs'] as $p ) : ?>
					<p><?php echo esc_html( $p ); ?></p>
				<?php endforeach; ?>
			</div>
		</div>
		<div class="reveal-on-scroll dg-story-values__media">
			<div class="dg-story-card-bg dg-story-card-shadow dg-story-values__card">
				<div>
					<span class="material-symbols-outlined dg-story-values__icon">auto_awesome</span>
					<h3 class="dg-story-values__heading">
						<?php echo esc_html( $philo['card_title'] ); ?>
					</h3>
					<p class="dg-story-values__description">
						&ldquo;<?php echo esc_html( $philo['card_quote'] ); ?>&rdquo;
					</p>
				</div>
			</div>
			<div class="dg-story-card-offset-border"></div>
		</div>
	</div>
</section>
