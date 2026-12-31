<?php
/**
 * Template Name: Accessibility Statement — Dragon Glow
 * Description: Editorial legal document layout with sticky sidebar nav + scroll spy.
 *              Hero (eyebrow + H1 + intro) + 10 section theo nội dung user cung cấp.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

get_header();

// JS guard sớm: ẩn phần tử sẽ animate cho tới khi JS chạy (tránh FOUC).
echo '<script>document.documentElement.classList.add(\'dg-js\');</script>';

// Tách data khỏi markup: nạp file data-accessibility-statement trước, gọi hàm bên trong template-parts.
require_once locate_template( 'template-parts/accessibility-statement/data-accessibility-statement.php' );
?>

<main class="dg-accessibility" id="main-content" data-dg-doc-scope>
	<div class="dg-accessibility-wrap">

		<!-- Hero Block -->
		<?php
		$hero_part = locate_template( 'template-parts/accessibility-statement/section-hero.php' );
		if ( $hero_part ) {
			require $hero_part;
		}
		?>

		<!-- Main Layout: Sidebar + Content -->
		<div class="dg-accessibility-layout">
			<?php
			get_template_part( 'template-parts/global/document-toc', null, array(
				'sections'  => dg_accessibility_toc_data(),
				'prefix'    => 'dg-a11y',
				'mobile_id' => 'dg-accessibility-toc-mobile',
				'label'     => __( 'Accessibility Statement sections', 'dragon-glow' ),
				'heading'   => __( 'Table of Contents', 'dragon-glow' ),
				'scrollbar' => 'dg-scrollbar--tablet',
			) );
			?>

			<!-- Main Content -->
			<div class="dg-accessibility-content">

				<?php
				$sections = array(
					'section-conformance'      => 'section-conformance.php',
					'section-measures'         => 'section-measures.php',
					'section-assessment'       => 'section-assessment.php',
					'section-feedback'         => 'section-feedback.php',
					'section-technical'        => 'section-technical.php',
					'section-limitations'      => 'section-limitations.php',
					'section-evaluation'       => 'section-evaluation.php',
					'section-third-party'      => 'section-third-party.php',
					'section-enforcement'      => 'section-enforcement.php',
					'section-revision-history' => 'section-revision-history.php',
				);

				foreach ( $sections as $key => $file ) {
					$part = locate_template( 'template-parts/accessibility-statement/' . $file );
					if ( $part ) {
						require $part;
					}
				}
				?>

			</div>
		</div>

	</div>
</main>

<?php get_footer(); ?>
