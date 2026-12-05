// Turns figlet "ANSI Shadow" text into a crisp SVG, at build time.
// Fonts draw block and box-drawing glyphs with hairline seams between cells; an SVG drawn
// like a terminal's own box renderer has none, and scales to any width.
import figlet from 'figlet';

const W = 6; // cell width
const H = 12; // cell height (terminal cells are about 1:2)
const D = 1.5; // gap between the two strokes of a double line
const T = 1.1; // stroke width

export function bannerSvg(text: string) {
	const art = figlet
		.textSync(text, { font: 'ANSI Shadow' })
		.split('\n')
		.map((l) => l.replace(/\s+$/, ''));
	while (art.length && !art[art.length - 1]) art.pop();
	const cols = Math.max(...art.map((l) => [...l].length));
	const rows = art.length;

	const blocks: string[] = [];
	const lines: string[] = [];
	art.forEach((line, r) => {
		const chars = [...line];
		const y = r * H;
		const cy = y + H / 2;
		for (let c = 0; c < chars.length; c++) {
			const ch = chars[c];
			const x = c * W;
			const cx = x + W / 2;
			if (ch === '█') {
				// merge runs of blocks into one rectangle
				let end = c;
				while (chars[end + 1] === '█') end++;
				blocks.push(`M${x} ${y}h${(end - c + 1) * W}v${H}h${-(end - c + 1) * W}z`);
				c = end;
				continue;
			}
			const hl = (yy: number, x1: number, x2: number) => lines.push(`M${x1} ${yy}H${x2}`);
			const vl = (xx: number, y1: number, y2: number) => lines.push(`M${xx} ${y1}V${y2}`);
			const [l, r_, t, b] = [x, x + W, y, y + H];
			switch (ch) {
				case '═':
					hl(cy - D, l, r_);
					hl(cy + D, l, r_);
					break;
				case '║':
					vl(cx - D, t, b);
					vl(cx + D, t, b);
					break;
				case '╗':
					hl(cy - D, l, cx + D), vl(cx + D, cy - D, b);
					hl(cy + D, l, cx - D), vl(cx - D, cy + D, b);
					break;
				case '╔':
					hl(cy - D, cx - D, r_), vl(cx - D, cy - D, b);
					hl(cy + D, cx + D, r_), vl(cx + D, cy + D, b);
					break;
				case '╝':
					hl(cy + D, l, cx + D), vl(cx + D, t, cy + D);
					hl(cy - D, l, cx - D), vl(cx - D, t, cy - D);
					break;
				case '╚':
					hl(cy + D, cx - D, r_), vl(cx - D, t, cy + D);
					hl(cy - D, cx + D, r_), vl(cx + D, t, cy - D);
					break;
			}
		}
	});

	const vw = cols * W;
	const vh = rows * H;
	const svg =
		`<svg class="banner-svg" viewBox="-1 -1 ${vw + 2} ${vh + 2}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">` +
		`<path class="banner-shadow" d="${lines.join('')}" fill="none" stroke-width="${T}" stroke-linecap="square"/>` +
		`<path class="banner-block" d="${blocks.join('')}"/>` +
		`</svg>`;
	return { svg, cols, rows };
}
