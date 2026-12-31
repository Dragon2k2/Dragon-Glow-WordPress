/**
 * Dragon Glow — Shared currency formatting contract from PHP.
 *
 * @package Dragon_Glow
 */
(function () {
	'use strict';
	const config = window.dgMoneyConfig;
	if (!config) return;
	const formatter = new Intl.NumberFormat(config.locale, {
		style: 'currency',
		currency: config.currency,
		minimumFractionDigits: config.decimals,
		maximumFractionDigits: config.decimals,
		trailingZeroDisplay: 'stripIfInteger'
	});
	window.DGMoney = {
		format: function (amount, fromBase) {
			return formatter.format(Number(amount) * (fromBase ? config.rate : 1));
		}
	};
})();
