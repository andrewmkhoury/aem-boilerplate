import { createProvider, parseBlockConfig } from './provider.js';
import { createPluginRunner } from './plugins.js';
import {
  escapeHtml,
  isSafeUrl,
  renderFacets,
  renderLoading,
  renderResults,
  renderShell,
  renderSuggestions,
} from './ui.js';

function parseJson(value, fallback) {
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}

function configuredFields(config) {
  return String(config.fields || 'title,brand,price').split(',').map((f) => f.trim()).filter(Boolean);
}

export async function decorate(block, hooks = {}) {
  const config = parseBlockConfig(block);
  const parsedAutocomplete = parseJson(config.autocomplete, null);
  const suggestionSheet = config['suggestions-sheet'] || config['suggestion-sheet'];
  const suggestionFields = String(config.suggestions || 'title')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);
  const autocomplete = parsedAutocomplete || [
    ...(suggestionSheet
      ? [{
        name: 'sheet', url: suggestionSheet, group: 'Recommended', limit: 3,
      }]
      : []),
    { name: 'fields', fields: suggestionFields, limit: Number(config['suggestion-limit']) || 6 },
  ];
  const plugins = createPluginRunner(autocomplete, {
    allowSlots: String(config['allow-slots'] || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    featured: parseJson(config.featured, []),
    featuredSheet: config['featured-sheet'] || config['fragment-sheet'],
    relevanceEndpoint: config['relevance-endpoint'],
    timeout: Number(config['relevance-timeout']) || 800,
  });

  const initialView = config.renderer || 'card';
  const dom = (hooks.renderShell || renderShell)(block, {
    initialView,
    showViewToggle: initialView !== 'table',
    label: config['search-label'] || 'Search',
    placeholder: config.placeholder || 'What are you looking for?',
    buttonText: config['button-text'] || 'Search',
  });
  const fallbackOrigin = new URL(
    config.source || window.location.pathname,
    window.location.href,
  ).origin;
  const assetOrigin = new URL(config.endpoint || fallbackOrigin, window.location.href).origin;
  const fields = configuredFields(config);
  const pageSize = Math.max(1, Number(config.pageSize) || 12);
  const filters = new URLSearchParams();

  let view = initialView;
  let lastData = null;
  let lastQuery = '';
  let providerPromise;
  let customHooksPromise;
  let suggestTimer;
  let suggestRequestId = 0;
  let enrichmentId = 0;
  let subscribed = false;
  let currentSuggestions = [];
  let activeSuggestionIndex = -1;

  const getCustomHooks = () => {
    const modPath = config['ui-module'] || config['suggestions-module'];
    if (!modPath || !isSafeUrl(modPath)) return Promise.resolve(hooks);
    customHooksPromise ||= import(modPath)
      .then((mod) => ({ ...mod, ...hooks }))
      .catch(() => hooks);
    return customHooksPromise;
  };

  async function paint(data) {
    lastData = data;
    const custom = await getCustomHooks();
    const hits = data.hits || [];
    const total = Number(data.total) || hits.length;
    dom.toolbar.hidden = false;
    dom.count.textContent = hits.length < total
      ? `Showing ${hits.length} of ${total} results${data.correctedQuery ? ` for "${data.correctedQuery}"` : ''}`
      : `${total} result${total === 1 ? '' : 's'}${data.correctedQuery ? ` for "${data.correctedQuery}"` : ''}`;
    if (dom.more && dom.moreBtn) {
      const remaining = Math.max(0, total - hits.length);
      const showMore = remaining > 0 && data.hasMore !== false;
      dom.more.hidden = !showMore;
      dom.moreStatus.textContent = `Showing ${hits.length} of ${total} results`;
      dom.moreBtn.disabled = false;
      dom.moreBtn.textContent = `Load more (${remaining} remaining)`;
    }
    const facets = data.facets || {};
    dom.layout.classList.toggle('has-facets', Object.values(facets).some((v) => v.length));
    (custom.renderFacets || renderFacets)(dom.facets, facets, filters);
    (custom.renderResults || renderResults)(dom.results, hits, {
      view,
      siteOrigin: assetOrigin,
      fields,
      renderHit: custom.renderHit,
    });
    block.dispatchEvent(new CustomEvent('faceted-listings:results', { detail: data }));
  }

  async function activeProvider() {
    providerPromise ||= createProvider(config);
    const active = await providerPromise;
    if (!subscribed) {
      active.subscribe?.(paint);
      subscribed = true;
    }
    return active;
  }

  async function enrichResults(query, total) {
    enrichmentId += 1;
    const id = enrichmentId;
    await plugins.applyFeatured(query, dom.featured);
    const action = await plugins.classify(query, { total });
    if (id !== enrichmentId || !action) return;
    if (action.action === 'navigate') window.location.assign(action.path);
    if (action.action === 'inject') plugins.inject(action.slot, dom.featured);
  }

  async function search() {
    const query = dom.input.value.trim();
    lastQuery = query;
    const url = new URL(window.location.href);
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    window.history.replaceState({}, '', url);

    if (!query) {
      lastData = null;
      dom.toolbar.hidden = true;
      dom.more.hidden = true;
      dom.count.textContent = '';
      dom.results.innerHTML = '';
      dom.results.removeAttribute('aria-busy');
      return;
    }

    dom.results.setAttribute('aria-busy', 'true');
    dom.toolbar.hidden = false;
    dom.more.hidden = true;
    dom.count.textContent = 'Searching…';
    const custom = await getCustomHooks();
    (custom.renderLoading || renderLoading)(dom.results, {
      view,
      count: Math.min(pageSize, 6),
      query,
    });
    try {
      const active = await activeProvider();
      const data = await active.search(
        query,
        Object.fromEntries(filters),
        { offset: 0, limit: pageSize },
      );
      await paint(data);
      enrichResults(query, data.total);
    } catch (error) {
      dom.toolbar.hidden = false;
      dom.more.hidden = true;
      dom.count.textContent = 'Search is temporarily unavailable.';
      dom.results.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
    } finally {
      dom.results.removeAttribute('aria-busy');
    }
  }

  function closeSuggestions() {
    clearTimeout(suggestTimer);
    suggestRequestId += 1;
    dom.suggestions.hidden = true;
    dom.suggestions.innerHTML = '';
    dom.input.setAttribute('aria-expanded', 'false');
    dom.input.removeAttribute('aria-activedescendant');
    currentSuggestions = [];
    activeSuggestionIndex = -1;
  }

  function setActiveSuggestion(index) {
    const options = [...dom.suggestions.querySelectorAll('[role="option"]')];
    if (!options.length) {
      activeSuggestionIndex = -1;
      dom.input.removeAttribute('aria-activedescendant');
      return;
    }
    activeSuggestionIndex = ((index % options.length) + options.length) % options.length;
    options.forEach((option, idx) => {
      const selected = idx === activeSuggestionIndex;
      option.setAttribute('aria-selected', selected ? 'true' : 'false');
      option.classList.toggle('is-active', selected);
      if (selected) {
        dom.input.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function selectSuggestion(index) {
    const item = currentSuggestions[index];
    if (!item) return;
    const selectEvent = new CustomEvent('faceted-listings:select', {
      detail: { item, query: dom.input.value },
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
    const optionText = dom.suggestions.querySelector(
      `[data-index="${index}"] .faceted-listings-suggestion-title, [data-index="${index}"] strong`,
    )?.textContent?.trim();
    dom.input.value = item.suggestion || item.title || optionText || '';
    closeSuggestions();
    search();
  }

  async function showSuggestions(items, query) {
    currentSuggestions = items;
    activeSuggestionIndex = -1;
    dom.input.removeAttribute('aria-activedescendant');
    if (!items.length) {
      closeSuggestions();
      return;
    }
    const custom = await getCustomHooks();
    (custom.renderSuggestions || renderSuggestions)(dom.suggestions, items, {
      query,
      renderSuggestion: custom.renderSuggestion,
    });
    dom.input.setAttribute('aria-expanded', 'true');
  }

  dom.form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (activeSuggestionIndex >= 0 && !dom.suggestions.hidden) {
      selectSuggestion(activeSuggestionIndex);
      return;
    }
    closeSuggestions();
    search();
  });

  dom.input.addEventListener('focus', async () => {
    const active = await activeProvider();
    active.preload?.(dom.input.value);
  }, { once: true });

  dom.input.addEventListener('keydown', (event) => {
    if (dom.suggestions.hidden || !currentSuggestions.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveSuggestion(activeSuggestionIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = activeSuggestionIndex < 0
        ? currentSuggestions.length - 1
        : activeSuggestionIndex - 1;
      setActiveSuggestion(prev);
    } else if (event.key === 'Enter' && activeSuggestionIndex >= 0) {
      event.preventDefault();
      selectSuggestion(activeSuggestionIndex);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeSuggestions();
    }
  });

  dom.suggestions.addEventListener('pointerdown', (event) => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    event.preventDefault();
    selectSuggestion(Number(option.dataset.index));
  });

  dom.suggestions.addEventListener('click', (event) => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    event.preventDefault();
    selectSuggestion(Number(option.dataset.index));
  });

  document.addEventListener('pointerdown', (event) => {
    if (!block.contains(event.target)) closeSuggestions();
  });

  dom.input.addEventListener('input', () => {
    clearTimeout(suggestTimer);
    const query = dom.input.value;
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
            await showSuggestions(immediate, query);
          }
        }
        const active = await activeProvider();
        if (requestId !== suggestRequestId) return;
        const values = active.suggest ? await active.suggest(query) : [];
        if (requestId !== suggestRequestId) return;
        const hits = values.map(({ hit, suggestion }) => hit || { title: suggestion, suggestion });
        const pluginValues = autocomplete.length ? await plugins.suggest(query, hits) : values;
        if (requestId !== suggestRequestId) return;
        await showSuggestions(pluginValues, query);
      } catch {
        if (requestId === suggestRequestId) closeSuggestions();
      }
    }, 120);
  });

  dom.facets.addEventListener('change', (event) => {
    const field = event.target.dataset.facet;
    if (!field) return;
    if (event.target.value) filters.set(field, event.target.value);
    else filters.delete(field);
    search();
  });

  dom.viewToggle?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-view]');
    if (!button || button.dataset.view === view) return;
    view = button.dataset.view;
    dom.viewToggle.querySelectorAll('[data-view]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.view === view ? 'true' : 'false');
    });
    if (lastData) paint(lastData);
  });

  dom.moreBtn?.addEventListener('click', async () => {
    const query = lastData?.correctedQuery || lastQuery || dom.input.value.trim();
    if (!query || !lastData) return;
    dom.moreBtn.disabled = true;
    dom.moreBtn.textContent = 'Loading…';
    try {
      const active = await activeProvider();
      const offset = lastData.hits.length;
      const next = await active.search(
        query,
        Object.fromEntries(filters),
        { offset, limit: pageSize },
      );
      const seen = new Set(lastData.hits.map((h) => h.url || h.id));
      const added = (next.hits || []).filter((h) => !seen.has(h.url || h.id));
      await paint({
        ...lastData,
        total: next.total || lastData.total,
        hasMore: next.hasMore && added.length > 0,
        hits: [...lastData.hits, ...added],
      });
    } catch {
      dom.moreBtn.disabled = false;
      dom.moreBtn.textContent = 'Load more results';
    }
  });

  const initialQuery = new URL(window.location.href).searchParams.get('q');
  if (initialQuery) {
    dom.input.value = initialQuery;
    await search();
  } else {
    await search();
  }
}

export default decorate;
