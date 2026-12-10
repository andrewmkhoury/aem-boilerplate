const ALLOWED_TAGS = new Set([
  'b', 'br', 'code', 'div', 'em', 'i', 'img', 'mark', 'p', 'small', 'span', 'strong', 'sub', 'sup', 'ul', 'li',
]);

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
}

export function isSafeUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return false;
  if (raw.startsWith('/') && !raw.startsWith('//')) return true;
  try {
    const parsed = new URL(raw, window.location.href);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = String(html || '');
  const clean = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.cloneNode(true);
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = node.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      [...node.childNodes].forEach((c) => { const n = clean(c); if (n) frag.appendChild(n); });
      return frag;
    }
    const el = document.createElement(tag);
    if (node.hasAttribute('class')) el.setAttribute('class', node.getAttribute('class'));
    if (tag === 'img') {
      const src = node.getAttribute('src');
      if (!isSafeUrl(src)) return null;
      el.setAttribute('src', src);
      el.setAttribute('alt', node.getAttribute('alt') || '');
      if (node.hasAttribute('width')) el.setAttribute('width', node.getAttribute('width'));
      if (node.hasAttribute('height')) el.setAttribute('height', node.getAttribute('height'));
      el.setAttribute('loading', 'lazy');
    }
    [...node.childNodes].forEach((c) => { const n = clean(c); if (n) el.appendChild(n); });
    return el;
  };
  const wrap = document.createElement('div');
  [...template.content.childNodes].forEach((c) => { const n = clean(c); if (n) wrap.appendChild(n); });
  return wrap.innerHTML;
}

