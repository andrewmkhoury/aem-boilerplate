function list(value) {
  return String(value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

function bundlePath(bundle) {
  const url = new URL(bundle, window.location.href);
  return url.href.slice(0, url.href.lastIndexOf('/') + 1);
}

function facetsFrom(response, allFilters) {
  const source = response?.filters || allFilters || {};
  return Object.fromEntries(Object.entries(source).map(([field, values]) => [
    field,
    Object.entries(values || {}).map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
  ]));
}

export function resolveResultUrl(value, resultOrigin = 'local') {
  const url = String(value || '#');
  if (/^[a-z][a-z\d+.-]*:/i.test(url) || !resultOrigin || resultOrigin === 'local') return url;
  return new URL(url, resultOrigin).href;
}

function normalizeHit(data, resultOrigin) {
  return {
    ...data.meta,
    id: data.meta?.id || data.url,
    title: data.meta?.title || data.url,
    description: data.excerpt || data.meta?.description || '',
    url: resolveResultUrl(data.url, resultOrigin),
    image: data.meta?.image,
    imageAlt: data.meta?.image_alt || data.meta?.imageAlt || '',
    filters: data.filters || {},
  };
}

export async function createPagefindProvider({ bundle = '/pagefind/pagefind.js', facets = '', suggestions = 'title', pageSize = 10, limit = 8, 'result-origin': resultOrigin = 'local' }, load = (url) => import(/* @vite-ignore */ url)) {
  const module = await load(bundle);
  const pagefind = module.default || module;
  await pagefind.options({ bundlePath: bundlePath(bundle) });
  await pagefind.init();
  const configuredFacets = list(facets);
  const suggestionFields = list(suggestions);
  const resultPageSize = Math.max(1, Math.min(20, Number(pageSize) || 10));
  const suggestionLimit = Math.max(1, Math.min(20, Number(limit) || 8));

  async function run(query, filters = {}, requestedPageSize = resultPageSize) {
    const options = {};
    const selected = Object.fromEntries(Object.entries(filters).filter(([, value]) => value).map(([field, value]) => [field, [value]]));
    if (Object.keys(selected).length) options.filters = selected;
    const response = await pagefind.search(query, options);
    const results = response.results || [];
    const data = [];
    const limitedResults = results.slice(0, requestedPageSize);
    for (let offset = 0; offset < limitedResults.length; offset += 4) {
      const batch = await Promise.all(limitedResults.slice(offset, offset + 4).map(({ data: loadData }) => loadData()));
      data.push(...batch);
    }
    const hits = data.map((hit) => normalizeHit(hit, resultOrigin));
    return { response, hits, total: response.unfilteredResultCount ?? results.length };
  }

  return {
    preload(query = '') {
      return pagefind.preload?.(query) || Promise.resolve();
    },
    async search(query, filters = {}) {
      const { response, hits, total } = await run(query, filters);
      const facetSource = Object.fromEntries(configuredFacets.map((field) => [field, response.filters?.[field]]));
      const missingFacets = configuredFacets.some((field) => !facetSource[field]);
      const allFilters = missingFacets ? await pagefind.filters() : {};
      return { total, hits, facets: facetsFrom(response, Object.fromEntries(configuredFacets.map((field) => [field, facetSource[field] || allFilters[field] || {}]))) };
    },
    async suggest(query) {
      const { hits } = await run(query, {}, suggestionLimit);
      return [...new Map(hits.flatMap((hit) => suggestionFields.map((field) => [hit[field], { suggestion: hit[field], hit }])).filter(([suggestion]) => suggestion)).values()].slice(0, suggestionLimit);
    },
    destroy() {},
  };
}
