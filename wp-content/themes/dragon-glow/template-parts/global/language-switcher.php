<?php
/**
 * Dragon Glow — Accessible English/German language disclosure.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;
?>
<details class="dg-language" data-dg-language>
	<summary class="dg-language-switch" aria-label="<?php echo esc_attr( 'de' === dg_language() ? 'Sprache auswählen' : 'Choose language' ); ?>">
		<img class="dg-language-switch__flag"
			src="<?php echo esc_url( get_theme_file_uri( 'assets/images/flags/' . ( 'de' === dg_language() ? 'de' : 'gb' ) . '.svg' ) ); ?>"
			width="30" height="20" alt="" aria-hidden="true" />
		<span class="dg-language-switch__label"><?php echo esc_html( 'de' === dg_language() ? 'DE' : 'EN' ); ?></span>
		<span class="dg-language-switch__name"><?php echo esc_html( 'de' === dg_language() ? 'Deutsch' : 'English' ); ?></span>
		<span class="material-symbols-outlined dg-language-switch__chevron" aria-hidden="true">expand_more</span>
	</summary>
	<nav class="dg-language__panel" aria-label="<?php echo esc_attr( 'de' === dg_language() ? 'Sprache' : 'Language' ); ?>">
		<a class="dg-language__option" href="<?php echo esc_url( dg_language_switch_url( 'en' ) ); ?>" lang="en" hreflang="en"<?php if ( 'en' === dg_language() ) : ?> aria-current="true"<?php endif; ?>>
			<img class="dg-language-switch__flag" src="<?php echo esc_url( get_theme_file_uri( 'assets/images/flags/gb.svg' ) ); ?>" width="30" height="20" alt="" />
			<span class="dg-language__text"><span class="dg-language__name">English</span><span class="dg-language__code">EN</span></span>
			<?php if ( 'en' === dg_language() ) : ?><span class="dg-language__check" aria-hidden="true">✓</span><?php endif; ?>
		</a>
		<a class="dg-language__option" href="<?php echo esc_url( dg_language_switch_url( 'de' ) ); ?>" lang="de" hreflang="de"<?php if ( 'de' === dg_language() ) : ?> aria-current="true"<?php endif; ?>>
			<img class="dg-language-switch__flag" src="<?php echo esc_url( get_theme_file_uri( 'assets/images/flags/de.svg' ) ); ?>" width="30" height="20" alt="" />
			<span class="dg-language__text"><span class="dg-language__name">Deutsch</span><span class="dg-language__code">DE</span></span>
			<?php if ( 'de' === dg_language() ) : ?><span class="dg-language__check" aria-hidden="true">✓</span><?php endif; ?>
		</a>
	</nav>
</details>
