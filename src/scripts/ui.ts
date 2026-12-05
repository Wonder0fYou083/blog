// Small page behaviours: theme, copy buttons, status line, table of contents, list selection.
import { THEMES, type ThemeName } from '../config';

const root = document.documentElement;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── theme ─────────────────────────────────────────────────── */

export const currentTheme = () => (root.dataset.theme as ThemeName) ?? 'phosphor';

export function setTheme(name: ThemeName) {
	root.dataset.theme = name;
	try {
		localStorage.setItem('theme', name);
	} catch {}
	const btn = document.getElementById('theme-btn');
	if (btn) btn.textContent = name;
	const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
	if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
}

export function cycleTheme(): ThemeName {
	const next = THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length];
	setTheme(next);
	return next;
}

export function toggleCrt(): boolean {
	const on = root.classList.toggle('crt');
	try {
		localStorage.setItem('crt', on ? '1' : '0');
	} catch {}
	return on;
}

/* ── status line ───────────────────────────────────────────── */

function updatePosition() {
	const pos = document.getElementById('pos');
	if (!pos) return;
	const max = document.documentElement.scrollHeight - innerHeight;
	if (max <= 4) pos.textContent = 'All';
	else if (scrollY <= 4) pos.textContent = 'Top';
	else if (scrollY >= max - 4) pos.textContent = 'Bot';
	else pos.textContent = `${Math.round((scrollY / max) * 100)}%`.padStart(4, ' ');
}

function startClock() {
	const el = document.getElementById('clock');
	if (!el) return;
	const tick = () => {
		el.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
	};
	tick();
	setInterval(tick, 15_000);
}

export function setMode(mode: 'NORMAL' | 'COMMAND' | 'SEARCH') {
	const el = document.getElementById('mode');
	if (el) el.textContent = mode;
}

/* ── code blocks ───────────────────────────────────────────── */

function initCopyButtons() {
	for (const btn of document.querySelectorAll<HTMLButtonElement>('.code-copy')) {
		btn.hidden = false;
		btn.addEventListener('click', async () => {
			const code = btn.closest('.code-frame')?.querySelector('pre code');
			if (!code) return;
			try {
				await navigator.clipboard.writeText((code as HTMLElement).innerText.replace(/\n$/, ''));
				btn.textContent = 'copied';
			} catch {
				btn.textContent = 'selected';
				const range = document.createRange();
				range.selectNodeContents(code);
				getSelection()?.removeAllRanges();
				getSelection()?.addRange(range);
			}
			btn.classList.add('is-done');
			setTimeout(() => {
				btn.textContent = 'copy';
				btn.classList.remove('is-done');
			}, 1600);
		});
	}
}

/* ── table of contents ─────────────────────────────────────── */

function initToc() {
	const toc = document.querySelector<HTMLDetailsElement>('.toc details');
	if (!toc) return;
	if (matchMedia('(max-width: 74.99rem)').matches) toc.open = false;

	const links = new Map<string, HTMLAnchorElement>();
	for (const a of toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) links.set(decodeURIComponent(a.hash.slice(1)), a);
	const headings = [...document.querySelectorAll<HTMLElement>('.prose h2[id], .prose h3[id]')].filter((h) => links.has(h.id));
	if (!headings.length) return;

	let active: HTMLAnchorElement | undefined;
	const update = () => {
		const line = innerHeight * 0.35;
		let current = headings[0];
		for (const h of headings) {
			if (h.getBoundingClientRect().top <= line) current = h;
			else break;
		}
		const a = links.get(current.id);
		if (a === active) return;
		active?.classList.remove('is-active');
		active?.removeAttribute('aria-current');
		a?.classList.add('is-active');
		a?.setAttribute('aria-current', 'location');
		active = a;
	};
	addEventListener('scroll', update, { passive: true });
	update();
}

/* ── `ls` row selection with j / k ─────────────────────────── */

let selected = -1;
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-ls] .ls-row')];

export const hasList = () => rows().length > 0;

export function moveSelection(delta: number) {
	const all = rows();
	if (!all.length) return;
	all[selected]?.classList.remove('is-selected');
	selected = selected < 0 ? (delta > 0 ? 0 : all.length - 1) : Math.min(all.length - 1, Math.max(0, selected + delta));
	const row = all[selected];
	row.classList.add('is-selected');
	row.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
}

export function openSelection(): boolean {
	const row = rows()[selected];
	const link = row?.querySelector<HTMLAnchorElement>('.ls-title');
	if (!link) return false;
	location.href = link.href;
	return true;
}

export function clearSelection() {
	rows()[selected]?.classList.remove('is-selected');
	selected = -1;
}

export function scrollByLines(n: number) {
	scrollBy({ top: n * 72, behavior: reduceMotion() ? 'auto' : 'smooth' });
}

/* ── boot ──────────────────────────────────────────────────── */

export function initUI() {
	// Safety net for the home boot animation: never leave content hidden (e.g. in a background tab).
	if (root.classList.contains('booting')) setTimeout(() => root.classList.remove('booting'), 2000);
	for (const el of document.querySelectorAll<HTMLElement>('.js-only')) el.hidden = false;
	const themeBtn = document.getElementById('theme-btn');
	if (themeBtn) {
		themeBtn.textContent = currentTheme();
		themeBtn.addEventListener('click', () => cycleTheme());
	}
	initCopyButtons();
	initToc();
	startClock();
	updatePosition();
	addEventListener('scroll', updatePosition, { passive: true });
	addEventListener('resize', updatePosition, { passive: true });

	// 404: show the path that was asked for
	const missing = document.getElementById('missing-path');
	if (missing) missing.textContent = decodeURIComponent(location.pathname);
}
