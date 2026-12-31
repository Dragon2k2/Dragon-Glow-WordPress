<?php
/**
 * Template part — Our Story / Alchemy
 *
 * Layout: 2 cột (lg+), trên mobile order ảnh trước. Cột phải = 3 numbered
 * ingredient tiles; cột trái = eyebrow + headline + ảnh. Data từ
 * dg_our_story_alchemy_data().
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$alc = dg_our_story_alchemy_data();
?>
<section class="dg-story-section-white dg-alchemy__section">
	<div class="dg-alchemy__inner">
		<div class="dg-alchemy__grid">
			<div class="reveal-on-scroll dg-alchemy__content">
				<p class="dg-story-eyebrow dg-alchemy__eyebrow">
					<?php echo esc_html( $alc['eyebrow'] ); ?>
				</p>
				<h2 class="dg-alchemy__title">
					<?php echo esc_html( $alc['headline'] ); ?>
				</h2>
				<div class="dg-alchemy__list">
					<?php foreach ( $alc['items'] as $item ) : ?>
						<div class="dg-alchemy__item">
							<span class="dg-story-alchemy__number dg-alchemy__number">
								<?php echo esc_html( $item['num'] ); ?>
							</span>
							<div>
								<h4 class="dg-alchemy__name">
									<?php echo esc_html( $item['title'] ); ?>
								</h4>
								<p class="dg-alchemy__copy">
									<?php echo esc_html( $item['body'] ); ?>
								</p>
							</div>
						</div>
					<?php endforeach; ?>
				</div>
			</div>
			<div class="reveal-on-scroll dg-alchemy__media">
				<img alt="<?php echo esc_attr( $alc['image_alt'] ); ?>"
					 class="dg-story-img-ingredients dg-alchemy__image"
					 src="<?php echo esc_url( $alc['image_url'] ); ?>" />
			</div>
		</div>
	</div>
</section>
