function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

import { createProvider, parseBlockConfig } from './provider.js';
import { createPluginRunner } from './plugins.js';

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

export async function decorate(block) {
  const config = parseBlockConfig(block);
  const autocomplete = parseJson(config.autocomplete, []);
  const pluginConfig = {
    allowSlots: String(config['allow-slots'] || '').split(',').map((slot) => slot.trim()).filter(Boolean),
    featured: parseJson(config.featured, []),
    relevanceEndpoint: config['relevance-endpoint'],
    timeout: Number(config['relevance-timeout']) || 800,
  };
  const plugins = createPluginRunner(autocomplete, pluginConfig);
  let providerPromise;
  const provider = () => {
    providerPromise ||= createProvider(config);
    return providerPromise;
  };
  const assetBase = config.endpoint || new URL(config.source || window.location.pathname, window.location.href).origin;
  block.innerHTML = `
    <form class="faceted-listings-search" role="search">
      <input type="search" name="q" aria-label="Search Michener" placeholder="What are you looking for?" list="faceted-listings-suggestions">
      <datalist id="faceted-listings-suggestions"></datalist>
      <button type="submit">Search</button>
    </form>
    <div class="faceted-listings-layout">
      <aside class="faceted-listings-facets" aria-label="Filters"></aside>
      <section><div class="faceted-listings-featured"></div><p class="faceted-listings-count" aria-live="polite"></p><div class="faceted-listings-results"></div></section>
    </div>`;

  const form = block.querySelector('form');
  const facetContainer = block.querySelector('.faceted-listings-facets');
  const results = block.querySelector('.faceted-listings-results');
  const count = block.querySelector('.faceted-listings-count');
  const featured = block.querySelector('.faceted-listings-featured');
  const filters = new URLSearchParams();
  const suggestions = block.querySelector('#faceted-listings-suggestions');
  let suggestTimer;
  let enrichmentId = 0;
  let subscribed = false;
  function paint(data) {
    count.textContent = `${data.total} result${data.total === 1 ? '' : 's'}`;
    const facets = data.facets || {};
    const hasFacets = Object.values(facets).some((values) => values.length);
    block.querySelector('.faceted-listings-layout').classList.toggle('has-facets', hasFacets);
    renderFacets(facetContainer, facets, filters);
    renderHits(results, data.hits || [], new URL(assetBase, window.location.href).origin, config);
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
    const id = ++enrichmentId;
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
      void enrichResults(query, data.total);
    } catch (error) {
      count.textContent = 'Search is temporarily unavailable.';
      results.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
    } finally {
      results.removeAttribute('aria-busy');
    }
  }

  form.addEventListener('submit', (event) => { event.preventDefault(); search(); });
  form.elements.q.addEventListener('focus', async () => {
    const active = await activeProvider();
    active.preload?.(form.elements.q.value);
  }, { once: true });
  form.elements.q.addEventListener('input', () => {
    clearTimeout(suggestTimer);
    suggestTimer = setTimeout(async () => {
      if (form.elements.q.value.length < 2) {
        suggestions.innerHTML = '';
        return;
      }
      try {
        const active = await activeProvider();
        if (!active.suggest) {
          suggestions.innerHTML = '';
          return;
        }
        const query = form.elements.q.value;
        const values = await active.suggest(query);
        const hits = values.map(({ hit, suggestion }) => hit || { title: suggestion, suggestion });
        const pluginValues = autocomplete.length ? await plugins.suggest(query, hits) : values;
        suggestions.innerHTML = pluginValues.map(({ suggestion }) => `<option value="${escapeHtml(suggestion)}"></option>`).join('');
      } catch {
        suggestions.innerHTML = '';
      }
    }, 150);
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
