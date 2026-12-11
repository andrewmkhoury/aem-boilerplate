import { buildSynonymMap, correctQuery, expandQuerySynonyms } from './client/fuzzy.js';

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
    Object.entries(values || {})
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
  ]));
}

export function resolveResultUrl(value, resultOrigin = 'local') {
  const url = String(value || '#');
  if (/^[a-z][a-z\d+.-]*:/i.test(url)) return url;
  if (!resultOrigin || resultOrigin === 'local') {
    return url.replace(/\/index\.html$/i, '/').replace(/\.html$/i, '') || '/';
  }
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

function normalizePrefix(value) {
  const clean = String(value || '').trim().replace(/\/+$/, '');
  return clean.startsWith('/') ? clean : `/${clean}`;
}

export function matchesPathRules(urlValue, include = [], exclude = []) {
  if (!include.length && !exclude.length) return true;
  let pathname = String(urlValue || '/');
  try {
    pathname = new URL(pathname, 'https://search.invalid').pathname;
  } catch { /* use raw */ }
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const isMatch = (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`);
  if (exclude.some(isMatch)) return false;
  if (!include.length) return true;
  return include.some(isMatch);
}

export async function createPagefindProvider({
  bundle = '/pagefind/pagefind.js',
  facets = '',
  suggestions = 'title',
  pageSize = 10,
  limit = 8,
  paths = '',
  'exclude-paths': excludePaths = '',
  'result-origin': resultOrigin = 'local',
}, load = (url) => import(url)) {
  const module = await load(bundle);
  const pagefind = module.default || module;
  await pagefind.options({ bundlePath: bundlePath(bundle) });
  await pagefind.init();
  const configuredFacets = list(facets);
  const suggestionFields = list(suggestions);
  const includeRules = list(paths).map(normalizePrefix);
  const excludeRules = list(excludePaths).map(normalizePrefix);
  const hasPathFilter = includeRules.length > 0 || excludeRules.length > 0;
  const resultPageSize = Math.max(1, Math.min(20, Number(pageSize) || 10));
  const suggestionLimit = Math.max(1, Math.min(20, Number(limit) || 8));

  async function run(query, filters = {}, { offset = 0, limit: batchLimit = resultPageSize } = {}) {
    const options = {};
    const selected = Object.fromEntries(
      Object.entries(filters)
        .filter(([, value]) => value)
        .map(([field, value]) => [field, [value]]),
    );
    if (Object.keys(selected).length) options.filters = selected;
    let effectiveQuery = query;
    let response = await pagefind.search(query, options);
    let results = response.results || [];
    let correctedQuery = null;

    if (!results.length && offset === 0 && String(query || '').trim().length >= 2) {
      const synMap = buildSynonymMap();
      const synVariants = expandQuerySynonyms(query, synMap, 4);
      const synResponses = await Promise.all(
        synVariants.map((v) => pagefind.search(v, options)
          .then((r) => ({ v, r }))
          .catch(() => null)),
      );
      const synHit = synResponses.find((x) => x?.r?.results?.length);
      if (synHit) {
        response = synHit.r;
        results = synHit.r.results;
        effectiveQuery = synHit.v;
        correctedQuery = synHit.v;
      }
    }

    if (!results.length && offset === 0 && String(query || '').trim().length >= 3) {
      const tokens = String(query).trim().split(/\s+/).filter((t) => t.length >= 3);
      const prefixes = [...new Set(
        tokens.flatMap((t) => [t.slice(0, 2), t.slice(1, 3)]),
      )].filter((p) => p.length >= 2);
      const probeResponses = await Promise.all(
        prefixes.slice(0, 3).map((prefix) => pagefind.search(prefix, options).catch(() => null)),
      );
      const probeItems = probeResponses
        .flatMap((r) => (r?.results || []).slice(0, 8))
        .slice(0, 12);
      const probeData = await Promise.all(
        probeItems.map(({ data: loadData }) => loadData().catch(() => null)),
      );
      const vocab = new Set();
      probeData.filter(Boolean).forEach((item) => {
        const text = `${item.meta?.title || ''} ${item.excerpt || ''}`.replace(/<[^>]+>/g, ' ');
        text.split(/[^a-zA-Z0-9-]+/).forEach((word) => { if (word.length >= 3) vocab.add(word); });
      });
      const fixed = correctQuery(query, vocab);
      if (fixed) {
        const retry = await pagefind.search(fixed, options);
        if (retry?.results?.length) {
          response = retry;
          results = retry.results;
          effectiveQuery = fixed;
          correctedQuery = fixed;
        }
      }
    }
    const scanLimit = hasPathFilter
      ? Math.min(results.length, Math.max(batchLimit * 4, 48))
      : offset + batchLimit;
    const targetSlice = hasPathFilter
      ? results.slice(0, scanLimit)
      : results.slice(offset, offset + batchLimit);
    const batches = [];
    for (let i = 0; i < targetSlice.length; i += 4) {
      batches.push(targetSlice.slice(i, i + 4));
    }
    const data = await batches.reduce(async (accPromise, slice) => {
      const acc = await accPromise;
      const resolved = await Promise.all(slice.map(({ data: loadData }) => loadData()));
      return [...acc, ...resolved];
    }, Promise.resolve([]));
    const allHits = data
      .map((hit) => normalizeHit(hit, resultOrigin))
      .filter((hit) => matchesPathRules(hit.url, includeRules, excludeRules));
    const hits = hasPathFilter ? allHits.slice(offset, offset + batchLimit) : allHits;
    const unfilteredTotal = Object.keys(selected).length
      ? results.length
      : (response.unfilteredResultCount ?? results.length);
    const total = hasPathFilter ? allHits.length : unfilteredTotal;
    const hasMore = hasPathFilter
      ? offset + hits.length < allHits.length
      : offset + hits.length < results.length;
    return {
      response,
      hits,
      total,
      hasMore,
      correctedQuery,
      effectiveQuery,
    };
  }

  return {
    preload(query = '') {
      return pagefind.preload?.(query) || Promise.resolve();
    },
    async search(query, filters = {}, options = {}) {
      const {
        response, hits, total, hasMore, correctedQuery,
      } = await run(query, filters, options);
      const facetSource = Object.fromEntries(
        configuredFacets.map((field) => [field, response.filters?.[field]]),
      );
      const missingFacets = configuredFacets.some((field) => !facetSource[field]);
      const allFilters = missingFacets ? await pagefind.filters() : {};
      const resolvedFacets = Object.fromEntries(
        configuredFacets.map((field) => [field, facetSource[field] || allFilters[field] || {}]),
      );
      return {
        total,
        hits,
        hasMore,
        correctedQuery,
        facets: facetsFrom(response, resolvedFacets),
      };
    },
    async suggest(query) {
      const { hits } = await run(query, {}, { limit: suggestionLimit });
      const items = hits.flatMap((hit) => suggestionFields
        .map((field) => [hit[field], { suggestion: hit[field], hit }]))
        .filter(([suggestion]) => suggestion);
      return [...new Map(items).values()].slice(0, suggestionLimit);
    },
    destroy() {},
  };
}
