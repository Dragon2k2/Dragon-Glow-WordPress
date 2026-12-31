<?php
/**
 * Dragon Glow — Accessibility Statement data
 *
 * Cung cấp dữ liệu tĩnh cho trang Accessibility. Mỗi phần có
 * apply_filters() để theme con / plugin mở rộng mà không phải edit template.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

/** Navigation labels in the order of the document's section anchors. */
function dg_accessibility_toc_data(): array {
	$titles = array(
		__( 'Our commitment', 'dragon-glow' ),
		__( 'Conformance status', 'dragon-glow' ),
		__( 'Measures we take', 'dragon-glow' ),
		__( 'Accessibility features of this site', 'dragon-glow' ),
		__( 'Known limitations', 'dragon-glow' ),
		__( 'Compatibility', 'dragon-glow' ),
		__( 'Technical specifications', 'dragon-glow' ),
		__( 'How we assess accessibility', 'dragon-glow' ),
		__( 'Feedback and contact', 'dragon-glow' ),
		__( 'Formal complaints', 'dragon-glow' ),
	);
	$sections = array();
	foreach ( $titles as $index => $title ) {
		$number     = $index + 1;
		$sections[] = array( 'id' => 'section-' . $number, 'num' => $number, 'title' => $title );
	}
	return (array) apply_filters( 'dg_accessibility_toc_data', $sections );
}

/**
 * Hero — eyebrow + H1 + intro. Bản nội dung mới không kèm "Last updated".
 *
 * @return array{eyebrow: string, title: string, intro: string}
 */
function dg_accessibility_hero_data(): array {
	$data = array(
		'eyebrow' => __( 'Accessibility', 'dragon-glow' ),
		'title'   => __( 'Accessibility Statement', 'dragon-glow' ),
		'intro'   => __( 'We believe everyone should be able to browse, learn, and shop with ease. Accessibility is part of how we build and maintain this website, not an afterthought. We review and improve it over time.', 'dragon-glow' ),
	);

	/**
	 * Lọc dữ liệu hero trước khi render.
	 *
	 * @param array $data Mảng với key `eyebrow`, `title`, `intro`.
	 */
	return (array) apply_filters( 'dg_accessibility_hero_data', $data );
}

/**
 * Copy for the "no section matches" card under the search bar.
 *
 * The card sits on this page, so it points at the inbox this page publishes in
 * its own "Feedback and contact" section — `accessibility@`, never the general
 * concierge, which would send an accessibility report to the wrong queue. The
 * action opens Gmail compose in a new tab (not a `mailto:` handler): a reader who
 * needs an accessibility fix should not be dropped into an unconfigured mail
 * client and lose their place.
 *
 * @return array{text: string, action_label: string, action_subject: string, action_url: string}
 */
function dg_accessibility_search_empty_data(): array {
	$email   = 'accessibility@dragonglows.page.gd';
	$subject = __( 'Accessibility feedback', 'dragon-glow' );

	$data = array(
		'text'           => __( 'No section matches those words. Try another search — or write to our accessibility team and we will help you find what you need.', 'dragon-glow' ),
		'action_label'   => __( 'Email the accessibility team', 'dragon-glow' ),
		'action_subject' => $subject,
		'action_url'     => dg_compose_gmail_url( $email, $subject ),
	);

	/**
	 * Lọc copy của card empty state trước khi render.
	 *
	 * @param array $data Mảng với key `text`, `action_label`, `action_subject`, `action_url`.
	 */
	return (array) apply_filters( 'dg_accessibility_search_empty_data', $data );
}

/**
 * 5 biện pháp hỗ trợ accessibility của section 3.
 *
 * @return array<int, string>
 */
function dg_accessibility_measures_data(): array {
	$measures = array(
		__( 'Consider accessibility when we design and build new pages.', 'dragon-glow' ),
		__( 'Use semantic HTML and ARIA roles to convey structure and meaning.', 'dragon-glow' ),
		__( 'Test keyboard navigation and visible focus on interactive elements.', 'dragon-glow' ),
		__( 'Respect the operating system setting for reduced motion.', 'dragon-glow' ),
		__( 'Review colour contrast and text sizing.', 'dragon-glow' ),
	);

	/**
	 * Lọc danh sách biện pháp trước khi render.
	 *
	 * @param array $measures Mảng 5 chuỗi biện pháp.
	 */
	return (array) apply_filters( 'dg_accessibility_measures_data', $measures );
}

