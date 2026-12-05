---
title: 'Hello, world: how this blog works'
description: A field guide to writing posts here. Every Markdown feature the site supports, in one page.
date: 2026-12-05
tags: [meta, markdown]
---

> [!NOTE]
> This is a sample post. Keep it as a reference while you write, then delete `src/content/posts/hello-world.md` when you no longer need it.

Every post is one Markdown file in `src/content/posts/`. The file name becomes the URL, so `hello-world.md` is served at `/posts/hello-world/`. Save the file and the dev server reloads the page.

## Frontmatter

Each file starts with a small block of YAML:

```yaml title="src/content/posts/my-post.md"
---
title: 'A title that fits on two lines'
description: One sentence. Shown under the title, in lists, RSS and search results.
date: 2026-12-05
updated: 2026-12-09   # optional
tags: [c, performance] # optional
draft: true            # optional: visible in dev, left out of the build
toc: false             # optional: hide the table of contents
---
```

The title and description are required; the build fails with a clear message if either is missing.

## Text

Paragraphs are separated by a blank line. You get **bold**, *italic*, ~~strikethrough~~, `inline code`, [links](https://example.com) and <kbd>Ctrl</kbd> + <kbd>C</kbd> keys. A line that's long enough to wrap keeps its rhythm, because the body is set at 72 characters per line with generous leading, which is about as wide as a column can get before your eyes lose their place.

### Lists

- Unordered lists use a dash
- They nest:
  - two spaces of indentation
  - for the next level
- Back to the top

1. Ordered lists count for you
2. Even when the source says `1.` every time
3. Like this

- [x] Task lists work
- [ ] And render as checkboxes

### Quotes

> Programs must be written for people to read, and only incidentally for machines to execute.
>
> Harold Abelson

## Code

Fenced code blocks are highlighted at build time, so no JavaScript is needed to see colours. Name the language after the backticks, and add `title="…"` to show a file name in the frame:

```rust title="src/main.rs"
use std::collections::HashMap;

fn word_count(text: &str) -> HashMap<&str, usize> {
    let mut counts = HashMap::new();
    for word in text.split_whitespace() {
        *counts.entry(word).or_insert(0) += 1;
    }
    counts
}
```

Without a title, the frame shows the language:

```python
def fib(n: int) -> int:
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a
```

Long lines scroll inside the frame instead of stretching the page:

```bash
curl -sSL https://api.github.com/repos/withastro/astro/releases/latest | jq -r '.tag_name, .published_at, (.assets | length | tostring) + " assets"'
```

Diffs are useful for showing a change:

```diff
 fn main() {
-    println!("hello");
+    println!("hello, world");
 }
```

Every block has a **copy** button in its top-right corner.

## Callouts

GitHub's alert syntax works. Write a quote whose first line is `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]`:

```md
> [!TIP]
> Press `/` on any page to grep every post.
```

> [!TIP]
> Press `/` on any page to grep every post.

> [!WARNING]
> Drafts are visible in `npm run dev`. Check the `draft` flag before you deploy.

> [!CAUTION]
> `rm -rf` does not ask twice.

## Tables

| Shortcut | Where | Does |
| :-- | :-- | :-- |
| <kbd>:</kbd> | anywhere | open the shell |
| <kbd>/</kbd> | anywhere | grep every post |
| <kbd>j</kbd> <kbd>k</kbd> | lists | move the selection |
| <kbd>g</kbd> <kbd>g</kbd> / <kbd>G</kbd> | anywhere | top / bottom |
| <kbd>t</kbd> | anywhere | next colour theme |

Wide tables scroll sideways on a phone.

## Math

Inline math goes between single dollar signs, like $O(n \log n)$, and display math between double ones:

$$
\sum_{k=1}^{n} k^2 = \frac{n(n+1)(2n+1)}{6}
$$

Math is rendered to HTML with KaTeX at build time.

## Images

Put images in `public/images/` and link them from the root:

![The site's prompt, drawn as an SVG](/images/hello/prompt.svg)

Or write a `<figure>` by hand when you want a caption:

<figure>
  <img src="/images/hello/prompt.svg" alt="The site's prompt, drawn as an SVG" />
  <figcaption>A figure with a caption.</figcaption>
</figure>

## Footnotes

Footnotes collect at the bottom of the post.[^1] Click the number to jump down and the arrow to come back.

---

That's everything. Delete this file, write your first post, and run `npm run build`.

[^1]: Like this one.
