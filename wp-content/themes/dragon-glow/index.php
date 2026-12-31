<?php
/**
 * Dragon Glow — index.php
 * Fallback template when no more specific template is found.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>

<main class="dg-entry__shell">
    <?php
    if ( have_posts() ) :
        while ( have_posts() ) :
            the_post();
    ?>
            <article id="post-<?php the_ID(); ?>" <?php post_class(); ?>>
                <header class="dg-entry__header">
                    <?php the_title( '<h1 class="dg-entry__title">', '</h1>' ); ?>
                </header>
                <div class="entry-content dg-entry__body">
                    <?php the_content(); ?>
                </div>
            </article>
    <?php
        endwhile;

        // Pagination
        the_posts_pagination( array(
            'mid_size'  => 2,
            'prev_text' => '<span class="material-symbols-outlined">chevron_left</span>',
            'next_text' => '<span class="material-symbols-outlined">chevron_right</span>',
        ) );

    else :
    ?>
        <div class="dg-entry__empty">
            <h2 class="dg-entry__empty-title">
                <?php esc_html_e( 'Nothing Found', 'dragon-glow' ); ?>
            </h2>
            <p class="dg-entry__empty-copy">
                <?php esc_html_e( 'It seems we can\'t find what you\'re looking for.', 'dragon-glow' ); ?>
            </p>
            <a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="btn-primary">
                <?php esc_html_e( 'Return Home', 'dragon-glow' ); ?>
            </a>
        </div>
    <?php endif; ?>
</main>

<?php get_footer(); ?>
