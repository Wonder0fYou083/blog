// ─────────────────────────────────────────────────────────────
//  Everything personal lives here. Edit this file first.
// ─────────────────────────────────────────────────────────────

export const SITE = {
	/** Your handle. Shown as the big ASCII banner on the home page and as the prompt's hostname. Keep it short (≤ 10 chars looks best). */
	handle: 'botkw',
	/** Your real name, used in <title>, RSS and the footer. */
	author: 'botkw',
	/** Site title used in <title> and the RSS feed. */
	title: 'botkw',
	/** One sentence. Used for meta description, RSS and under the banner. */
	description: 'Notes on systems, performance, and the things I had to learn the hard way.',
	/** A short paragraph for the home page `whoami`. */
	bio: 'You can call me Kev. I\'m a math and comp sci major undergraduate student @ UC San Diego. I\'m interested in agent infrastruture, agent harness development, inference engineering, and algorithms. I\'m currently building my own swe-agent referring to Claude Code\'s design. I plan to implement a self-attention + MLP in C++ next. I practice on Codeforces and solve problems in NOIP and other competitive programming contests.',
	/** Where the site is deployed: the origin only, no path. RSS, sitemap and canonical URLs need this. */
	url: 'https://wonder0fyou083.github.io',
	/** Sub-path the site lives under: '' for a domain root, '/blog' for username.github.io/blog/. */
	base: '/blog',
	/** The user name the visitor gets in the prompt: guest@yourname:~$ */
	visitor: 'guest',
	/** Links shown on the home page and in `whoami`. Delete what you don't use. */
	links: [
		// { label: 'github', href: 'https://github.com/<you>' },
		// { label: 'email', href: 'mailto:<you>@example.com' },
		{ label: 'website', href: 'https://wonder0fyou083.github.io/' },
		{ label: 'rss', href: '/rss.xml' },
	],
	/** How many posts the home page lists. */
	homePosts: 6,
	/** Words per minute for the reading-time estimate. Technical prose is slow. */
	wpm: 220,
	/** Theme for first-time visitors ('auto' follows the OS light/dark setting). Visitors can still switch with `theme`. */
	defaultTheme: 'phosphor' as 'auto' | ThemeName,
};

export const THEMES = ['phosphor', 'amber', 'ice', 'paper'] as const;
export type ThemeName = (typeof THEMES)[number];
