<?php
/**
 * Header account disclosure for authenticated customers.
 *
 * @package Dragon_Glow
 */

defined( 'ABSPATH' ) || exit;

$account = dg_nav_account_data();
?>
<details class="dg-nav-account" data-dg-nav-account>
	<summary class="dg-nav-account__trigger" aria-label="<?php echo esc_attr( sprintf( __( 'Account: %s', 'dragon-glow' ), $account['name'] ) ); ?>" aria-controls="dg-nav-account-panel">
		<span class="dg-nav-account__avatar" aria-hidden="true"><?php echo esc_html( $account['initial'] ); ?></span>
		<span class="dg-nav-account__name"><?php echo esc_html( $account['name'] ); ?></span>
		<span class="material-symbols-outlined dg-nav-account__chevron" aria-hidden="true">expand_more</span>
	</summary>
	<div class="dg-nav-account__panel" id="dg-nav-account-panel">
		<?php foreach ( $account['items'] as $item ) : ?>
		<a class="dg-nav-account__item" href="<?php echo esc_url( $item['url'] ); ?>">
			<span class="material-symbols-outlined" aria-hidden="true"><?php echo esc_html( $item['icon'] ); ?></span>
			<span><?php echo esc_html( $item['label'] ); ?></span>
		</a>
		<?php endforeach; ?>
		<a class="dg-nav-account__item dg-nav-account__item--logout" href="<?php echo esc_url( $account['logout'] ); ?>" data-dg-signout aria-haspopup="dialog">
			<span class="material-symbols-outlined" aria-hidden="true">logout</span>
			<span><?php esc_html_e( 'Sign out', 'dragon-glow' ); ?></span>
		</a>
	</div>
</details>
