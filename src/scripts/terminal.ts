// The command line. The site is a tiny read-only filesystem:
//
//   ~/
//   ├── posts/<slug>.md
//   ├── tags/<tag>/<slug>.md
//   ├── about.md
//   └── rss.xml
//
// Everything here is progressive enhancement: each command ends in an ordinary link or navigation.
import { SITE, THEMES, type ThemeName } from '../config';
import { url } from '../lib/url';
import {
	clearSelection,
	currentTheme,
	cycleTheme,
	hasList,
	moveSelection,
	openSelection,
	scrollByLines,
	setMode,
	setTheme,
	toggleCrt,
} from './ui';

type FsPost = { id: string; title: string; date: string; tags: string[]; description: string };
type FsTag = { name: string; slug: string; count: number };
type FsData = { posts: FsPost[]; tags: FsTag[] };
type SearchDoc = { id: string; title: string; lines: string[] };
type FsNode = { kind: 'dir' | 'file'; name: string; path: string; href: string; title?: string; date?: string };

const term = document.getElementById('term') as HTMLElement | null;
const out = document.getElementById('term-out') as HTMLElement | null;
const form = document.getElementById('term-form') as HTMLFormElement | null;
const input = document.getElementById('term-in') as HTMLInputElement | null;
const promptLabel = form?.querySelector('label.ps1');

const CWD = (document.documentElement.dataset.cwd ?? '').split('/').filter(Boolean);
const KEY = { log: 'term:log', open: 'term:open', hist: 'term:history', seen: 'term:seen' };

/* ── storage helpers ───────────────────────────────────────── */

const store = {
	get(k: string, s: Storage = sessionStorage) {
		try {
			return s.getItem(k);
		} catch {
			return null;
		}
	},
	set(k: string, v: string, s: Storage = sessionStorage) {
		try {
			s.setItem(k, v);
		} catch {}
	},
};

/* ── data ──────────────────────────────────────────────────── */

let fs: FsData | null = null;
let fsLoading: Promise<FsData> | null = null;
const loadFs = () =>
	(fsLoading ??= fetch(url('/fs.json'))
		.then((r) => r.json() as Promise<FsData>)
		.then((d) => (fs = d)));

let docsLoading: Promise<SearchDoc[]> | null = null;
const loadDocs = () => (docsLoading ??= fetch(url('/search.json')).then((r) => r.json() as Promise<SearchDoc[]>));

/* ── output ────────────────────────────────────────────────── */

type Part = string | Node;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, ...parts: Part[]) {
	const n = document.createElement(tag);
	if (cls) n.className = cls;
	n.append(...parts);
	return n;
}
const span = (text: string, cls?: string) => el('span', cls, text);
function link(text: string, href: string, cls?: string) {
	const a = el('a', cls, text);
	a.href = url(href);
	return a;
}
function print(...parts: Part[]) {
	const p = el('p', undefined, ...parts);
	out?.append(p);
	return p;
}
const error = (msg: string) => print(span(msg, 'err'));

function echo(cmd: string) {
	const p = el('p', 'echo');
	if (promptLabel) p.append(...[...promptLabel.childNodes].map((n) => n.cloneNode(true)));
	p.append(' ', cmd);
	out?.append(p);
}

function scrollOut() {
	if (out) out.scrollTop = out.scrollHeight;
}

function saveLog() {
	if (!out) return;
	while (out.childElementCount > 300) out.firstElementChild?.remove();
	store.set(KEY.log, out.innerHTML);
}

/* ── paths ─────────────────────────────────────────────────── */

function resolve(arg = ''): string[] {
	let segs: string[];
	let rest = arg.trim();
	if (rest.startsWith('~') || rest.startsWith('/')) {
		segs = [];
		rest = rest.replace(/^~?\/?/, '');
	} else segs = [...CWD];
	for (const s of rest.split('/')) {
		if (!s || s === '.') continue;
		if (s === '..') segs.pop();
		else segs.push(s);
	}
	return segs;
}

const display = (segs: string[]) => '~' + (segs.length ? '/' + segs.join('/') : '');
const stripMd = (s: string) => s.replace(/\.md$/, '');

