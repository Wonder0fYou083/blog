// npm run new -- "My post title"
// Creates src/content/posts/<slug>.md with frontmatter filled in, as a draft.
import { existsSync, writeFileSync } from 'node:fs';

const title = process.argv.slice(2).join(' ').trim();
if (!title) {
	console.error('usage: npm run new -- "My post title"');
	process.exit(1);
}
const slug = title
	.toLowerCase()
	.normalize('NFKD')
	.replace(/[̀-ͯ]/g, '')
	.replace(/[^a-z0-9]+/g, '-')
	.replace(/^-|-$/g, '');
const file = `src/content/posts/${slug}.md`;
if (existsSync(file)) {
	console.error(`${file} already exists`);
	process.exit(1);
}
const today = new Date().toISOString().slice(0, 10);
writeFileSync(
	file,
	`---
title: ${JSON.stringify(title)}
description: One sentence that says what the reader will learn.
date: ${today}
tags: []
draft: true
---

Start here.
`,
);
console.log(`created ${file}  (draft: set draft: false to publish)`);
