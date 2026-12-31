<?php
/**
 * Document navigation. Both views share the same ordered section data.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

if ( empty( $args['sections'] ) ) {
	return;
}

$sections = array_values( $args['sections'] );
$prefix   = $args['prefix'] . '-toc';
?>
<div class="dg-document-toc dg-document-toc--mobile" id="<?php echo esc_attr( $args['mobile_id'] ); ?>" data-dg-toc data-dg-filter-toc-group>
	<button type="button" class="dg-document-toc__button" id="<?php echo esc_attr( $prefix ); ?>-btn"
		aria-haspopup="listbox" aria-expanded="false" aria-controls="<?php echo esc_attr( $prefix ); ?>-list" hidden>
		<span class="dg-document-toc__label" id="<?php echo esc_attr( $prefix ); ?>-label"><?php echo esc_html( $sections[0]['num'] . '. ' . $sections[0]['title'] ); ?></span>
		<span class="material-symbols-outlined dg-document-toc__icon" aria-hidden="true">expand_more</span>
	</button>
	<div class="dg-document-toc__panel" hidden>
		<ul class="dg-document-toc__list <?php echo esc_attr( $args['scrollbar'] ); ?>" id="<?php echo esc_attr( $prefix ); ?>-list" role="listbox" aria-label="<?php echo esc_attr( $args['label'] ); ?>" hidden>
			<?php foreach ( $sections as $i => $section ) : ?>
				<li class="dg-document-toc__item" id="<?php echo esc_attr( $prefix . '-opt-' . ( $i + 1 ) ); ?>" role="option" aria-selected="<?php echo 0 === $i ? 'true' : 'false'; ?>" data-dg-filter-toc>
					<a class="dg-document-toc__link" tabindex="-1" href="#<?php echo esc_attr( $section['id'] ); ?>"><?php echo esc_html( $section['num'] . '. ' . $section['title'] ); ?></a>
				</li>
			<?php endforeach; ?>
		</ul>
	</div>
</div>
<aside class="dg-document-toc dg-document-toc--desktop" data-dg-filter-toc-group>
	<nav class="dg-document-toc__nav" data-dg-filter-toc-group aria-label="<?php echo esc_attr( $args['label'] ); ?>">
		<?php if ( ! empty( $args['heading'] ) ) : ?>
			<p class="dg-document-toc__heading"><?php echo esc_html( $args['heading'] ); ?></p>
		<?php endif; ?>
		<?php foreach ( $sections as $i => $section ) : ?>
			<a class="dg-document-toc__nav-link<?php echo 0 === $i ? ' is-active' : ''; ?>" href="#<?php echo esc_attr( $section['id'] ); ?>" data-dg-filter-toc>
				<?php echo esc_html( $section['num'] . '. ' . $section['title'] ); ?>
			</a>
		<?php endforeach; ?>
	</nav>
</aside>
