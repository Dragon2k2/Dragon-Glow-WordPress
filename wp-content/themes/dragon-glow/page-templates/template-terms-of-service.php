<?php
/**
 * Template Name: Terms of Service — Dragon Glow
 * Description: Editorial legal document layout with sticky sidebar nav + scroll spy.
 *
 * Data is sourced from template-parts/terms-of-service/data-terms-of-service.php.
 * Sections are rendered via section-section.php; layout uses template-parts/global/document-hero.php
 * + global/document-toc.php.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

get_header();

// JS guard sớm: ẩn phần tử sẽ animate cho tới khi JS chạy (tránh FOUC).
echo '<script>document.documentElement.classList.add(\'dg-js\');</script>';

// Tách data khỏi markup: nạp file data trước, gọi hàm bên trong template-parts.
require_once locate_template( 'template-parts/terms-of-service/data-terms-of-service.php' );

$sections = dg_terms_of_service_sections_data();
?>

<main class="dg-terms" id="main-content" data-dg-doc-scope>
	<div class="dg-terms-wrap">

		<?php
		get_template_part( 'template-parts/global/document-hero', null, array(
			'prefix'             => 'dg-terms',
			'hero'               => dg_terms_of_service_hero_data(),
			'search_empty'       => dg_terms_of_service_search_empty_data(),
			'search_label'       => __( 'Search the terms of service', 'dragon-glow' ),
			'search_placeholder' => __( 'Search terms sections', 'dragon-glow' ),
		) );
		?>

		<div class="dg-terms-layout">
			<?php
			get_template_part( 'template-parts/global/document-toc', null, array(
				'sections'  => $sections,
				'prefix'    => 'dg-terms',
				'mobile_id' => 'dg-terms-toc-mobile',
				'label'     => __( 'Terms of Service sections', 'dragon-glow' ),
				'heading'   => __( 'Table of Contents', 'dragon-glow' ),
				'scrollbar' => 'dg-scrollbar--compact',
			) );
			?>

			<div class="dg-terms-content">
				<?php
				$section_part = locate_template( 'template-parts/terms-of-service/section-section.php' );
				foreach ( $sections as $section ) {
					if ( $section_part ) {
						$id    = $section['id'];
						$num   = $section['num'];
						$title = $section['title'];
						$body  = $section['body'] ?? '';
						include $section_part;
					}
				}
				?>
			</div>
		</div>

	</div>
</main>

<?php get_footer(); ?>