/**
 * 7 tính năng accessibility của website (section 4).
 *
 * @return array<int, string>
 */
function dg_accessibility_features_data(): array {
	$features = array(
		__( 'Semantic HTML structure with clear headings and landmarks.', 'dragon-glow' ),
		__( 'ARIA labels and roles on menus, accordions, and interactive controls.', 'dragon-glow' ),
		__( 'Full keyboard navigation, with a visible focus outline on every interactive element.', 'dragon-glow' ),
		__( 'Reduced-motion support: when your device requests reduced motion, animations are turned off and content still appears.', 'dragon-glow' ),
		__( 'Descriptive alternative text for meaningful images.', 'dragon-glow' ),
		__( 'Screen-reader-only text that adds context where the visual layout alone is not enough.', 'dragon-glow' ),
		__( 'A responsive layout that supports zoom and reflow without loss of content.', 'dragon-glow' ),
	);

	/**
	 * Lọc danh sách tính năng trước khi render.
	 *
	 * @param array $features Mảng 7 chuỗi tính năng.
	 */
	return (array) apply_filters( 'dg_accessibility_features_data', $features );
}

/**
 * 3 hạn chế đã biết (section 5).
 *
 * @return array<int, string>
 */
function dg_accessibility_limitations_data(): array {
	$limits = array(
		__( 'A few third-party components, such as embedded payment or shipping widgets, may not fully meet the standard; these are controlled by their providers.', 'dragon-glow' ),
		__( 'Some older content and images may lack complete alternative text; we are reviewing them.', 'dragon-glow' ),
		__( 'Certain complex interactions are still being refined for assistive technology.', 'dragon-glow' ),
	);

	/**
	 * Lọc danh sách hạn chế trước khi render.
	 *
	 * @param array $limits Mảng 3 chuỗi hạn chế.
	 */
	return (array) apply_filters( 'dg_accessibility_limitations_data', $limits );
}

/**
 * Thông tin liên hệ cho section 9 "Feedback and Contact".
 *
 * Mỗi phần tử gồm label (in đậm) và value; nếu có `href` sẽ wrap value trong <a>.
 *
 * @return array<int, array{label: string, value: string, href?: string}>
 */
function dg_accessibility_contact_data(): array {
	$contact = array(
		array(
			'label' => __( 'Email:', 'dragon-glow' ),
			'value' => 'accessibility@dragonglows.page.gd',
			'href'  => 'mailto:accessibility@dragonglows.page.gd',
		),
		array(
			'label' => __( 'Customer care:', 'dragon-glow' ),
			'value' => 'concierge@dragonglows.page.gd',
			'href'  => 'mailto:concierge@dragonglows.page.gd',
		),
		array(
			'label' => __( 'Postal:', 'dragon-glow' ),
			'value' => 'Dragon Glow, Inc., 215 Mercer Street, Suite 400, New York, NY 10012, United States',
		),
	);

	/**
	 * Lọc thông tin liên hệ trước khi render.
	 *
	 * @param array $contact Mảng 3 phần tử `label`/`value` (và tuỳ chọn `href`).
	 */
	return (array) apply_filters( 'dg_accessibility_contact_data', $contact );
}

/**
 * 4 công nghệ chính phụ thuộc cho accessibility (section 7).
 *
 * @return array<int, string>
 */
function dg_accessibility_tech_data(): array {
	$tech = array(
		'HTML',
		'CSS',
		'JavaScript',
		'WAI-ARIA',
	);

	/**
	 * Lọc danh sách công nghệ trước khi render.
	 *
	 * @param array $tech Mảng 4 chuỗi công nghệ.
	 */
	return (array) apply_filters( 'dg_accessibility_tech_data', $tech );
}