<!DOCTYPE html>
<html class="dg-scrollbar" <?php language_attributes(); ?>>
<head>
    <meta charset="<?php bloginfo( 'charset' ); ?>">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="profile" href="https://gmpg.org/xfn/11">
    <?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>

<!-- Decorative Blobs (fixed, z-index -1) -->
<div class="ethereal-blob dg-site__warm-glow"></div>
<div class="ethereal-blob dg-site__cool-glow"></div>

<!-- Skip to content link for accessibility -->
<a href="#main-content" class="dg-site__skip-link">
    <?php esc_html_e( 'Skip to content', 'dragon-glow' ); ?>
</a>

<?php get_template_part( 'template-parts/global/announcement-bar' ); ?>
<?php get_template_part( 'template-parts/global/header-nav' ); ?>

<main id="main-content">
