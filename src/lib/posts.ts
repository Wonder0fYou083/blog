import { getCollection, type CollectionEntry } from 'astro:content';
import { SITE } from '../config';
import { url } from './url';

export type Post = CollectionEntry<'posts'>;

/** All published posts, newest first. Drafts are included only in `astro dev`. */
export async function getPosts(): Promise<Post[]> {
	const posts = await getCollection('posts', ({ data }) => (import.meta.env.PROD ? !data.draft : true));
	return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const postUrl = (post: Post) => url(`/posts/${post.id}/`);

/** Prose words only: code blocks are skimmed, not read word by word. */
export function wordCount(body = ''): number {
	const prose = body.replace(/```[\s\S]*?```/g, ' ').replace(/<[^>]+>/g, ' ');
	return (prose.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length;
}

export function readingTime(body = ''): number {
	const codeLines = (body.match(/```[\s\S]*?```/g) ?? []).join('\n').split('\n').length;
	// ~ 5 seconds per line of code on top of the prose.
	return Math.max(1, Math.round(wordCount(body) / SITE.wpm + codeLines / 12));
}

/** 2026-12-05 — ISO dates read well in a terminal and sort correctly. */
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
