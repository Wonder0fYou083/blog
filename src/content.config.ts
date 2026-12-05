import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
	// Every .md file in src/content/posts becomes /posts/<file-name>/
	loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		date: z.coerce.date(),
		updated: z.coerce.date().optional(),
		tags: z.array(z.string()).default([]),
		/** Drafts show up in `npm run dev` but are left out of the build. */
		draft: z.boolean().default(false),
		/** Hide the table of contents for short posts. */
		toc: z.boolean().default(true),
	}),
});

export const collections = { posts };
