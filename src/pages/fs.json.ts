// The "filesystem" the command line walks: post metadata and tags. Small; fetched when the shell opens.
import { getPosts, isoDate, tagCounts, tagSlug } from '../lib/posts';

export async function GET() {
	const posts = await getPosts();
	return Response.json({
		posts: posts.map((p) => ({
			id: p.id,
			title: p.data.title,
			date: isoDate(p.data.date),
			tags: p.data.tags,
			description: p.data.description,
		})),
		tags: tagCounts(posts).map(([name, count]) => ({ name, slug: tagSlug(name), count })),
	});
}
