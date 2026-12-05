// Small rehype plugins and a Shiki transformer that give Markdown its terminal look.
// They run at build time, so the HTML ships finished and nothing shifts on load.
import { visit, SKIP } from 'unist-util-visit';

const el = (tagName, properties = {}, children = []) => ({ type: 'element', tagName, properties, children });
const text = (value) => ({ type: 'text', value });

/**
 * Shiki transformer: ```ts title="src/main.ts"  →  data-title on the <pre>.
 */
export const shikiCodeTitle = {
	name: 'code-title',
	pre(node) {
		const raw = this.options.meta?.__raw ?? '';
		const m = raw.match(/(?:title|file)=(?:"([^"]+)"|'([^']+)'|(\S+))/);
		if (m) node.properties['data-title'] = m[1] ?? m[2] ?? m[3];
	},
	line(node, line) {
		// tint added / removed lines in ```diff blocks
		if (this.options.lang !== 'diff') return;
		const text = this.source.split('\n')[line - 1] ?? '';
		if (text.startsWith('+')) this.addClassToHast(node, 'diff-add');
		else if (text.startsWith('-')) this.addClassToHast(node, 'diff-del');
	},
};

/**
 * Wrap every highlighted <pre> in a frame with a title bar and a copy button:
 *
 *   ┌ main.c ─────────────────────── c · copy ┐
 *   │ ...                                     │
 */
export function rehypeCodeFrame() {
	return (tree) => {
		visit(tree, 'element', (node, index, parent) => {
			if (node.tagName !== 'pre' || !parent || index == null) return;
			const cls = [].concat(node.properties?.className ?? node.properties?.class ?? []).join(' ');
			if (!cls.includes('astro-code')) return;

			const lang = node.properties.dataLanguage ?? node.properties['data-language'] ?? '';
			const title = node.properties['data-title'];
			const shownLang = lang === 'plaintext' || lang === 'text' ? 'txt' : lang;

			const bar = el('div', { className: ['code-bar'] }, [
				el('span', { className: ['code-title'] }, [text(title ?? shownLang ?? '')]),
				el('span', { className: ['code-meta'] }, [
					...(title && shownLang ? [el('span', { className: ['code-lang'] }, [text(shownLang)])] : []),
					el('button', { type: 'button', className: ['code-copy'], hidden: true, 'aria-label': 'Copy code to clipboard' }, [text('copy')]),
				]),
			]);

			parent.children[index] = el('figure', { className: ['code-frame'], 'data-lang': lang }, [bar, node]);
			return [SKIP, index + 1];
		});
	};
}

/**
 * GitHub-style alerts:
 *   > [!NOTE]
 *   > text
 * Supported: NOTE, TIP, IMPORTANT, WARNING, CAUTION.
 */
const CALLOUTS = { NOTE: 'note', TIP: 'tip', IMPORTANT: 'important', WARNING: 'warning', CAUTION: 'caution' };
export function rehypeCallouts() {
	return (tree) => {
		visit(tree, 'element', (node) => {
			if (node.tagName !== 'blockquote') return;
			const p = node.children.find((c) => c.type === 'element');
			if (!p || p.tagName !== 'p') return;
			const first = p.children[0];
			if (!first || first.type !== 'text') return;
			const m = first.value.match(/^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i);
			if (!m) return;
			const kind = CALLOUTS[m[1].toUpperCase()];
			first.value = first.value.slice(m[0].length);
			if (!first.value) p.children.shift();
			// drop a leading <br> left behind by "[!NOTE]\n"
			if (p.children[0]?.tagName === 'br') p.children.shift();
			if (p.children.length === 0) node.children.splice(node.children.indexOf(p), 1);
			node.tagName = 'aside';
			node.properties = { className: ['callout', `callout-${kind}`] };
			node.children.unshift(el('p', { className: ['callout-title'] }, [text(kind)]));
		});
	};
}

/** Tables scroll sideways on their own instead of breaking the page width. */
export function rehypeTableWrap() {
	return (tree) => {
		visit(tree, 'element', (node, index, parent) => {
			if (node.tagName !== 'table' || !parent || index == null) return;
			parent.children[index] = el('div', { className: ['table-wrap'], tabIndex: 0, role: 'region', 'aria-label': 'Table' }, [node]);
			return [SKIP, index + 1];
		});
	};
}

/**
 * Prefix root-relative links and images in posts with the site's base path, so a post can
 * write [rss](/rss.xml) or ![x](/images/x.png) and still work at username.github.io/blog/.
 * Handles Markdown links/images and raw HTML (<img src="/…">) alike.
 */
export function rehypeBasePath({ base = '' } = {}) {
	const prefix = base.replace(/\/+$/, '');
	const fix = (v) => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.startsWith(prefix + '/') ? prefix + v : v);
	return (tree) => {
		if (!prefix) return;
		visit(tree, (node) => {
			if (node.type === 'element') {
				for (const attr of ['href', 'src']) if (attr in node.properties) node.properties[attr] = fix(node.properties[attr]);
			} else if (node.type === 'raw') {
				node.value = node.value.replace(/\b(href|src)=(["'])(\/(?!\/)[^"']*)\2/g, (m, a, q, v) => `${a}=${q}${fix(v)}${q}`);
			}
		});
	};
}
