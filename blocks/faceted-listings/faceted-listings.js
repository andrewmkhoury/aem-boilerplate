import { createProvider, parseBlockConfig } from './provider.js';
import { createPluginRunner } from './plugins.js';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

const ALLOWED_SUGGESTION_TAGS = new Set([
  'b', 'br', 'code', 'div', 'em', 'i', 'img', 'mark', 'p', 'small', 'span', 'strong', 'sub', 'sup', 'ul', 'li',
]);

function isSafeUrl(value) {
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

function sanitizeSuggestionHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = String(html || '');
  const cleanNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.cloneNode(true);
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = node.tagName.toLowerCase();
    if (!ALLOWED_SUGGESTION_TAGS.has(tag)) {
      const fragment = document.createDocumentFragment();
      [...node.childNodes].forEach((child) => {
        const cleaned = cleanNode(child);
        if (cleaned) fragment.appendChild(cleaned);
      });
      return fragment;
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
    [...node.childNodes].forEach((child) => {
      const cleaned = cleanNode(child);
      if (cleaned) el.appendChild(cleaned);
    });
    return el;
  };
  const wrapper = document.createElement('div');
  [...template.content.childNodes].forEach((child) => {
    const cleaned = cleanNode(child);
    if (cleaned) wrapper.appendChild(cleaned);
  });
  return wrapper.innerHTML;
}

function parseJson(value, fallback) {
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}

function safeExcerpt(value) {
  return String(value || '').split(/(<mark>|<\/mark>)/gi)
    .map((part) => (/^<\/?mark>$/i.test(part) ? part.toLowerCase() : escapeHtml(part)))
    .join('');
}

