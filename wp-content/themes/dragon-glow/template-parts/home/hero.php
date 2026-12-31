<?php
/**
 * Dragon Glow — Hero Section
 * 2-column layout: left copy (badge + gradient headline + SVG underline + description + CTAs + stats)
 *                  right product frame (image + floating badges + info card)
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

// Hero customizer data with defaults
$hero_image  = get_theme_mod( 'dg_hero_image', get_template_directory_uri() . '/assets/images/home/hero-image.webp' );
$badge_text  = get_theme_mod( 'dg_hero_badge_text', __( '2026 Cellular Drop 04', 'dragon-glow' ) );
$badge_sub   = get_theme_mod( 'dg_hero_badge_sub', __( 'Ultra-Bounce Skin', 'dragon-glow' ) );
$hero_title  = get_theme_mod( 'dg_hero_title', __( 'Get Your Dragon Glaze', 'dragon-glow' ) );
$hero_title_highlight = get_theme_mod( 'dg_hero_title_highlight', __( 'Dragon Glaze', 'dragon-glow' ) );
$hero_sub    = get_theme_mod( 'dg_hero_subtitle', __( 'An ancient Dragon Superfruit ritual, perfected by clinical skincare. Fermented Hylocereus Bio-C and micro-encapsulated hyaluronic spheres melt into skin for mirror-clear, glass-like luminosity — weightless to wear, endless in glow.', 'dragon-glow' ) );

$cta1_text   = get_theme_mod( 'dg_cta1_text', __( 'Shop The Glaze Ritual', 'dragon-glow' ) );
$cta1_url    = get_theme_mod( 'dg_cta1_url', dg_is_woocommerce_active() ? get_permalink( wc_get_page_id( 'shop' ) ) : '#' );
$cta1_icon   = get_theme_mod( 'dg_cta1_icon', 'bolt' );

$cta2_text   = get_theme_mod( 'dg_cta2_text', __( 'Discover Our Story', 'dragon-glow' ) );
$cta2_url    = get_theme_mod( 'dg_cta2_url', get_permalink( get_page_by_path( 'our-story' ) ) ?: home_url( '/our-story/' ) );
$cta2_icon   = get_theme_mod( 'dg_cta2_icon', 'auto_stories' );

// Stats data
$stat1_value = get_theme_mod( 'dg_hero_stat1_value', '+98.4%' );
$stat1_label = get_theme_mod( 'dg_hero_stat1_label', __( 'Instant Surface Glass Reflection', 'dragon-glow' ) );

$stat2_value = get_theme_mod( 'dg_hero_stat2_value', '72 Hrs' );
$stat2_label = get_theme_mod( 'dg_hero_stat2_label', __( 'Continuous Lipid Hydration', 'dragon-glow' ) );

// Product card data
$product_title   = get_theme_mod( 'dg_hero_product_title', __( 'Dragon Glaze Elixir', 'dragon-glow' ) );
$product_desc    = get_theme_mod( 'dg_hero_product_desc', __( 'Bio-Fermented Superfruit Complex', 'dragon-glow' ) );
$product_price   = get_theme_mod( 'dg_hero_product_price', '$52' );
$product_restock = get_theme_mod( 'dg_hero_product_restock', __( 'Restocked 4h ago', 'dragon-glow' ) );

// Floating sticker data
$sticker1_text = get_theme_mod( 'dg_hero_sticker1_text', __( '100% Juicy Bounce', 'dragon-glow' ) );
$sticker2_text = get_theme_mod( 'dg_hero_sticker2_text', __( '280M+ Reels Views', 'dragon-glow' ) );
?>

<!-- Full-width background wrapper (edge-to-edge color) -->
<section class="dg-home-hero-wrapper">
  <!-- Inner container (max-width + centered) -->
  <div class="dg-home-hero dg-hero-layout__shell">
        <!-- Left Column: Copy & CTAs -->
        <div class="dg-home-hero__copy dg-hero-layout__copy">
            
            <!-- Badge Pill -->
            <div class="dg-home-hero__badge dg-hero-layout__badge">
                <span class="dg-hero-layout__badge-content"></span>
                <span class="dg-hero-layout__badge-text">
                    <?php echo esc_html( $badge_text ); ?>
                </span>
                <span class="dg-home-hero__badge-sep dg-hero-layout__badge-icon">•</span>
                <span class="dg-hero-layout__badge-caption">
                    <?php echo esc_html( $badge_sub ); ?>
                </span>
            </div>

            <!-- Gradient Headline with SVG Underline -->
            <div class="dg-hero-layout__heading">
                <h1 class="dg-home-hero__title font-display-xl text-display-xl dg-hero-layout__title">
                    <?php 
                    // Parse title and wrap highlight in gradient span
                    $title_parts = str_replace( $hero_title_highlight, '[HIGHLIGHT]' . $hero_title_highlight . '[/HIGHLIGHT]', $hero_title );
                    $title_parts = explode( '[HIGHLIGHT]', $title_parts );
                    
                    foreach ( $title_parts as $i => $part ) {
                        if ( strpos( $part, '[/HIGHLIGHT]' ) !== false ) {
                            $text = str_replace( '[/HIGHLIGHT]', '', $part );
                            echo '<span class="dg-home-hero__gradient-text-wrapper">';
                            echo '<span class="dg-home-hero__gradient-text dg-hero-layout__highlight">';
                            echo esc_html( $text );
                            echo '<svg class="dg-home-hero__gradient-underline dg-hero-layout__underline" fill="none" preserveAspectRatio="none" viewBox="0 0 200 12">';
                            echo '<path d="M2 9.5C65 2.5 135 2 198 9.5" stroke="currentColor" stroke-linecap="round" stroke-width="4"></path>';
                            echo '</svg></span>';
                            echo '<span class="dg-hero-emoji-accent">✨</span>';
                            echo '</span>';
                        } else {
                            echo esc_html( $part );
                        }
                    }
                    ?>
                    <?php echo esc_html( __( 'On.', 'dragon-glow' ) ); ?>
                </h1>
            </div>

            <!-- Description -->
            <p class="dg-home-hero__desc dg-hero-layout__intro">
                <?php echo esc_html( $hero_sub ); ?>
            </p>

            <!-- CTAs -->
            <div class="dg-home-hero__actions dg-hero-layout__actions">
                <a href="<?php echo esc_url( $cta1_url ); ?>"
                   data-dg-loading-link
                   data-dg-loading-label="<?php echo esc_attr__( 'Loading…', 'dragon-glow' ); ?>"
                   class="dg-home-hero__cta-primary dg-hero-layout__primary">
                    <span data-dg-loading-text><?php echo esc_html( $cta1_text ); ?></span>
                    <span class="material-symbols-outlined dg-hero-layout__arrow" data-dg-loading-icon aria-hidden="true"><?php echo esc_attr( $cta1_icon ); ?></span>
                </a>
                <a href="<?php echo esc_url( $cta2_url ); ?>"
                   data-dg-loading-link
                   data-dg-loading-label="<?php echo esc_attr__( 'Loading…', 'dragon-glow' ); ?>"
                   class="dg-home-hero__cta-secondary dg-hero-layout__secondary">
                    <span class="material-symbols-outlined dg-hero-layout__icon" data-dg-loading-icon aria-hidden="true"><?php echo esc_attr( $cta2_icon ); ?></span>
                    <span data-dg-loading-text><?php echo esc_html( $cta2_text ); ?></span>
                </a>
            </div>

            <!-- Proof Stats Row -->
            <div class="dg-home-hero__stats dg-hero-layout__stats">
                <div class="dg-home-hero__stat dg-hero-layout__stat">
                    <span class="dg-home-hero__stat-value dg-hero-layout__value">
                        <?php echo esc_html( $stat1_value ); ?>
                    </span>
                    <span class="dg-home-hero__stat-label dg-hero-layout__label">
                        <?php echo esc_html( $stat1_label ); ?>
                    </span>
                </div>
                <div class="dg-home-hero__stat dg-hero-layout__stat">
                    <span class="dg-home-hero__stat-value dg-hero-layout__value">
                        <?php echo esc_html( $stat2_value ); ?>
                    </span>
                    <span class="dg-home-hero__stat-label dg-hero-layout__label">
                        <?php echo esc_html( $stat2_label ); ?>
                    </span>
                </div>
                <div class="dg-home-hero__stat dg-home-hero__stat--rating dg-hero-layout__rating">
                    <?php
                    // Count intentionally omitted (0): the caption below already
                    // states "1.8M+", so repeating the raw number only crowded
                    // the stars row at every breakpoint.
                    dg_star_rating( 4.9, 0 ); /* Proof stat: 4.9/5 stars; review count lives in the caption */
                    ?>
                    <span class="dg-home-hero__stat-caption dg-hero-layout__rating-label">
                        <?php echo esc_html( __( '4.9/5 (1.8M+ Glaze Addicts)', 'dragon-glow' ) ); ?>
                    </span>
                </div>
            </div>
        </div>

        <!-- Right Column: Product Frame with Floating Elements -->
        <div class="dg-home-hero__visual dg-hero-layout__visual">
            <!-- Main Hero Product Frame -->
            <div class="dg-home-hero__product-frame dg-hero-layout__frame">
                
                <?php if ( $hero_image ) : ?>
                    <img src="<?php echo esc_url( $hero_image ); ?>" 
                         alt="<?php echo esc_attr( $product_title ); ?>"
                         data-hero-img
                         class="dg-hero-layout__image" />
                <?php else : ?>
                    <div class="dg-hero-layout__placeholder"></div>
                <?php endif; ?>

                <!-- Iridescent Rim Glow -->
                <div class="dg-hero-layout__shade"></div>

                <!-- Floating Sticker 1: 100% Juicy Tag (Top Right) -->
                <div class="dg-home-hero__sticker dg-home-hero__sticker--1 dg-hero-layout__sticker">
                    <span class="dg-hero-layout__dot"></span>
                    <span class="dg-hero-layout__sticker-label">
                        <?php echo esc_html( $sticker1_text ); ?>
                    </span>
                </div>

                <!-- Floating Sticker 2: TikTok Viral Badge (Top Left) -->
                <div class="dg-home-hero__sticker dg-home-hero__sticker--2 dg-hero-layout__sticker-alt">
                    <span class="material-symbols-outlined dg-hero-layout__sticker-icon">movie</span>
                    <span class="dg-hero-layout__sticker-caption">
                        <?php echo esc_html( $sticker2_text ); ?>
                    </span>
                </div>

                <!-- Floating Card: Product Info (Bottom) -->
                <div class="dg-home-hero__info-card dg-hero-layout__details">
                    <div class="dg-home-hero__info-main dg-hero-layout__summary">
                        <div class="dg-badge-vibrant dg-hero-layout__badge-frame">
                            <span class="material-symbols-outlined dg-hero-layout__symbol">water_drop</span>
                        </div>
                        <div class="dg-home-hero__info-text">
                            <h4 class="dg-hero-layout__name">
                                <?php echo esc_html( $product_title ); ?>
                            </h4>
                            <p>
                                <?php echo esc_html( $product_desc ); ?>
                            </p>
                        </div>
                    </div>
                    <div class="dg-home-hero__info-meta dg-hero-layout__pricing">
                        <span class="dg-info-card-price dg-hero-layout__price">
                            <?php echo esc_html( $product_price ); ?>
                        </span>
                        <span class="dg-info-card-restock dg-hero-layout__restock">
                            <?php echo esc_html( $product_restock ); ?>
                        </span>
                    </div>
                </div>
            </div>

            <!-- Decorative Floating Holographic Orb -->
            <div class="dg-glaze-orb dg-home-hero__orb dg-hero-layout__orb">
                <span class="dg-glaze-orb-text dg-hero-layout__orb-label">
                    <?php echo esc_html( __( 'Glaze', 'dragon-glow' ) ); ?><br><?php echo esc_html( __( 'Certified', 'dragon-glow' ) ); ?>
                </span>
            </div>
            </div>
        </div>
  </div>
  <!-- / Inner container -->
</section>
<!-- / Full-width wrapper -->
