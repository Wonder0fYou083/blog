// @ts-check
import sitemap from '@astrojs/sitemap';
import { rehypeHeadingIds, unified } from '@astrojs/markdown-remark';
import { defineConfig, fontProviders } from 'astro/config';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { rehypeBasePath, rehypeCallouts, rehypeCodeFrame, rehypeTableWrap, shikiCodeTitle } from './src/lib/markdown.mjs';
import { SITE } from './src/config.ts';

// https://astro.build/config
export default defineConfig({
	site: SITE.url,
	base: SITE.base || undefined,
	integrations: [sitemap()],
	markdown: {
		processor: unified({
			remarkPlugins: [remarkMath],
			rehypePlugins: [
				rehypeHeadingIds,
				[rehypeAutolinkHeadings, { behavior: 'wrap', properties: { className: ['heading-link'] } }],
				[rehypeKatex, { output: 'html' }],
				rehypeCallouts,
				rehypeCodeFrame,
				rehypeTableWrap,
				[rehypeBasePath, { base: SITE.base }],
			],
		}),
		shikiConfig: {
			// Colours come from CSS variables, so code follows the active theme.
			theme: 'css-variables',
			transformers: [shikiCodeTitle],
		},
	},
	fonts: [
		{
			provider: fontProviders.local(),
			name: 'JetBrains Mono',
			cssVariable: '--font-mono',
			fallbacks: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
			options: {
				variants: [
					{
						src: ['./node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'],
						weight: '100 800',
						style: 'normal',
						display: 'swap',
					},
					{
						src: ['./node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-italic.woff2'],
						weight: '100 800',
						style: 'italic',
						display: 'swap',
					},
				],
			},
		},
	],
});