function postNode(p: FsPost, dir: string): FsNode {
	return { kind: 'file', name: `${p.id}.md`, path: `${dir}/${p.id}.md`, href: `/posts/${p.id}/`, title: p.title, date: p.date };
}

function lookup(segs: string[]): FsNode | null {
	if (!fs) return null;
	const [a, b, c, ...more] = segs;
	if (more.length) return null;
	if (!a) return { kind: 'dir', name: '~', path: '', href: '/' };
	if (a === 'posts') {
		if (!b) return { kind: 'dir', name: 'posts', path: 'posts', href: '/posts/' };
		const p = !c && fs.posts.find((p) => p.id === stripMd(b));
		return p ? postNode(p, 'posts') : null;
	}
	if (a === 'tags') {
		if (!b) return { kind: 'dir', name: 'tags', path: 'tags', href: '/tags/' };
		const t = fs.tags.find((t) => t.slug === b.toLowerCase() || t.name.toLowerCase() === b.toLowerCase());
		if (!t) return null;
		if (!c) return { kind: 'dir', name: t.slug, path: `tags/${t.slug}`, href: `/tags/${t.slug}/` };
		const p = fs.posts.find((p) => p.id === stripMd(c) && p.tags.includes(t.name));
		return p ? postNode(p, `tags/${t.slug}`) : null;
	}
	if (!b && (a === 'about.md' || a === 'about')) return { kind: 'file', name: 'about.md', path: 'about.md', href: '/about/' };
	if (!b && a === 'rss.xml') return { kind: 'file', name: 'rss.xml', path: 'rss.xml', href: '/rss.xml' };
	// Convenience: a bare post slug works from anywhere.
	if (!b) {
		const p = fs.posts.find((p) => p.id === stripMd(a));
		if (p) return postNode(p, 'posts');
	}
	return null;
}

function children(node: FsNode): FsNode[] {
	if (!fs || node.kind !== 'dir') return [];
	if (node.path === '')
		return [
			{ kind: 'dir', name: 'posts', path: 'posts', href: '/posts/' },
			{ kind: 'dir', name: 'tags', path: 'tags', href: '/tags/' },
			{ kind: 'file', name: 'about.md', path: 'about.md', href: '/about/' },
			{ kind: 'file', name: 'rss.xml', path: 'rss.xml', href: '/rss.xml' },
		];
	if (node.path === 'posts') return fs.posts.map((p) => postNode(p, 'posts'));
	if (node.path === 'tags')
		return fs.tags.map((t) => ({ kind: 'dir', name: t.slug, path: `tags/${t.slug}`, href: `/tags/${t.slug}/`, title: `${t.count}` }));
	const t = fs.tags.find((t) => `tags/${t.slug}` === node.path);
	return t ? fs.posts.filter((p) => p.tags.includes(t.name)).map((p) => postNode(p, node.path)) : [];
}

/* ── navigation keeps the shell open across pages ──────────── */

function go(href: string) {
	saveLog();
	store.set(KEY.open, '1');
	location.href = url(href);
}

/* ── commands ──────────────────────────────────────────────── */

type Cmd = { help: string; usage?: string; run: (args: string[]) => void | Promise<void> };

const flags = (args: string[]) => args.filter((a) => a.startsWith('-') && a.length > 1).join('');
const operands = (args: string[]) => args.filter((a) => !(a.startsWith('-') && a.length > 1));

function openFile(args: string[], name: string) {
	const target = operands(args)[0];
	if (!target) return error(`${name}: missing file operand. try: ls posts`);
	const node = lookup(resolve(target));
	if (!node) return error(`${name}: ${target}: No such file or directory`);
	if (node.kind === 'dir') return error(`${name}: ${target}: Is a directory`);
	go(node.href);
}

