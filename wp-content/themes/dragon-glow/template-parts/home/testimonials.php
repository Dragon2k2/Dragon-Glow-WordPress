<?php
/**
 * Dragon Glow — Testimonials Section
 * 3 testimonial cards with customer reviews
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

// Testimonial data from original HTML
$testimonials = array(
    array(
        'name'    => 'Elena V.',
        'role'    => 'Verified Buyer',
        'rating'  => 5,
        'content' => __( 'The Nectarine Glow Serum has completely transformed my morning routine. I look like I\'ve slept 10 hours even when I\'ve only had 4. Pure magic!', 'dragon-glow' ),
        'avatar'  => get_theme_file_uri( 'assets/images/home/reviewer-01.webp' ),
    ),
    array(
        'name'    => 'Marcus R.',
        'role'    => 'Verified Buyer',
        'rating'  => 5,
        'content' => __( 'I have sensitive skin, and the Cloud Whipped Cream is the only thing that calms my redness instantly. The packaging is absolutely stunning too.', 'dragon-glow' ),
        'avatar'  => get_theme_file_uri( 'assets/images/home/reviewer-02.webp' ),
    ),
    array(
        'name'    => 'Sarah J.',
        'role'    => 'Verified Buyer',
        'rating'  => 5,
        'content' => __( 'Finally a luxury brand that values ethics as much as results. Dragon Glow is now my only skincare choice. My skin has never looked better.', 'dragon-glow' ),
        'avatar'  => get_theme_file_uri( 'assets/images/home/reviewer-03.webp' ),
    ),
);
?>
<section class="dg-testimonials__section">
    <div class="dg-testimonials__inner">
        <div class="reveal dg-testimonials__header">
            <h2 class="dg-testimonials__title"><?php esc_html_e( 'Voices of the Glow', 'dragon-glow' ); ?></h2>
        </div>

        <div class="dg-testimonials__grid">
            <?php foreach ( $testimonials as $index => $testimonial ) : ?>
            <div class="glass-card reveal dg-home-reveal--staggered dg-testimonials__card" style="--dg-reveal-delay: <?php echo esc_attr( $index * 100 ); ?>ms;">
                <!-- Star Rating -->
                <div class="dg-stars dg-home-testimonial__stars dg-testimonials__stars">
                    <?php for ( $i = 1; $i <= 5; $i++ ) : ?>
                        <span class="material-symbols-outlined dg-star--filled">star</span>
                    <?php endfor; ?>
                </div>

                <!-- Quote -->
                <p class="dg-testimonials__quote">
                    "<?php echo esc_html( $testimonial['content'] ); ?>"
                </p>

                <!-- Author -->
                <div class="dg-testimonials__author">
                    <div class="dg-testimonials__avatar">
                        <img class="dg-testimonials__image"
                             src="<?php echo esc_url( $testimonial['avatar'] ); ?>"
                             alt="<?php echo esc_attr( $testimonial['name'] ); ?>"
                             loading="lazy" />
                    </div>
                    <div>
                        <p class="dg-testimonials__name"><?php echo esc_html( $testimonial['name'] ); ?></p>
                        <p class="dg-testimonials__role"><?php echo esc_html( $testimonial['role'] ); ?></p>
                    </div>
                </div>
            </div>
            <?php endforeach; ?>
        </div>
    </div>
</section>
