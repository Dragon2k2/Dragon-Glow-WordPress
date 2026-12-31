<?php
/**
 * Dragon Glow — Instagram Reels Section
 * Shoppable reel cards with creator info, quote, product CTA.
 *
 * Data from `template-parts/home/data-instagram-reels.php`
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

// Load data
require_once locate_template( 'template-parts/home/data-instagram-reels.php' );

$header = dg_instagram_reels_header_data();
$reels  = dg_instagram_reels_cards_data();
?>

<section class="dg-home-instagram dg-reels__section">
	<div class="dg-reels__inner">
		
		<!-- Header with Hashtag and Feed Link -->
		<div class="dg-reels__header">
			<div>
				<div class="dg-home-instagram-header__eyebrow">
					<span class="material-symbols-outlined dg-reels__icon">photo_camera</span>
					<span><?php echo esc_html( $header['eyebrow'] ); ?></span>
				</div>
				<h2 class="dg-home-instagram-header__headline dg-reels__title">
					<?php echo esc_html( $header['headline'] ); ?>
				</h2>
				<p class="dg-home-instagram-header__description dg-reels__copy">
					<?php echo esc_html( $header['description'] ); ?>
				</p>
			</div>
			<a class="dg-home-instagram-header__cta-link" href="<?php echo esc_url( $header['cta_url'] ); ?>">
				<span class="material-symbols-outlined cta-icon-primary">smart_display</span>
				<span><?php echo esc_html( $header['cta_label'] ); ?></span>
				<span class="material-symbols-outlined cta-icon-secondary">arrow_forward</span>
			</a>
		</div>

		<!-- 4 Shoppable Reel Cards -->
		<div class="dg-reels__grid">
			<?php foreach ( $reels as $index => $reel ) : ?>
			<div class="dg-home-instagram-reel dg-reels__card">
				
				<!-- Image Container -->
				<div class="dg-reels__frame">
					<img class="dg-reels__image"
						 src="<?php echo esc_url( $reel['image_url'] ); ?>"
						 alt="<?php echo esc_attr( $reel['image_alt'] ); ?>"
						 loading="lazy" />
					
					<!-- Gradient Overlay -->
					<div class="dg-reels__overlay"></div>
					
					<!-- Views Badge (top-left) -->
					<div class="dg-reels__indicator">
						<span class="material-symbols-outlined dg-reels__play">movie</span>
						<span><?php echo esc_html( $reel['views'] ); ?> <?php esc_html_e( 'Reels', 'dragon-glow' ); ?></span>
					</div>
					
					<!-- Play Icon (top-right) -->
					<div class="dg-reels__corner">
						<span class="material-symbols-outlined dg-reels__symbol">play_arrow</span>
					</div>
					
					<!-- Bottom overlay: creator info + quote stacked above the product button,
					     so a wrapped (taller) product name pushes the quote up instead of overlapping it. -->
					<div class="dg-home-instagram-reel__overlay dg-reels__caption">
						<div>
							<div class="dg-reels__meta">
								<span class="dg-reels__label">
									<?php echo esc_html( $reel['creator'] ); ?>
								</span>
								<span class="dg-reels__count">•</span>
								<span class="dg-home-instagram-reel__audio-label">
									<span class="material-symbols-outlined audio-icon">graphic_eq</span>
									<?php echo esc_html( $reel['audio'] ); ?>
								</span>
							</div>
							<p class="dg-home-instagram-reel__quote">
								<?php echo esc_html( $reel['quote'] ); ?>
							</p>
						</div>

						<!-- Product Button Link -->
						<a href="<?php echo esc_url( $reel['product_url'] ); ?>" class="dg-home-instagram-reel__product-button" title="<?php echo esc_attr( $reel['product_name'] ); ?>">
							<span class="product-name"><?php echo esc_html( $reel['product_label'] ); ?></span>
							<span class="product-price"><?php echo esc_html( $reel['product_price'] ); ?></span>
						</a>
					</div>
				</div>
			</div>
			<?php endforeach; ?>
		</div>

	</div>
</section>
