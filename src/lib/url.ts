// Every internal link goes through url(), so the site works at a domain root (example.com/)
// or under a sub-path (username.github.io/blog/). The base comes from `base` in astro.config.mjs.
// Works in .astro files and in client scripts alike (Vite inlines import.meta.env.BASE_URL).

export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** url('/posts/') → '/blog/posts/'. External links, anchors and already-prefixed paths pass through. */
export function url(path = '/'): string {
	if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(path)) return path;
	const p = path.startsWith('/') ? path : '/' + path;
	if (BASE && (p === BASE || p.startsWith(BASE + '/'))) return p;
	return BASE + p;
}

/** The site-relative path of the current page, without the base: '/blog/posts/x/' → '/posts/x/'. */
export function stripBase(pathname: string): string {
	return BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname;
}
