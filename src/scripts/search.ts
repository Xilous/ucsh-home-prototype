/**
 * Site search, replacing WordPress search (/?s=…) and the legacy search plugin.
 * The index (search-index.json) is generated after the build from every rendered page.
 * Used by the header dialog (⌘K, Ctrl+K or /) and the /search/ page.
 */
import { openDialog } from './dialogs';

type Doc = { u: string; t: string; s: string; d: string; h: string; x: string };
type Hit = { doc: Doc; score: number };

const BASE = (document.documentElement.dataset.base || '/').replace(/\/$/, '');
let index: Promise<Doc[]> | null = null;

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'");
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function loadIndex(): Promise<Doc[]> {
  index ??= fetch(`${BASE}/search-index.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  return index;
}

const tokenize = (q: string) => fold(q).split(/[^a-z0-9'&]+/).filter((t) => t.length > 1 || /\d/.test(t));

function countPrefix(hay: string, token: string): number {
  let n = 0;
  let i = hay.indexOf(token);
  while (i !== -1 && n < 20) {
    if (i === 0 || /[^a-z0-9]/.test(hay[i - 1])) n++;
    i = hay.indexOf(token, i + token.length);
  }
  return n;
}

export function search(docs: Doc[], query: string, limit = 12): Hit[] {
  const tokens = tokenize(query);
  if (!tokens.length) return [];
  const phrase = fold(query.trim());
  const hits: Hit[] = [];
  for (const doc of docs) {
    const t = fold(doc.t), h = fold(doc.h), d = fold(doc.d), x = fold(doc.x);
    let score = 0;
    let all = true;
    for (const tok of tokens) {
      const s = countPrefix(t, tok) * 12 + countPrefix(h, tok) * 5 + countPrefix(d, tok) * 3 + Math.min(countPrefix(x, tok), 8);
      if (!s) { all = false; break; }
      score += s;
    }
    if (!all) continue;
    if (phrase.length > 3 && (t.includes(phrase) || h.includes(phrase))) score += 25;
    if (t.startsWith(tokens[0])) score += 6;
    hits.push({ doc, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function snippet(doc: Doc, query: string): string {
  const tokens = tokenize(query);
  const source = doc.x || doc.d;
  const folded = fold(source);
  let at = -1;
  for (const tok of tokens) { const i = folded.indexOf(tok); if (i !== -1 && (at === -1 || i < at)) at = i; }
  const start = Math.max(0, at - 70);
  let text = (start > 0 ? '… ' : '') + source.slice(start, start + 190) + (source.length > start + 190 ? ' …' : '');
  text = escapeHtml(text);
  for (const tok of tokens) {
    const re = new RegExp(`(^|[^a-z0-9])(${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z0-9]*)`, 'gi');
    text = text.replace(re, '$1<mark>$2</mark>');
  }
  return text;
}

export function renderHits(list: HTMLElement, hits: Hit[], query: string) {
  list.innerHTML = hits
    .map((h, i) => `<li role="option" id="sr-${i}"><a href="${BASE}${h.doc.u}" aria-selected="${i === 0}"><span class="r-section">${escapeHtml(h.doc.s)}</span><span class="r-title">${escapeHtml(h.doc.t)}</span><span class="r-snippet">${snippet(h.doc, query)}</span></a></li>`)
    .join('');
}

function bindList(input: HTMLInputElement, list: HTMLElement, empty: HTMLElement | null, limit: number) {
  let active = 0;
  const select = (i: number) => {
    const links = Array.from(list.querySelectorAll('a'));
    if (!links.length) return;
    active = (i + links.length) % links.length;
    links.forEach((a, j) => a.setAttribute('aria-selected', String(j === active)));
    input.setAttribute('aria-activedescendant', `sr-${active}`);
    links[active].scrollIntoView({ block: 'nearest' });
  };
  const run = async () => {
    const q = input.value;
    const docs = await loadIndex();
    const hits = search(docs, q, limit);
    renderHits(list, hits, q);
    active = 0;
    if (empty) {
      empty.hidden = !(q.trim() && !hits.length);
      empty.textContent = q.trim() ? `No results for “${q.trim()}”. Try a brand, product or service.` : '';
    }
    return hits;
  };
  input.addEventListener('input', run);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); select(active + 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); select(active - 1); }
    if (e.key === 'Enter') {
      const link = list.querySelectorAll('a')[active];
      if (link) { e.preventDefault(); location.href = link.href; }
    }
  });
  return run;
}

export function initSearch() {
  const dialog = document.getElementById('search-dialog') as HTMLDialogElement | null;
  if (dialog) {
    const input = dialog.querySelector<HTMLInputElement>('input[type="search"]')!;
    const list = dialog.querySelector<HTMLElement>('.search-results')!;
    const empty = dialog.querySelector<HTMLElement>('.search-empty');
    bindList(input, list, empty, 10);
    dialog.addEventListener('dialog:open', () => { loadIndex(); requestAnimationFrame(() => input.select()); });
    document.addEventListener('keydown', (e) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]');
      if (((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        openDialog(dialog);
      }
    });
    // Warm the index when a pointer heads for the search button.
    document.querySelector('[data-dialog-open="search-dialog"]')?.addEventListener('pointerenter', () => loadIndex(), { once: true });
  }

  const page = document.querySelector<HTMLElement>('[data-search-page]');
  if (page) {
    const input = page.querySelector<HTMLInputElement>('input[type="search"]')!;
    const list = page.querySelector<HTMLElement>('.search-results')!;
    const empty = page.querySelector<HTMLElement>('.search-empty');
    const count = page.querySelector<HTMLElement>('[data-search-count]');
    const run = bindList(input, list, empty, 60);
    const params = new URLSearchParams(location.search);
    input.value = params.get('q') || params.get('s') || '';
    const update = async () => {
      const hits = await run();
      if (count) count.textContent = input.value.trim() ? `${hits.length} result${hits.length === 1 ? '' : 's'}` : '';
      const url = new URL(location.href);
      input.value.trim() ? url.searchParams.set('q', input.value.trim()) : url.searchParams.delete('q');
      url.searchParams.delete('s');
      history.replaceState(null, '', url);
    };
    input.addEventListener('input', update);
    update();
  }
}
