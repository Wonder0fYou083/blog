// Full text for `grep`: every line of every post's Markdown source. Fetched on the first grep only.
import { getPosts } from '../lib/posts';

export async function GET() {
	const posts = await getPosts();
	return Response.json(
		posts.map((p) => ({
			id: p.id,
			title: p.data.title,
			lines: (p.body ?? '').split('\n'),
		})),
	);
}
