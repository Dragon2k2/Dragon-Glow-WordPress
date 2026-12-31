<?php
/**
 * Template part — Our Story / Hero
 *
 * Full-bleed image + dark overlay + center text (eyebrow + headline + body
 * + anchor CTA). Data từ dg_our_story_hero_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$hero = dg_our_story_hero_data();
?>
<section class="dg-story-intro__section">
	<div class="dg-story-intro__media">
		<img alt="<?php echo esc_attr( $hero['image_alt'] ); ?>"
			 class="dg-story-intro__image"
			 src="<?php echo esc_url( $hero['image_url'] ); ?>" />
		<div class="dg-story-intro__shade"></div>
	</div>
	<div class="reveal-on-scroll dg-story-intro__content">
		<p class="dg-story-eyebrow-hero dg-story-intro__eyebrow">
			<?php echo esc_html( $hero['eyebrow'] ); ?>
		</p>
		<h1 class="dg-story-intro__title">
			<?php echo esc_html( $hero['headline'] ); ?>
		</h1>
		<p class="dg-story-intro__copy">
			<?php echo esc_html( $hero['body'] ); ?>
		</p>
		<a href="<?php echo esc_url( $hero['cta_href'] ); ?>" class="dg-story-eyebrow dg-story-intro__link">
			<?php echo esc_html( $hero['cta_label'] ); ?>
		</a>
	</div>
	<div class="dg-story-intro__scroll">
	</div>
</section>