const COMMANDS: Record<string, Cmd> = {
	help: {
		help: 'show this help',
		run() {
			const rows: [string, string][] = Object.entries(COMMANDS)
				.filter(([, c]) => c.usage)
				.map(([, c]) => [c.usage!, c.help]);
			const w = Math.max(...rows.map((r) => r[0].length)) + 3;
			print(span('commands', 'ok'));
			for (const [u, h] of rows) print('  ', span(u.padEnd(w)), span(h, 'dim'));
			print(span('keys', 'ok'), span('  (when the shell is closed)', 'dim'));
			const keys: [string, string][] = [
				[':', 'open the shell'],
				['/', 'grep'],
				['j k', 'next / previous post, or scroll'],
				['enter', 'open the selected post'],
				['gg G', 'top / bottom'],
				['g h|p|t|a', 'go home / posts / tags / about'],
				['t', 'next theme'],
				['esc', 'close'],
			];
			for (const [k, h] of keys) print('  ', span(k.padEnd(w)), span(h, 'dim'));
		},
	},
	ls: {
		usage: 'ls [-l] [path]',
		help: 'list posts, tags and files',
		run(args) {
			const long = flags(args).includes('l');
			const targets = operands(args);
			const segs = resolve(targets[0] ?? '');
			const node = lookup(segs);
			if (!node) return error(`ls: cannot access '${targets[0]}': No such file or directory`);
			const items = node.kind === 'dir' ? children(node) : [node];
			if (!items.length) return print(span('(empty)', 'dim'));
			if (long) {
				print(span(`total ${items.length}`, 'dim'));
				for (const n of items) {
					const isDir = n.kind === 'dir';
					print(
						span(isDir ? 'drwxr-xr-x  ' : '-rw-r--r--  ', 'dim'),
						span((n.date ?? (isDir && n.title ? `${n.title} posts` : '')).padEnd(12), 'dim'),
						link(n.name + (isDir ? '/' : ''), n.href, isDir ? 'dir' : undefined),
						n.kind === 'file' && n.title ? span(`  ${n.title}`, 'dim') : '',
					);
				}
			} else {
				const row = el('span', 'cols');
				for (const n of items) row.append(link(n.name + (n.kind === 'dir' ? '/' : ''), n.href, n.kind === 'dir' ? 'dir' : undefined));
				print(row);
			}
		},
	},
	cd: {
		usage: 'cd <dir>',
		help: 'go to ~, posts, tags or tags/<tag>',
		run(args) {
			const target = operands(args)[0] ?? '~';
			const node = lookup(resolve(target));
			if (!node) return error(`cd: ${target}: No such file or directory`);
			if (node.kind === 'file') return error(`cd: ${target}: Not a directory. try: cat ${target}`);
			go(node.href);
		},
	},
	cat: { usage: 'cat <post>', help: 'read a post (also: open, less, vim)', run: (a) => openFile(a, 'cat') },
	grep: {
		usage: 'grep <text>',
		help: 'search every line of every post',
		async run(args) {
			const pattern = operands(args).join(' ').replace(/^["']|["']$/g, '');
			if (!pattern) return error('usage: grep <text>');
			const docs = await loadDocs();
			const needle = pattern.toLowerCase();
			let hits = 0;
			let files = 0;
			const MAX = 40;
			for (const doc of docs) {
				let inFile = false;
				const report = (where: string, text: string, anchor: boolean) => {
					hits++;
					if (!inFile) {
						files++;
						inFile = true;
					}
					if (hits > MAX) return;
					const href = `/posts/${doc.id}/` + (anchor ? `#:~:text=${encodeURIComponent(pattern).replace(/-/g, '%2D')}` : '');
					print(link(`posts/${doc.id}.md`, href), span(':', 'dim'), span(where, 'ok'), span(':', 'dim'), ' ', ...highlight(text, needle));
				};
				if (doc.title.toLowerCase().includes(needle)) report('title', doc.title, false);
				doc.lines.forEach((l, i) => {
					if (l.toLowerCase().includes(needle)) report(String(i + 1), l, true);
				});
			}
			if (!hits) return error(`grep: no matches for "${pattern}"`);
			print(span(`${hits} match${hits === 1 ? '' : 'es'} in ${files} post${files === 1 ? '' : 's'}${hits > MAX ? ` (showing ${MAX})` : ''}`, 'dim'));
		},
	},
	tags: {
		usage: 'tags',
		help: 'list every tag',
		run() {
			if (!fs?.tags.length) return print(span('(no tags)', 'dim'));
			const row = el('span', 'cols');
			for (const t of fs.tags) row.append(el('span', undefined, link(`${t.slug}/`, `/tags/${t.slug}/`, 'dir'), span(` ${t.count}`, 'dim')));
			print(row);
		},
	},
	pwd: { help: 'print the current directory', run: () => void print(display(CWD)) },
	theme: {
		usage: 'theme [name]',
		help: THEMES.join(' | '),
		run(args) {
			const name = operands(args)[0];
			if (!name) {
				for (const t of THEMES) print(t === currentTheme() ? span(`* ${t}`, 'ok') : `  ${t}`);
				return;
			}
			if (name === 'next') return void print(`theme: ${cycleTheme()}`);
			if (!THEMES.includes(name as ThemeName)) return error(`theme: unknown theme '${name}'. try: ${THEMES.join(', ')}`);
			setTheme(name as ThemeName);
			print(span(`theme: ${name}`, 'ok'));
		},
	},
	crt: {
		usage: 'crt',
		help: 'toggle scanlines and phosphor glow',
		run: () => void print(`crt: ${toggleCrt() ? 'on' : 'off'}`),
	},
	whoami: {
		usage: 'whoami',
		help: 'who writes this',
		run() {
			print(span(SITE.author, 'ok'));
			print(SITE.bio);
			const row = el('span', 'cols');
			for (const l of SITE.links) row.append(link(l.label, l.href));
			print(row);
		},
	},
	history: {
		help: 'previous commands',
		run() {
			hist.forEach((h, i) => print(span(String(i + 1).padStart(4) + '  ', 'dim'), h));
		},
	},
	date: { help: 'print the date', run: () => void print(new Date().toString()) },
	echo: { help: 'print text', run: (a) => void print(a.join(' ')) },
	clear: { usage: 'clear', help: 'clear the screen (ctrl-l)', run: () => void out?.replaceChildren() },
	exit: { usage: 'exit', help: 'close the shell (esc)', run: () => close() },
	sudo: { help: '', run: () => void error(`${SITE.visitor} is not in the sudoers file. This incident will be reported.`) },
	rm: { help: '', run: () => void error('rm: cannot remove: Read-only file system') },
	man: {
		help: 'manual for a command',
		run(args) {
			const c = COMMANDS[ALIASES[args[0]] ?? args[0]];
			if (!c) return error(`No manual entry for ${args[0] ?? '(nothing)'}`);
			print(span(c.usage ?? args[0], 'ok'), '  ', span(c.help, 'dim'));
		},
	},
};

const ALIASES: Record<string, string> = {
	open: 'cat',
	less: 'cat',
	more: 'cat',
	bat: 'cat',
	vim: 'cat',
	vi: 'cat',
	nvim: 'cat',
	emacs: 'cat',
	nano: 'cat',
	view: 'cat',
	rg: 'grep',
	ag: 'grep',
	search: 'grep',
	ll: 'ls',
	dir: 'ls',
	q: 'exit',
	quit: 'exit',
	':q': 'exit',
	'q!': 'exit',
	wq: 'exit',
	':wq': 'exit',
	logout: 'exit',
	cls: 'clear',
	'?': 'help',
	doas: 'sudo',
};

function highlight(text: string, needle: string): Part[] {
	let t = text.trim();
	const at = t.toLowerCase().indexOf(needle);
	if (t.length > 140) {
		const start = Math.max(0, at - 50);
		t = (start > 0 ? '…' : '') + t.slice(start, start + 130) + (start + 130 < t.length ? '…' : '');
	}
	const parts: Part[] = [];
	const lower = t.toLowerCase();
	let i = 0;
	for (let j = lower.indexOf(needle); j !== -1; j = lower.indexOf(needle, i)) {
		parts.push(t.slice(i, j), el('mark', undefined, t.slice(j, j + needle.length)));
		i = j + needle.length;
	}
	parts.push(t.slice(i));
	return parts;
}

/* ── run / history / completion ────────────────────────────── */

let hist: string[] = [];
try {
	hist = JSON.parse(store.get(KEY.hist, localStorage) ?? '[]');
} catch {}
let histIndex = hist.length;

function tokenize(line: string) {
	return line.match(/"[^"]*"|'[^']*'|\S+/g)?.map((t) => t.replace(/^(["'])(.*)\1$/, '$2')) ?? [];
}

export async function run(line: string) {
	const raw = line.trim();
	echo(raw);
	if (!raw) return;
	if (hist[hist.length - 1] !== raw) hist.push(raw);
	hist = hist.slice(-100);
	histIndex = hist.length;
	store.set(KEY.hist, JSON.stringify(hist), localStorage);

	await loadFs().catch(() => null);
	const [name, ...args] = tokenize(raw);
	const cmd = COMMANDS[ALIASES[name] ?? name];
	try {
		if (cmd) await cmd.run(args);
		else if (name.startsWith('./')) error(`${name}: permission denied`);
		else error(`command not found: ${name}. type help`);
	} catch (e) {
		error(`${name}: ${e instanceof Error ? e.message : 'failed'}`);
	}
	scrollOut();
	saveLog();
}

const PATH_CMDS = new Set(['ls', 'cd', 'cat', ...Object.entries(ALIASES).filter(([, v]) => v === 'cat' || v === 'ls').map(([k]) => k)]);

function commonPrefix(xs: string[]) {
	if (!xs.length) return '';
	let p = xs[0];
	for (const x of xs) while (!x.startsWith(p)) p = p.slice(0, -1);
	return p;
}

function complete() {
	if (!input) return;
	const value = input.value;
	const parts = value.split(' ');
	const last = parts[parts.length - 1];
	let options: string[] = [];
	if (parts.length === 1) {
		options = [...Object.keys(COMMANDS), ...Object.keys(ALIASES)].filter((c) => c.startsWith(last) && COMMANDS[ALIASES[c] ?? c]?.help);
		options = [...new Set(options)].map((c) => c + ' ');
	} else if (parts[0] === 'theme') {
		options = THEMES.filter((t) => t.startsWith(last));
	} else if (PATH_CMDS.has(parts[0])) {
		const slash = last.lastIndexOf('/');
		const dirPart = slash >= 0 ? last.slice(0, slash + 1) : '';
		const prefix = last.slice(slash + 1);
		const dir = lookup(resolve(dirPart));
		if (dir?.kind === 'dir') {
			options = children(dir)
				.map((n) => n.name + (n.kind === 'dir' ? '/' : ''))
				.filter((n) => n.startsWith(prefix))
				.map((n) => dirPart + n);
		}
	}
	if (!options.length) return;
	if (options.length === 1) {
		parts[parts.length - 1] = options[0];
	} else {
		echo(value);
		const row = el('span', 'cols');
		for (const o of options) row.append(span(o.trim().split('/').filter(Boolean).pop() ?? o));
		print(row);
		scrollOut();
		parts[parts.length - 1] = commonPrefix(options);
	}
	input.value = parts.join(' ');
}

/* ── open / close ──────────────────────────────────────────── */

let returnFocus: Element | null = null;

export function open(prefill = '') {
	if (!term || !input || !out) return;
	const wasHidden = term.hidden;
	if (wasHidden) returnFocus = document.activeElement;
	term.hidden = false;
	setMode('COMMAND');
	document.getElementById('open-term')?.setAttribute('aria-expanded', 'true');
	if (!out.childElementCount) {
		const saved = store.get(KEY.log);
		if (saved) out.innerHTML = saved;
	}
	if (!store.get(KEY.seen)) {
		store.set(KEY.seen, '1');
		print(span(`${SITE.title}`, 'ok'), span(' — type ', 'dim'), 'help', span(', tab completes, ↑↓ history, esc closes', 'dim'));
	}
	input.value = prefill;
	input.focus();
	scrollOut();
	loadFs().catch(() => null);
}

export function close() {
	if (!term || term.hidden) return;
	term.hidden = true;
	setMode('NORMAL');
	store.set(KEY.open, '0');
	document.getElementById('open-term')?.setAttribute('aria-expanded', 'false');
	saveLog();
	if (returnFocus instanceof HTMLElement && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
	else input?.blur();
}

export const isOpen = () => !!term && !term.hidden;

/* ── wiring ────────────────────────────────────────────────── */

export function initTerminal() {
	if (!term || !form || !input || !out) return;

	form.addEventListener('submit', (e) => {
		e.preventDefault();
		const v = input.value;
		input.value = '';
		void run(v);
	});

	input.addEventListener('keydown', (e) => {
		if (e.key === 'Tab') {
			e.preventDefault();
			void loadFs().then(complete);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			close();
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			if (histIndex > 0) input.value = hist[--histIndex] ?? '';
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			histIndex = Math.min(hist.length, histIndex + 1);
			input.value = hist[histIndex] ?? '';
		} else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
			e.preventDefault();
			out.replaceChildren();
			saveLog();
		} else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
			if (input.selectionStart !== input.selectionEnd) return;
			e.preventDefault();
			echo(input.value + '^C');
			input.value = '';
			scrollOut();
		}
	});

	// Links printed in the shell keep it open on the next page.
	out.addEventListener('click', (e) => {
		if ((e.target as Element).closest('a')) {
			saveLog();
			store.set(KEY.open, '1');
		}
	});
	// Clicking the output focuses the input, like a real terminal.
	term.addEventListener('pointerup', (e) => {
		if (!(e.target as Element).closest('a') && !getSelection()?.toString()) input.focus();
	});

	document.getElementById('open-term')?.addEventListener('click', () => (isOpen() ? close() : open()));

	document.addEventListener('pointerdown', (e) => {
		const t = e.target as Element;
		if (isOpen() && !t.closest('#term, #status')) close();
	});

	if (store.get(KEY.open) === '1') {
		store.set(KEY.open, '0');
		open();
	}

	initKeys();
}

/* ── global keys (vim-ish) ─────────────────────────────────── */

function initKeys() {
	let gAt = 0;
	const jump: Record<string, string> = { h: '/', p: '/posts/', t: '/tags/', a: '/about/' };

	addEventListener('keydown', (e) => {
		if (e.defaultPrevented || e.isComposing) return;
		const t = e.target as HTMLElement;
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			open('grep ');
			return;
		}
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (t.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;

		const pending = Date.now() - gAt < 900;
		gAt = 0;
		if (pending) {
			if (e.key === 'g') {
				e.preventDefault();
				scrollTo({ top: 0 });
				return;
			}
			if (jump[e.key]) {
				e.preventDefault();
				location.href = url(jump[e.key]);
				return;
			}
		}

		// some keyboards / automation report shift+; as ';'
		const key = e.key === ';' && e.shiftKey ? ':' : e.key;
		switch (key) {
			case ':':
				e.preventDefault();
				open();
				break;
			case '/':
				e.preventDefault();
				open('grep ');
				break;
			case '?':
				e.preventDefault();
				open();
				void run('help');
				break;
			case 'Escape':
				if (isOpen()) close();
				else clearSelection();
				break;
			case 'j':
			case 'ArrowDown':
				if (e.key === 'ArrowDown' && !hasList()) return;
				e.preventDefault();
				if (hasList()) moveSelection(1);
				else scrollByLines(1);
				break;
			case 'k':
			case 'ArrowUp':
				if (e.key === 'ArrowUp' && !hasList()) return;
				e.preventDefault();
				if (hasList()) moveSelection(-1);
				else scrollByLines(-1);
				break;
			case 'Enter':
				if (t.closest('a, button, summary')) return;
				if (openSelection()) e.preventDefault();
				break;
			case 'G':
				e.preventDefault();
				scrollTo({ top: document.documentElement.scrollHeight });
				break;
			case 'g':
				gAt = Date.now();
				break;
			case 't':
				cycleTheme();
				break;
		}
	});
}