export function highlight(value, terms = []) {
  const text = String(value || '');
  if (/<mark>/i.test(text)) {
    return text.split(/(<mark>|<\/mark>)/gi)
      .map((part) => (/^<\/?mark>$/i.test(part) ? part.toLowerCase() : escapeHtml(part)))
      .join('');
  }
  const unique = [...new Set(terms.filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!unique.length) return escapeHtml(text);
  const pattern = new RegExp(`(${unique.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'giu');
  return text.split(pattern).map((part, i) => (i % 2 ? `<mark>${escapeHtml(part)}</mark>` : escapeHtml(part))).join('');
}

export function resolveHeadingTag(container) {
  const previous = [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')]
    .filter((h) => !container.contains(h))
    .at(-1);
  const level = previous ? Math.min(6, Number(previous.tagName.slice(1)) + 1) : 2;
  return `h${level}`;
}

export function renderShell(block, { initialView = 'card', showViewToggle = true } = {}) {
  const toggleMarkup = showViewToggle ? `
    <div class="faceted-listings-view-toggle" role="group" aria-label="Results view">
      <button type="button" data-view="card" aria-pressed="${initialView === 'card'}">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>
        <span>Cards</span>
      </button>
      <button type="button" data-view="list" aria-pressed="${initialView === 'list'}">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M5.5 4H14M5.5 8H14M5.5 12H14M2.5 4h.01M2.5 8h.01M2.5 12h.01"/></svg>
        <span>List</span>
      </button>
    </div>` : '';

  block.innerHTML = `
    <form class="faceted-listings-search" role="search">
      <div class="faceted-listings-combobox">
        <input type="search" name="q" aria-label="Search Michener" placeholder="What are you looking for?"
          role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="faceted-listings-suggestions" autocomplete="off">
        <div id="faceted-listings-suggestions" class="faceted-listings-suggestions" role="listbox" aria-label="Search suggestions" hidden></div>
      </div>
      <button type="submit">Search</button>
    </form>
    <div class="faceted-listings-layout">
      <aside class="faceted-listings-facets" aria-label="Filters"></aside>
      <section>
        <div class="faceted-listings-featured"></div>
        <div class="faceted-listings-toolbar" hidden>
          <p class="faceted-listings-count" aria-live="polite"></p>
          ${toggleMarkup}
        </div>
        <div class="faceted-listings-results"></div>
        <nav class="faceted-listings-pagination" aria-label="Search results pagination" hidden></nav>
      </section>
    </div>`;

  return {
    form: block.querySelector('form'),
    input: block.querySelector('input[type="search"]'),
    suggestions: block.querySelector('#faceted-listings-suggestions'),
    layout: block.querySelector('.faceted-listings-layout'),
    facets: block.querySelector('.faceted-listings-facets'),
    featured: block.querySelector('.faceted-listings-featured'),
    toolbar: block.querySelector('.faceted-listings-toolbar'),
    count: block.querySelector('.faceted-listings-count'),
    viewToggle: block.querySelector('.faceted-listings-view-toggle'),
    results: block.querySelector('.faceted-listings-results'),
    pagination: block.querySelector('.faceted-listings-pagination'),
  };
}

export function renderPagination(container, { page = 1, total = 0, pageSize = 10 } = {}) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) {
    container.hidden = true;
    container.innerHTML = '';
    return;
  }

  const pages = new Set([1, totalPages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= totalPages));
  const sorted = [...pages].sort((a, b) => a - b);
  const buttons = [
    `<button type="button" class="faceted-listings-page-btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">‹ Prev</button>`,
  ];

  let prev = 0;
  sorted.forEach((p) => {
    if (prev && p - prev > 1) {
      buttons.push('<span class="faceted-listings-page-ellipsis" aria-hidden="true">…</span>');
    }
    buttons.push(`<button type="button" class="faceted-listings-page-btn" data-page="${p}" ${p === page ? 'aria-current="page"' : ''}>${p}</button>`);
    prev = p;
  });

  buttons.push(
    `<button type="button" class="faceted-listings-page-btn" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''} aria-label="Next page">Next ›</button>`,
  );

  container.innerHTML = buttons.join('');
  container.hidden = false;
}

export function renderFacets(container, facets, filters) {
  container.innerHTML = Object.entries(facets).map(([field, values]) => (values.length ? `
    <label>${escapeHtml(field.replaceAll('_', ' '))}
      <select data-facet="${escapeHtml(field)}">
        <option value="">All</option>
        ${values.map(({ value, count }) => `<option value="${escapeHtml(value)}" ${filters.get(field) === value ? 'selected' : ''}>${escapeHtml(value)} (${count})</option>`).join('')}
      </select>
    </label>` : '')).join('');
}

function hitImageUrl(hit, siteOrigin) {
  if (!hit.image) return null;
  const image = new URL(hit.image, siteOrigin);
  if (image.origin === siteOrigin) {
    image.searchParams.set('width', '750');
    image.searchParams.set('format', 'webply');
    image.searchParams.set('optimize', 'medium');
  }
  return image;
}

function termsFor(hit, field) {
  return (hit.matches || []).filter((m) => m.field === field).map(({ text }) => text);
}

export function renderResults(container, hits, {
  view = 'card',
  siteOrigin = window.location.origin,
  fields = ['title', 'brand', 'price'],
  renderHit,
} = {}) {
  container.dataset.view = view;
  if (!hits.length) {
    container.innerHTML = '<p>No results found. Try a broader term or clear a filter.</p>';
    return;
  }

  const heading = resolveHeadingTag(container);
  if (view === 'table') {
    container.innerHTML = `<table><thead><tr>${fields.map((f) => `<th>${escapeHtml(f)}</th>`).join('')}</tr></thead><tbody>${hits.map((hit) => `<tr>${fields.map((f) => `<td>${f === 'title' ? `<a href="${escapeHtml(hit.url || '#')}">${escapeHtml(hit.title || hit.id)}</a>` : escapeHtml(hit[f])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return;
  }

  container.innerHTML = hits.map((hit, index) => {
    if (typeof renderHit === 'function') {
      const custom = renderHit(hit, {
        view, index, heading, escapeHtml, highlight, sanitizeHtml,
      });
      if (typeof custom === 'string') return custom;
    }
    const image = hitImageUrl(hit, siteOrigin);
    const isLogo = /company\.png|logo|placeholder/i.test(image?.pathname || '');
    const title = highlight(hit.title || hit.id, termsFor(hit, 'title'));
    const description = hit.description ? `<p>${highlight(hit.description, termsFor(hit, 'description'))}</p>` : '';
    const meta = hit.brand || hit.category || hit.contentType || '';
    const imgMarkup = image
      ? `<img class="faceted-listings-card-image${isLogo ? ' is-logo' : ''}" src="${escapeHtml(image.href)}" alt="${escapeHtml(hit.imageAlt || '')}" width="640" height="360" loading="${index < 3 ? 'eager' : 'lazy'}" decoding="async" ${index === 0 ? 'fetchpriority="high"' : ''}>`
      : '';

    if (view === 'list') {
      return `
        <article class="faceted-listings-item">
          ${imgMarkup ? `<div class="faceted-listings-item-media${isLogo ? ' is-logo' : ''}">${imgMarkup}</div>` : ''}
          <div class="faceted-listings-item-body">
            ${meta ? `<p class="faceted-listings-card-meta">${escapeHtml(meta)}</p>` : ''}
            <${heading} class="faceted-listings-result-heading"><a href="${escapeHtml(hit.url || '#')}">${title}</a></${heading}>
            ${description}
          </div>
          ${hit.price != null ? `<strong>${new Intl.NumberFormat().format(hit.price)}</strong>` : ''}
        </article>`;
    }

    return `
      <article class="faceted-listings-card">
        ${imgMarkup ? `<div class="faceted-listings-card-media${isLogo ? ' is-logo' : ''}">${imgMarkup}</div>` : ''}
        ${meta ? `<p class="faceted-listings-card-meta">${escapeHtml(meta)}</p>` : ''}
        <${heading} class="faceted-listings-result-heading"><a href="${escapeHtml(hit.url || '#')}">${title}</a></${heading}>
        ${description}
        ${hit.price != null ? `<strong>${new Intl.NumberFormat().format(hit.price)}</strong>` : ''}
      </article>`;
  }).join('');
}

export function renderSuggestions(container, items, { query, renderSuggestion } = {}) {
  if (!items.length) {
    container.hidden = true;
    container.innerHTML = '';
    return;
  }
  const hasMultipleGroups = new Set(items.map((item) => item.group || '')).size > 1;
  let lastGroup = null;
  const html = [];

  items.forEach((item, index) => {
    const group = item.group || '';
    const isPromoted = item.source === 'static' || item.source === 'sheet';
    if (group && (hasMultipleGroups || isPromoted) && group !== lastGroup) {
      html.push(`<div class="faceted-listings-suggestion-group" role="presentation">${escapeHtml(group)}</div>`);
      lastGroup = group;
    }

    const optionId = `faceted-listings-option-${index}`;
    const customMarkup = renderSuggestion?.(item, {
      query, index, escapeHtml, highlight, sanitizeHtml,
    });
    if (typeof customMarkup === 'string') {
      html.push(`<div id="${optionId}" class="faceted-listings-suggestion" role="option" aria-selected="false" data-index="${index}" data-source="${escapeHtml(item.source || '')}" data-promoted="${isPromoted}">${sanitizeHtml(customMarkup)}</div>`);
      return;
    }

    const badge = item.badge
      ? `<span class="faceted-listings-suggestion-badge${isPromoted ? ' is-promoted' : ''}">${escapeHtml(item.badge)}</span>`
      : '';
    const body = item.html
      ? `<div class="faceted-listings-suggestion-custom">${sanitizeHtml(item.html)}</div>`
      : `<div class="faceted-listings-suggestion-main"><span class="faceted-listings-suggestion-title">${highlight(item.title || item.suggestion || '', [query])}</span>${item.subtitle ? `<span class="faceted-listings-suggestion-sub">${escapeHtml(item.subtitle)}</span>` : ''}</div>`;
    const iconSvg = isPromoted
      ? '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2l1.6 3.7L13.5 7l-3.9 1.3L8 12 6.4 8.3 2.5 7l3.9-1.3z"/></svg>'
      : '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>';
    const visual = item.image && isSafeUrl(item.image)
      ? `<img class="faceted-listings-suggestion-thumb" src="${escapeHtml(item.image)}" alt="" width="36" height="36" loading="lazy">`
      : `<span class="faceted-listings-suggestion-icon${isPromoted ? ' is-promoted' : ''}" aria-hidden="true">${iconSvg}</span>`;
    html.push(`<div id="${optionId}" class="faceted-listings-suggestion" role="option" aria-selected="false" data-index="${index}" data-source="${escapeHtml(item.source || '')}" data-promoted="${isPromoted}">${visual}${body}${badge}<span class="faceted-listings-suggestion-go" aria-hidden="true">→</span></div>`);
  });

  html.push('<div class="faceted-listings-suggestion-footer" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>↵</kbd> Select</span><span><kbd>Esc</kbd> Close</span></div>');
  container.innerHTML = html.join('');
  container.hidden = false;
}
