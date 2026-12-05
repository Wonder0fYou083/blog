# terminal blog

A fast, static, terminal-style blog for technical writing. Astro 7, Markdown, zero client frameworks.

```
guest@yourname:~/posts$ cat hello-world.md
```

- Every page is a shell prompt; the path in the prompt is a clickable breadcrumb
- A real command line: press `:` and type `ls`, `cd tags/c`, `grep cache`, `theme amber`
- Four colour themes (phosphor, amber, ice, paper), saved per visitor; follows the OS light/dark setting on first visit
- Syntax highlighting at build time, with file titles, copy buttons and diff tints
- KaTeX math, GitHub-style callouts, footnotes, tables, task lists
- `tree`-style table of contents that tracks where you are
- vim keys: `j`/`k`, `gg`/`G`, `g h|p|t|a`, `/` to grep, `?` for help
- RSS, sitemap, canonical URLs, a 404 that says `No such file or directory`
- Works without JavaScript: the shell, copy buttons and keys are layered on top of plain links

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:4321/blog/.

## Make it yours

1. **`src/config.ts`**: your handle (drawn as the big banner), name, bio, links, and where the site is deployed (`url`, `base`).
2. **`src/pages/about.md`**: your about page, plain Markdown.
3. **`public/favicon.svg`**: the tab icon.
4. Delete the three sample posts in `src/content/posts/` once you've read `hello-world.md`, which documents every Markdown feature.

## Writing a post

```bash
npm run new -- "Why my cache misses"
```

This creates `src/content/posts/why-my-cache-misses.md` as a draft. The file name becomes the URL (`/posts/why-my-cache-misses/`).

```yaml
---
title: 'Why my cache misses'
description: One sentence. Shown under the title, in lists, RSS and grep.
date: 2026-12-05
updated: 2026-12-09      # optional
tags: [performance, c]   # optional
draft: true              # visible in `npm run dev`, left out of the build
toc: false               # optional: hide the table of contents
---
```

Inside a post:

````md
```c title="main.c"       ← file name in the code frame
int main(void) { return 0; }
```

> [!TIP]                   ← also NOTE, IMPORTANT, WARNING, CAUTION
> Callouts use GitHub's syntax.

Inline math $O(n)$ and display math:

$$ \sum_{k=1}^{n} k = \frac{n(n+1)}{2} $$

Footnotes work too.[^1]

[^1]: Like this.
````

Images go in `public/images/` and are linked as `/images/name.png`.

## The shell

| Command | Does |
| :-- | :-- |
| `ls [-l] [path]` | list `posts/`, `tags/`, a tag, or `~` |
| `cd <dir>` | go to `~`, `posts`, `tags`, `tags/<tag>`, `..` |
| `cat <post>` | open a post (also `open`, `less`, `vim`) |
| `grep <text>` | search every line of every post; results jump to the match |
| `tags` | list tags with counts |
| `theme [name]` | list or switch themes |
| `crt` | scanlines and phosphor glow |
| `whoami`, `history`, `clear`, `exit` | what you'd expect |

Tab completes commands and paths, `↑`/`↓` walk history, `Esc` closes. The shell stays open when a command takes you to another page.

## Customising the look

- Colours: the four `[data-theme=…]` blocks at the top of `src/styles/global.css`. Syntax colours are mapped from the same variables, so a new theme recolours code too. Add the theme's name to `THEMES` in `src/config.ts`.
- Reading width, gutters, font size: the `:root` block in the same file (`--measure` is 72 characters).
- Post typography: `src/styles/prose.css`.
- Font: JetBrains Mono, self-hosted via Astro's font API in `astro.config.mjs`.

## Deploying

This repo deploys itself: every push to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes it to GitHub Pages at **https://wonder0fyou083.github.io/blog/**. Writing a post is just:

```bash
git add src/content/posts/my-post.md
git commit -m "New post: my post"
git push
```

The live site updates a minute or two later (watch it under the repo's **Actions** tab).

Where the site lives is set by two values in `src/config.ts`:

- `url`: the origin, e.g. `https://wonder0fyou083.github.io`
- `base`: the sub-path, e.g. `/blog` (use `''` for a domain root)

Every link goes through `url()` in `src/lib/url.ts`, and root-relative links inside posts (`/rss.xml`, `/images/x.png`) are prefixed automatically, so moving the site only means changing those two values.

To check a production build locally:

```bash
npm run build && npm run preview   # then open http://localhost:4321/blog/
```

## Project layout

```
src/
  config.ts              ← your details
  content/posts/*.md     ← your posts
  pages/                 ← routes: home, posts, tags, about, 404, rss, fs.json, search.json
  layouts/               ← Base (prompt, status line, shell), Page (Markdown pages)
  components/            ← Prompt, PostList, Toc, Head
  lib/markdown.mjs       ← code frames, callouts, table wrappers (build time)
  lib/banner.ts          ← turns your handle into the ASCII banner SVG
  scripts/terminal.ts    ← the command line and keyboard shortcuts
  scripts/ui.ts          ← themes, copy buttons, status line, TOC tracking
  styles/                ← global.css (themes, frame), prose.css (posts)
```

> If you edit `src/lib/markdown.mjs`, delete `node_modules/.astro` before rebuilding: Astro caches rendered Markdown.
