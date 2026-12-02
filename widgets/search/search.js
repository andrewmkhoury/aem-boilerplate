/**
 * Site search over /query-index.json (dynamics pattern search-index-backed).
 * Title matches rank first; description, then body text, only while there are fewer
 * than VISIBLE title hits. Results are deduped by title + description.
 * Accepts ?q= (header form) and the source's ?s=.
 */
const VISIBLE = 6;
const PAGE_SIZE = 20;

async function loadRows(index = '/query-index.json') {
  const rows = [];
  for (let off = 0; ; off += 500) {
    // eslint-disable-next-line no-await-in-loop
    const resp = await fetch(`${index}?offset=${off}&limit=500`);
    if (!resp.ok) break;
    // eslint-disable-next-line no-await-in-loop
    const json = await resp.json();
    rows.push(...json.data);
    if (off + 500 >= json.total) break;
  }
  return rows.filter((r) => !String(r.robots || '').includes('noindex'));
}

function rank(rows, q) {
  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
  const hasAll = (s) => terms.every((t) => String(s || '').toLowerCase().includes(t));
  const title = rows.filter((r) => hasAll(r.title));
  const desc = title.length < VISIBLE
    ? rows.filter((r) => !hasAll(r.title) && hasAll(r.description)) : [];
  const text = title.length + desc.length < VISIBLE
    ? rows.filter((r) => !hasAll(r.title) && !hasAll(r.description) && hasAll(r.text)) : [];
  const seen = new Set();
  return [...title, ...desc, ...text].filter((r) => {
    const key = `${r.title}|${r.description}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function excerpt(row, q) {
  const text = String(row.text || '').replace(/\s+/g, ' ').trim();
  const at = text.toLowerCase().indexOf(q.toLowerCase().split(/\s+/)[0]);
  if (at < 0) return row.description || '';
  const start = Math.max(0, at - 80);
  return `${start ? '… ' : ''}${text.slice(start, at + 160)} …`;
}

function resultItem(row, q) {
  const li = document.createElement('li');
  li.className = 'search-result';
  const h = document.createElement('h3');
  const a = document.createElement('a');
  a.href = row.path;
  a.textContent = row.title || row.path;
  h.append(a);
  const p = document.createElement('p');
  p.textContent = excerpt(row, q);
  li.append(h, p);
  return li;
}

export default async function decorate(widget) {
  const params = new URLSearchParams(window.location.search);
  const q = (params.get('q') || params.get('s') || '').trim();
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const input = widget.querySelector('.search-input');
  const status = widget.querySelector('.search-status');
  const list = widget.querySelector('.search-results');
  input.value = q;
  if (!q) return;
  const hits = rank(await loadRows(), q);
  status.textContent = hits.length
    ? `${hits.length} result${hits.length === 1 ? '' : 's'} for “${q}”`
    : `Sorry, no results were found for “${q}”.`;
  list.replaceChildren(...hits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    .map((row) => resultItem(row, q)));
}
