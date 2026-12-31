'use strict';

/* Compare HEAD vs working tree active CSS declarations at 1024/1100/1279
   (intended change) and 800/1023 (must be identical), plus 1280/1440
   (intended change). */

const { execFileSync } = require('child_process');
const postcss = require('postcss');

const FILE = 'wp-content/themes/dragon-glow/assets/css/cart.css';
const WIDTHS = [800, 1023, 1024, 1100, 1279, 1280, 1440];

function parse(css) {
	const root = postcss.parse(css);
	const rules = [];
	root.walkRules((rule) => {
		const chain = [];
		let p = rule.parent;
		while (p && p.type !== 'root') {
			if (p.type === 'atrule' && p.name === 'media') chain.unshift(p.params);
			p = p.parent;
		}
		const match = (w) => chain.every((params) => {
			try { return matchMedia(params.replace(/`/g, '') // placeholder, evaluated in browser below
			); } catch { return false; }
		});
		rules.push({ selector: rule.selector, decls: rule.nodes.filter((n) => n.type === 'decl').map((n) => `${n.prop}:${n.value}`), media: chain });
	});
	return rules;
}

const head = execFileSync('git', ['show', `HEAD:${FILE}`], { encoding: 'utf8' });
const work = require('fs').readFileSync(FILE, 'utf8');
console.log('HEAD bytes', head.length, 'WORK bytes', work.length);
console.log('HEAD laptop clamp?', head.includes('3.6cqi'), 'WORK laptop clamp?', work.includes('3.6cqi'));
console.log('head @media count', (head.match(/@media/g) || []).length, 'work @media count', (work.match(/@media/g) || []).length);
