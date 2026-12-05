// The "filesystem" the command line walks: post metadata. Small; fetched when the shell opens.
import { getPosts, isoDate } from '../lib/posts';

export async function GET() {
	const posts = await getPosts();
	return Response.json({
		posts: posts.map((p) => ({
			id: p.id,
			title: p.data.title,
			date: isoDate(p.data.date),
			description: p.data.description,
		})),
	});
}
