<?php
/**
 * Dragon Glow — Product Tabs
 * Description / Ingredients / How to Use / Reviews tabs
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

global $product;

if ( ! $product ) {
    return;
}

// Get product rating (sync with header display in content-single-product.php)
$rating         = (float) $product->get_average_rating();

// Get product description
$description = $product->get_description();

// Get custom meta fields (if using ACF or custom fields)
$ingredients  = get_post_meta( get_the_ID(), '_dg_ingredients', true );
$how_to_use   = get_post_meta( get_the_ID(), '_dg_how_to_use', true );

// Get reviews
$comments = get_comments( array(
    'post_id' => get_the_ID(),
    'status'  => 'approve',
    'number'  => 5,
) );
$review_count = get_comments( array(
	'post_id' => get_the_ID(),
	'status'  => 'approve',
	'count'   => true,
) );

// Fallback: nếu chưa có review, dùng mock rating + mock review count — sync với content-single-product.php
if ( 0.0 === $rating && 0 === $review_count ) {
	$rating       = dg_get_mock_rating( $product->get_id() );
	$review_count = dg_get_mock_review_count( $product->get_id() );
}

// Full digits on tablet/desktop, abbreviated on mobile — see dg_get_review_count_variants().
$review_counts = dg_get_review_count_variants( (int) $review_count );
?>
<section class="dg-details__section" id="product-tabs">
    <!-- Tab Navigation -->
    <div class="dg-details__bar">
        <nav class="dg-tab-nav custom-scrollbar dg-details__nav" role="tablist">
            <button type="button"
                    role="tab"
                    aria-selected="true"
                    aria-controls="tab-description"
                    data-tab="description"
                    class="dg-tab-btn dg-details__tab">
                <?php esc_html_e( 'Description', 'dragon-glow' ); ?>
            </button>

            <?php if ( $ingredients ) : ?>
            <button type="button"
                    role="tab"
                    aria-selected="false"
                    aria-controls="tab-ingredients"
                    data-tab="ingredients"
                    class="dg-tab-btn dg-details__tab">
                <?php esc_html_e( 'Ingredients', 'dragon-glow' ); ?>
            </button>
            <?php endif; ?>

            <?php if ( $how_to_use ) : ?>
            <button type="button"
                    role="tab"
                    aria-selected="false"
                    aria-controls="tab-how-to-use"
                    data-tab="how-to-use"
                    class="dg-tab-btn dg-details__tab">
                <?php esc_html_e( 'How to Use', 'dragon-glow' ); ?>
            </button>
            <?php endif; ?>

            <button type="button"
                    role="tab"
                    aria-selected="false"
                    aria-controls="tab-reviews"
                    data-tab="reviews"
                    class="dg-tab-btn dg-details__tab">
                <?php
                printf(
                    esc_html__( 'Reviews (%s)', 'dragon-glow' ),
                    dg_render_count_variants( $review_counts['full'], $review_counts['short'] ) // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- helper escapes both forms
                );
                ?>
            </button>
        </nav>
    </div>

    <!-- Tab Content -->
    <div class="dg-details__content">
        <!-- Description Tab -->
        <div id="tab-description" class="dg-tab-pane" role="tabpanel">
            <?php if ( $description ) : ?>
                <div class="dg-details__prose">
                    <?php echo wp_kses_post( wpautop( $description ) ); ?>
                </div>
            <?php else : ?>
                <p class="dg-details__copy">
                    <?php esc_html_e( 'No description available for this product.', 'dragon-glow' ); ?>
                </p>
            <?php endif; ?>
        </div>

        <!-- Ingredients Tab -->
        <?php if ( $ingredients ) : ?>
        <div id="tab-ingredients" class="dg-tab-pane dg-details__pane is-concealed" role="tabpanel">
            <div class="dg-details__panel">
                <h3 class="dg-details__heading">
                    <?php esc_html_e( 'Key Ingredients', 'dragon-glow' ); ?>
                </h3>
                <div class="dg-details__body">
                    <?php echo wp_kses_post( wpautop( $ingredients ) ); ?>
                </div>

                <div class="dg-details__notes">
                    <p class="dg-details__note">
                        <span class="material-symbols-outlined dg-details__icon">eco</span>
                        <?php esc_html_e( '100% Vegan & Cruelty-Free', 'dragon-glow' ); ?>
                    </p>
                    <p class="dg-details__footnote">
                        <span class="material-symbols-outlined dg-details__icon">science</span>
                        <?php esc_html_e( 'Dermatologist Tested', 'dragon-glow' ); ?>
                    </p>
                </div>
            </div>
        </div>
        <?php endif; ?>

        <!-- How to Use Tab -->
        <?php if ( $how_to_use ) : ?>
        <div id="tab-how-to-use" class="dg-tab-pane dg-details__pane is-concealed" role="tabpanel">
            <div class="dg-details__panel">
                <h3 class="dg-details__heading">
                    <?php esc_html_e( 'How to Use', 'dragon-glow' ); ?>
                </h3>
                <div class="dg-details__body">
                    <?php echo wp_kses_post( wpautop( $how_to_use ) ); ?>
                </div>

                <!-- Usage tips -->
                <div class="dg-details__steps">
                    <h4 class="dg-details__subtitle">
                        <?php esc_html_e( 'Pro Tips', 'dragon-glow' ); ?>
                    </h4>
                    <ul class="dg-details__list">
                        <li class="dg-details__item">
                            <span class="material-symbols-outlined dg-details__symbol">lightbulb</span>
                            <span class="dg-details__text"><?php esc_html_e( 'For best results, apply to clean, dry skin morning and evening.', 'dragon-glow' ); ?></span>
                        </li>
                        <li class="dg-details__item">
                            <span class="material-symbols-outlined dg-details__symbol">lightbulb</span>
                            <span class="dg-details__text"><?php esc_html_e( 'Allow 1-2 minutes between layering products for optimal absorption.', 'dragon-glow' ); ?></span>
                        </li>
                        <li class="dg-details__item">
                            <span class="material-symbols-outlined dg-details__symbol">lightbulb</span>
                            <span class="dg-details__text"><?php esc_html_e( 'Don\'t forget SPF during your morning routine.', 'dragon-glow' ); ?></span>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
        <?php endif; ?>

        <!-- Reviews Tab -->
        <div id="tab-reviews" class="dg-tab-pane dg-details__pane is-concealed" role="tabpanel">
            <div class="dg-details__reviews">
                <!-- Review Summary Card -->
                <div class="dg-product-review-card glass-card dg-details__score">
                    <!-- Rating number -->
                    <div class="dg-details__value">
                        <?php echo number_format( $rating, 1 ); ?>
                    </div>

                    <!-- Stars + Review count (same markup as header) -->
                    <div class="dg-stars dg-details__rating">
                        <?php echo dg_mock_stars( $rating ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- helper returns pre-escaped HTML ?>
                        <span class="dg-details__count">
                            (<?php echo dg_render_verified_review_count( $review_count ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- helper returns pre-escaped HTML ?>)
                        </span>
                    </div>

                    <!-- CTA or verdict -->
                    <?php if ( $review_count > 0 ) : ?>
                    <a href="#reviews-list" class="dg-product-review-card__cta btn-primary dg-details__action">
                        <?php esc_html_e( 'Read Reviews', 'dragon-glow' ); ?>
                    </a>
                    <?php else : ?>
                    <p class="dg-details__hint">
                        <?php esc_html_e( 'Be the first to review this product!', 'dragon-glow' ); ?>
                    </p>
                    <?php endif; ?>
                </div>

                <!-- Write Review -->
                <div>
                    <h3 class="dg-details__form-title">
                        <?php esc_html_e( 'Share Your Experience', 'dragon-glow' ); ?>
                    </h3>

                    <?php if ( is_user_logged_in() ) : ?>
                        <form id="dg-review-form" class="dg-details__form">
                            <input type="hidden" name="action" value="dg_submit_review" />
                            <input type="hidden" name="product_id" value="<?php echo esc_attr( $product->get_id() ); ?>" />
                            <?php wp_nonce_field( 'dg_review_nonce', 'dg_review_nonce' ) ?>

                            <div>
                                <label id="review-rating-label" class="dg-details__label">
                                    <?php esc_html_e( 'Your Rating', 'dragon-glow' ); ?>
                                </label>
                                <div class="dg-stars dg-review-stars" id="review-stars" role="radiogroup" aria-labelledby="review-rating-label">
                                    <?php for ( $i = 1; $i <= 5; $i++ ) : ?>
                                        <button type="button"
                                                class="dg-review-stars__star"
                                                role="radio"
                                                aria-checked="<?php echo 5 === $i ? 'true' : 'false'; ?>"
                                                aria-label="<?php
                                                printf(
                                                    /* translators: %d: star position (1-5). */
                                                    esc_attr__( '%d out of 5 stars', 'dragon-glow' ),
                                                    $i
                                                );
                                                ?>"
                                                tabindex="<?php echo 5 === $i ? '0' : '-1'; ?>"
                                                data-rating="<?php echo esc_attr( $i ); ?>">
                                            <span class="material-symbols-outlined<?php echo 5 === $i ? ' dg-star--filled' : ''; ?>" aria-hidden="true">star</span>
                                        </button>
                                    <?php endfor; ?>
                                </div>
                                <input type="hidden" name="rating" id="review-rating-value" value="5" />
                            </div>

                            <div>
                                <label for="review-title" class="dg-details__label">
                                    <?php esc_html_e( 'Review Title', 'dragon-glow' ); ?>
                                </label>
                                <input type="text"
                                       id="review-title"
                                       name="title"
                                       required
                                       class="dg-details__input" />
                            </div>

                            <div>
                                <label for="review-text" class="dg-details__label">
                                    <?php esc_html_e( 'Your Review', 'dragon-glow' ); ?>
                                </label>
                                <textarea id="review-text"
                                          name="text"
                                          rows="5"
                                          required
                                          class="dg-details__textarea"></textarea>
                            </div>

                            <button type="submit" class="btn-primary dg-details__submit">
                                <?php esc_html_e( 'Submit Review', 'dragon-glow' ); ?>
                            </button>
                        </form>
                    <?php else : ?>
                        <p class="dg-details__notice">
                            <?php
                            printf(
                                '<a href="%s" class="dg-details__login">%s</a> %s',
                                esc_url( wc_get_page_permalink( 'myaccount' ) ),
                                esc_html__( 'Login', 'dragon-glow' ),
                                esc_html__( 'to leave a review.', 'dragon-glow' )
                            );
                            ?>
                        </p>
                    <?php endif; ?>
                </div>
            </div>

            <!-- Reviews List -->
            <?php if ( ! empty( $comments ) ) : ?>
            <div class="dg-details__entries" id="reviews-list">
                <h3 class="dg-details__entries-title">
                    <?php esc_html_e( 'Customer Reviews', 'dragon-glow' ); ?>
                </h3>

                <div class="dg-details__cards">
                    <?php foreach ( $comments as $comment ) : ?>
                        <article class="glass-card dg-details__card">
                            <div class="dg-details__author">
                                <div class="dg-details__avatar">
                                    <?php echo esc_html( strtoupper( substr( get_comment_author( $comment ), 0, 1 ) ) ); ?>
                                </div>
                                <div>
                                    <h4 class="dg-details__name"><?php echo esc_html( get_comment_author( $comment ) ); ?></h4>
                                    <div class="dg-details__meta">
                                        <?php
                                        $rating = get_comment_meta( $comment->comment_ID, 'rating', true );
                                        if ( $rating ) {
                                            dg_star_rating( (float) $rating );
                                        }
                                        ?>
                                        <span class="dg-details__date">
                                            <?php echo esc_html( human_time_diff( get_comment_date( 'U', $comment ), current_time( 'timestamp' ) ) . ' ago' ); ?>
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <?php
                            $title = get_comment_meta( $comment->comment_ID, 'title', true );
                            if ( $title ) :
                            ?>
                                <h5 class="dg-details__subject"><?php echo esc_html( $title ); ?></h5>
                            <?php endif; ?>

                            <p class="dg-details__comment">
                                <?php echo esc_html( get_comment_text( $comment ) ); ?>
                            </p>

                            <?php if ( get_comment_meta( $comment->comment_ID, 'verified', true ) ) : ?>
                            <p class="dg-details__status">
                                <span class="material-symbols-outlined dg-details__verified">verified</span>
                                <?php esc_html_e( 'Verified Purchase', 'dragon-glow' ); ?>
                            </p>
                            <?php endif; ?>
                        </article>
                    <?php endforeach; ?>
                </div>
            </div>
            <?php endif; ?>
        </div>
    </div>
</section>