function highlight(value, terms) {
  const text = String(value || '');
  if (/<mark>/i.test(text)) return safeExcerpt(text);
  const unique = [...new Set(terms.filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!unique.length) return escapeHtml(text);
  const pattern = new RegExp(`(${unique.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'giu');
  return text.split(pattern).map((part, index) => index % 2 ? `<mark>${escapeHtml(part)}</mark>` : escapeHtml(part)).join('');
}

function configuredFields(config) {
  return String(config.fields || 'title,brand,price').split(',').map((field) => field.trim()).filter(Boolean);
}

function resultHeadingTag(container) {
  const pageHeadings = [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5, main h6')]
    .filter((heading) => !container.contains(heading));
  const previous = pageHeadings.at(-1);
  const level = previous ? Math.min(6, Number(previous.tagName.slice(1)) + 1) : 2;
  return `h${level}`;
}

function renderHits(container, hits, siteOrigin, config = {}) {
  if (!hits.length) {
    container.innerHTML = '<p>No results found. Try a broader term or clear a filter.</p>';
    return;
  }
  const renderer = config.renderer || 'card';
  const fields = configuredFields(config);
  const heading = resultHeadingTag(container);
  if (renderer === 'table') {
    container.innerHTML = `<table><thead><tr>${fields.map((field) => `<th>${escapeHtml(field)}</th>`).join('')}</tr></thead><tbody>${hits.map((hit) => `<tr>${fields.map((field) => `<td>${field === 'title' ? `<a href="${escapeHtml(hit.url || '#')}">${escapeHtml(hit.title || hit.id)}</a>` : escapeHtml(hit[field])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return;
  }
  if (renderer === 'list') {
    container.innerHTML = `<ul class="faceted-listings-list">${hits.map((hit) => `<li><a href="${escapeHtml(hit.url || '#')}">${escapeHtml(hit.title || hit.id)}</a>${fields.filter((field) => field !== 'title').map((field) => hit[field] != null ? `<span>${escapeHtml(field)}: ${escapeHtml(hit[field])}</span>` : '').join('')}</li>`).join('')}</ul>`;
    return;
  }
  container.innerHTML = hits.map((hit, index) => {
    const termsByField = Object.fromEntries(['title', 'description'].map((field) => [field, (hit.matches || []).filter((match) => match.field === field).map(({ text }) => text)]));
    const image = hit.image ? new URL(hit.image, siteOrigin) : null;
    const imageClass = /company\.png|logo|placeholder/i.test(image?.pathname || '') ? ' is-logo' : '';
    if (image && image.origin === siteOrigin) {
      image.searchParams.set('width', '750');
      image.searchParams.set('format', 'webply');
      image.searchParams.set('optimize', 'medium');
    }
    return `
    <article class="faceted-listings-card">
      ${image ? `<img class="faceted-listings-card-image${imageClass}" src="${escapeHtml(image.href)}" alt="${escapeHtml(hit.imageAlt || '')}" width="640" height="360" loading="${index < 3 ? 'eager' : 'lazy'}" decoding="async" ${index === 0 ? 'fetchpriority="high"' : ''}>` : ''}
      ${hit.brand ? `<p class="faceted-listings-card-meta">${escapeHtml(hit.brand)}</p>` : ''}
      <${heading} class="faceted-listings-result-heading"><a href="${escapeHtml(hit.url || '#')}">${highlight(hit.title || hit.id, termsByField.title)}</a></${heading}>
      ${hit.description ? `<p>${highlight(hit.description, termsByField.description)}</p>` : ''}
      ${hit.price != null ? `<strong>${new Intl.NumberFormat().format(hit.price)}</strong>` : ''}
    </article>`;
  }).join('');
}

function renderFacets(container, facets, filters) {
  container.innerHTML = Object.entries(facets).map(([field, values]) => values.length ? `
    <label>${escapeHtml(field.replaceAll('_', ' '))}
      <select data-facet="${escapeHtml(field)}">
        <option value="">All</option>
        ${values.map(({ value, count }) => `<option value="${escapeHtml(value)}" ${filters.get(field) === value ? 'selected' : ''}>${escapeHtml(value)} (${count})</option>`).join('')}
      </select>
    </label>` : '').join('');
}

export async function decorate(block, hooks = {}) {
  const config = parseBlockConfig(block);
  const autocomplete = parseJson(config.autocomplete, []);
  const pluginConfig = {
    allowSlots: String(config['allow-slots'] || '').split(',').map((slot) => slot.trim()).filter(Boolean),
    featured: parseJson(config.featured, []),
    relevanceEndpoint: config['relevance-endpoint'],
    timeout: Number(config['relevance-timeout']) || 800,
  };
  const plugins = createPluginRunner(autocomplete, pluginConfig);
  let customHooksPromise;
  const loadCustomHooks = () => {
    if (hooks.renderSuggestion || !config['suggestions-module'] || !isSafeUrl(config['suggestions-module'])) {
      return Promise.resolve(hooks);
    }
    customHooksPromise ||= import(/* @vite-ignore */ config['suggestions-module'])
      .then((mod) => ({ ...mod, ...hooks }))
      .catch(() => hooks);
    return customHooksPromise;
  };
  let providerPromise;
  const provider = () => {
    providerPromise ||= createProvider(config);
    return providerPromise;
  };
  const assetBase = config.endpoint || new URL(config.source || window.location.pathname, window.location.href).origin;
  block.innerHTML = `
    <form class="faceted-listings-search" role="search">
      <div class="faceted-listings-combobox">
        <input
          type="search"
          name="q"
          aria-label="Search Michener"
          placeholder="What are you looking for?"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="false"
          aria-controls="faceted-listings-suggestions"
          autocomplete="off"
        >
        <div id="faceted-listings-suggestions" class="faceted-listings-suggestions" role="listbox" aria-label="Search suggestions" hidden></div>
      </div>
      <button type="submit">Search</button>
    </form>
    <div class="faceted-listings-layout">
      <aside class="faceted-listings-facets" aria-label="Filters"></aside>
      <section><div class="faceted-listings-featured"></div><p class="faceted-listings-count" aria-live="polite"></p><div class="faceted-listings-results"></div></section>
    </div>`;

  const form = block.querySelector('form');
  const input = form.elements.q;
  const facetContainer = block.querySelector('.faceted-listings-facets');
  const results = block.querySelector('.faceted-listings-results');
  const count = block.querySelector('.faceted-listings-count');
  const featured = block.querySelector('.faceted-listings-featured');
  const filters = new URLSearchParams();
  const suggestions = block.querySelector('#faceted-listings-suggestions');
  let suggestTimer;
  let suggestRequestId = 0;
  let enrichmentId = 0;
  let subscribed = false;
  let currentSuggestions = [];
  let activeSuggestionIndex = -1;

  function paint(data) {
    count.textContent = `${data.total} result${data.total === 1 ? '' : 's'}`;
    const facets = data.facets || {};
    const hasFacets = Object.values(facets).some((values) => values.length);
    block.querySelector('.faceted-listings-layout').classList.toggle('has-facets', hasFacets);
    renderFacets(facetContainer, facets, filters);
    renderHits(results, data.hits || [], new URL(assetBase, window.location.href).origin, config);
    block.dispatchEvent(new CustomEvent('faceted-listings:results', { detail: data }));
  }

  async function activeProvider() {
    const active = await provider();
    if (!subscribed) {
      active.subscribe?.(paint);
      subscribed = true;
    }
    return active;
  }

  async function enrichResults(query, total) {
    enrichmentId += 1;
    const id = enrichmentId;
    await plugins.applyFeatured(query, featured);
    const action = await plugins.classify(query, { total });
    if (id !== enrichmentId || !action) return;
    if (action.action === 'navigate') window.location.assign(action.path);
    if (action.action === 'inject') plugins.inject(action.slot, featured);
  }

  async function search() {
    const query = form.elements.q.value.trim();
    const url = new URL(window.location.href);
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    window.history.replaceState({}, '', url);
    if (!query) {
      count.textContent = '';
      results.innerHTML = '';
      results.removeAttribute('aria-busy');
      return;
    }
    results.setAttribute('aria-busy', 'true');
    try {
      const active = await activeProvider();
      const data = await active.search(query, Object.fromEntries(filters));
      paint(data);
      enrichResults(query, data.total);
    } catch (error) {
      count.textContent = 'Search is temporarily unavailable.';
      results.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
    } finally {
      results.removeAttribute('aria-busy');
    }
  }

  function closeSuggestions() {
    clearTimeout(suggestTimer);
    suggestRequestId += 1;
    suggestions.hidden = true;
    suggestions.innerHTML = '';
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    currentSuggestions = [];
    activeSuggestionIndex = -1;
  }

  function setActiveSuggestion(index) {
    const options = [...suggestions.querySelectorAll('[role="option"]')];
    if (!options.length) {
      activeSuggestionIndex = -1;
      input.removeAttribute('aria-activedescendant');
      return;
    }
    activeSuggestionIndex = ((index % options.length) + options.length) % options.length;
    options.forEach((option, idx) => {
      const selected = idx === activeSuggestionIndex;
      option.setAttribute('aria-selected', selected ? 'true' : 'false');
      option.classList.toggle('is-active', selected);
      if (selected) {
        input.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function selectSuggestion(index) {
    const item = currentSuggestions[index];
    if (!item) return;
    const selectEvent = new CustomEvent('faceted-listings:select', {
      detail: { item, query: input.value },
      cancelable: true,
    });
    if (!block.dispatchEvent(selectEvent)) {
      closeSuggestions();
      return;
    }
    if (item.navigate && item.url && isSafeUrl(item.url)) {
      closeSuggestions();
      window.location.assign(item.url);
      return;
    }
    const optionText = suggestions.querySelector(`[data-index="${index}"] .faceted-listings-suggestion-title, [data-index="${index}"] strong`)?.textContent?.trim();
    input.value = item.suggestion || item.title || optionText || '';
    closeSuggestions();
    search();
  }

  async function renderSuggestions(items, query) {
    currentSuggestions = items;
    activeSuggestionIndex = -1;
    input.removeAttribute('aria-activedescendant');
    if (!items.length) {
      closeSuggestions();
      return;
    }
    const customHooks = await loadCustomHooks();
    const hasMultipleGroups = new Set(items.map((item) => item.group || '')).size > 1;
    let lastGroup = null;
    const html = [];
    items.forEach((item, index) => {
      const group = item.group || '';
      if (group && (hasMultipleGroups || item.source === 'static' || item.source === 'sheet') && group !== lastGroup) {
        html.push(`<div class="faceted-listings-suggestion-group" role="presentation">${escapeHtml(group)}</div>`);
        lastGroup = group;
      }
      const optionId = `faceted-listings-option-${index}`;
      const isPromoted = item.source === 'static' || item.source === 'sheet';
      const customMarkup = customHooks.renderSuggestion?.(item, {
        query,
        index,
        escapeHtml,
        highlight,
        sanitizeHtml: sanitizeSuggestionHtml,
      });
      if (typeof customMarkup === 'string') {
        html.push(`<div id="${optionId}" class="faceted-listings-suggestion" role="option" aria-selected="false" data-index="${index}" data-source="${escapeHtml(item.source || '')}" data-promoted="${isPromoted}">${sanitizeSuggestionHtml(customMarkup)}</div>`);
        return;
      }
      const badge = item.badge
        ? `<span class="faceted-listings-suggestion-badge${isPromoted ? ' is-promoted' : ''}">${escapeHtml(item.badge)}</span>`
        : '';
      let body = '';
      if (item.html) {
        body = `<div class="faceted-listings-suggestion-custom">${sanitizeSuggestionHtml(item.html)}</div>`;
      } else {
        const title = highlight(item.title || item.suggestion || '', [query]);
        const subtitle = item.subtitle ? `<span class="faceted-listings-suggestion-sub">${escapeHtml(item.subtitle)}</span>` : '';
        body = `<div class="faceted-listings-suggestion-main"><span class="faceted-listings-suggestion-title">${title}</span>${subtitle}</div>`;
      }
      const iconSvg = isPromoted
        ? '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2l1.6 3.7L13.5 7l-3.9 1.3L8 12 6.4 8.3 2.5 7l3.9-1.3z"/></svg>'
        : '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>';
      const visual = item.image && isSafeUrl(item.image)
        ? `<img class="faceted-listings-suggestion-thumb" src="${escapeHtml(item.image)}" alt="" width="36" height="36" loading="lazy">`
        : `<span class="faceted-listings-suggestion-icon${isPromoted ? ' is-promoted' : ''}" aria-hidden="true">${iconSvg}</span>`;
      const actionHint = '<span class="faceted-listings-suggestion-go" aria-hidden="true">→</span>';
      html.push(`<div id="${optionId}" class="faceted-listings-suggestion" role="option" aria-selected="false" data-index="${index}" data-source="${escapeHtml(item.source || '')}" data-promoted="${isPromoted}">${visual}${body}${badge}${actionHint}</div>`);
    });
    html.push('<div class="faceted-listings-suggestion-footer" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>↵</kbd> Select</span><span><kbd>Esc</kbd> Close</span></div>');
    suggestions.innerHTML = html.join('');
    suggestions.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (activeSuggestionIndex >= 0 && !suggestions.hidden) {
      selectSuggestion(activeSuggestionIndex);
      return;
    }
    closeSuggestions();
    search();
  });
  input.addEventListener('focus', async () => {
    const active = await activeProvider();
    active.preload?.(input.value);
  }, { once: true });
  input.addEventListener('keydown', (event) => {
    if (suggestions.hidden || !currentSuggestions.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveSuggestion(activeSuggestionIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveSuggestion(activeSuggestionIndex < 0 ? currentSuggestions.length - 1 : activeSuggestionIndex - 1);
    } else if (event.key === 'Enter' && activeSuggestionIndex >= 0) {
      event.preventDefault();
      selectSuggestion(activeSuggestionIndex);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeSuggestions();
    }
  });
  suggestions.addEventListener('pointerdown', (event) => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    event.preventDefault();
    selectSuggestion(Number(option.dataset.index));
  });
  suggestions.addEventListener('click', (event) => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    event.preventDefault();
    selectSuggestion(Number(option.dataset.index));
  });
  document.addEventListener('pointerdown', (event) => {
    if (!block.contains(event.target)) closeSuggestions();
  });
  input.addEventListener('input', () => {
    clearTimeout(suggestTimer);
    const query = input.value;
    if (query.trim().length < 2) {
      closeSuggestions();
      return;
    }
    suggestTimer = setTimeout(async () => {
      suggestRequestId += 1;
      const requestId = suggestRequestId;
      try {
        if (autocomplete.length) {
          const immediate = await plugins.suggest(query, []);
          if (requestId === suggestRequestId && immediate.length) {
            await renderSuggestions(immediate, query);
          }
        }
        const active = await activeProvider();
        if (requestId !== suggestRequestId) return;
        const values = active.suggest ? await active.suggest(query) : [];
        if (requestId !== suggestRequestId) return;
        const hits = values.map(({ hit, suggestion }) => hit || { title: suggestion, suggestion });
        const pluginValues = autocomplete.length ? await plugins.suggest(query, hits) : values;
        if (requestId !== suggestRequestId) return;
        await renderSuggestions(pluginValues, query);
      } catch {
        if (requestId === suggestRequestId) closeSuggestions();
      }
    }, 120);
  });
  const initialQuery = new URL(window.location.href).searchParams.get('q');
  if (initialQuery) {
    form.elements.q.value = initialQuery;
    await search();
  }

  facetContainer.addEventListener('change', (event) => {
    const field = event.target.dataset.facet;
    if (!field) return;
    if (event.target.value) filters.set(field, event.target.value);
    else filters.delete(field);
    search();
  });
  if (!initialQuery) await search();
}

export default decorate;
