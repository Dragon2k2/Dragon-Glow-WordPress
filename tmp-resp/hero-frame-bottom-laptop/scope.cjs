/* Reconstruct the pre-edit home.css by reversing exactly the three edits this
   task made, then prove that everything OUTSIDE the 1024–1279px @media block is
   byte-identical. That is the structural guarantee that no other tier changed.
   (A git-HEAD comparison is useless here: this file carries unrelated
   uncommitted work.) */
const fs = require('fs');

const PATH = 'wp-content/themes/dragon-glow/assets/css/home.css';
// The file is CRLF; the expectations below are written with LF, so normalise
// for the comparison only (nothing is written back).
const cur = fs.readFileSync(PATH, 'utf8').replace(/\r\n/g, '\n');

const EDITS = [
	// 1) copy/visual align-self split
	[
		`    /* The copy column is pinned to the row's top edge, so the badge pill's top
       border and the product frame's top border share one line (the frame is
       anchored to the top of its column, below). The copy column was still
       centre-aligned, and once the compact CTA row shortened it below the
       fixed 650px frame height, centring dragged the whole copy block DOWN —
       measured 7.8px at 1024px and 22.5px at 1100px, i.e. the badge fell BELOW
       the frame top. The visual column stretches instead (see below), which
       starts it on the same line. */
    .dg-home-hero .dg-home-hero__copy {
        align-self: start;
    }`,
		`    /* Both columns pinned to the row's top edge, so the badge pill's top
       border and the product frame's top border share one line. The visual
       column was already \`start\`; the copy column was still centre-aligned,
       and once the compact CTA row shortened it below the fixed 650px frame
       height, centring dragged the whole copy block DOWN — measured 7.8px at
       1024px and 22.5px at 1100px, i.e. the badge fell BELOW the frame top. */
    .dg-home-hero .dg-home-hero__copy,
    .dg-home-hero .dg-home-hero__visual {
        align-self: start;
    }`,
	],
	// 2) visual column: drop positioning context + stretch
	[
		`    .dg-home-hero .dg-home-hero__visual {
        /* Reserve space for the orb overhang and keep it clear of the viewport edge. */
        width: calc(100% - var(--hero-visual-inset-laptop));
        justify-self: start;

        /* The visual column is now the positioning context for the frame
           (see below) and must carry the copy column's height. */
        position: relative;
        align-self: stretch;
    }`,
		`    .dg-home-hero .dg-home-hero__visual {
        /* Reserve space for the orb overhang and keep it clear of the viewport edge. */
        width: calc(100% - var(--hero-visual-inset-laptop));
        justify-self: start;
    }`,
	],
	// 3) frame: back to the fixed height, in flow
	[
		`    /* Frame bottom sits on the glyph foot of "Continuous Lipid Hydration",
       matching the desktop tier. Two things make the in-flow version
       impossible here:

       1. \`aspect-[4/5]\` (Tailwind) derives a height from the column width, so
          an in-flow frame OUT-VOTES the copy column when the row is sized and
          pins it ~100px taller than the text at 1100–1279px (measured: the
          frame ended 76px below the label foot in English at 1279px).
       2. The old fixed 650px height made the frame ignore the copy column
          entirely — measured −83px in German at 1024px, +102px in English at
          1279px.

       Taking the frame out of flow (\`position: absolute\`) keeps the row sized
       purely by the copy column, and \`100%\` resolves against that column, so
       the frame ends exactly where the copy block ends. \`height\` overrides the
       aspect ratio for the same reason documented at the desktop tier, and the
       \`<img>\` (\`object-fit: cover\`) re-crops instead of distorting.
       \`left: 50% / translateX(-50%)\` preserves the column's centring now that
       the frame no longer participates in its flex layout. */
    .dg-home-hero .dg-home-hero__product-frame {
        position: absolute;
        top: 0;
        left: 50%;
        transform: translateX(-50%);
        /* Laptop-specific trim: this tier's stats row is 2 lines tall, so its
           trailing half-leading differs from desktop (see the token). */
        height: calc(100% - var(--hero-frame-bottom-trim-laptop));
    }`,
		`    /* Preserve the full-size desktop frame height while retaining the narrower column. */
    .dg-home-hero .dg-home-hero__product-frame {
        height: var(--hero-frame-height-laptop);
    }`,
	],
];

let pre = cur;
for (const [now, before] of EDITS) {
	if (!pre.includes(now)) {
		console.error('REVERT FAILED — current text not found for an edit:\n' + now.slice(0, 120) + '…');
		process.exit(1);
	}
	pre = pre.replace(now, before);
}

function split(css) {
	const lines = css.split('\n');
	const start = lines.findIndex((l) => l.trim().startsWith('@media (min-width: 1024px) and (max-width: 1279px)'));
	let depth = 0;
	let end = -1;
	for (let i = start; i < lines.length; i++) {
		for (const ch of lines[i]) {
			if (ch === '{') depth++;
			else if (ch === '}') {
				depth--;
				if (depth === 0) {
					end = i;
					break;
				}
			}
		}
		if (end >= 0) break;
	}
	return { before: lines.slice(0, start).join('\n'), block: lines.slice(start, end + 1).join('\n'), after: lines.slice(end + 1).join('\n') };
}

const A = split(cur);
const B = split(pre);
const cmp = (name, x, y) => {
	const ok = x === y;
	console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${ok ? 'byte-identical' : 'DIFFERS'}`);
	return ok;
};

console.log(`laptop block: pre-edit ${B.block.split('\n').length} lines → now ${A.block.split('\n').length} lines`);
const ok1 = cmp('everything BEFORE the laptop block', A.before, B.before);
const ok2 = cmp('everything AFTER the laptop block', A.after, B.after);
console.log(`\n${ok1 && ok2 ? 'SCOPE OK — the only CSS that changed is inside the 1024–1279px block' : 'SCOPE VIOLATION'}`);
process.exit(ok1 && ok2 ? 0 : 1);
